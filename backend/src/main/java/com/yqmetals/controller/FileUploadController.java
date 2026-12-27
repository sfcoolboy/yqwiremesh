package com.yqmetals.controller;

import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.service.WatermarkService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URI;
import java.net.URL;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/uploads")
@PreAuthorize("hasAnyAuthority('image.create','docs.create')")
public class FileUploadController {

    private static final Logger log = LoggerFactory.getLogger(FileUploadController.class);

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    /** 未加水印的原图目录，与 uploads 同名对应，便于水印配置变更后重新生成 */
    @Value("${app.upload.original-dir:./uploads-original}")
    private String originalDir;

    private final WatermarkService watermarkService;

    public FileUploadController(WatermarkService watermarkService) {
        this.watermarkService = watermarkService;
    }

    private boolean hasAuthority(String authority) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> authority.equals(a.getAuthority()));
    }

    private static final long MAX_FILE_SIZE = 3L * 1024 * 1024;
    private static final int MAX_DIMENSION = 3000;
    private static final int TARGET_MAX_WIDTH = 2400;
    private static final int TARGET_MAX_HEIGHT = 2400;
    private static final long MAX_DOWNLOAD_SIZE = 20L * 1024 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 8000;
    private static final int READ_TIMEOUT_MS = 15000;
    private static final int MAX_REDIRECTS = 3;

    @PostMapping("/image")
    public ResponseEntity<?> upload(@RequestParam("file") MultipartFile file,
                                    @RequestParam(value = "module", required = false) String module) {
        if (!"docs".equals(module) && !hasAuthority("image.create")) {
            return ResponseEntity.status(403).body(Map.of("error", "没有权限执行此操作"));
        }
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "File is empty"));
        }
        long size = file.getSize();
        if (size > MAX_FILE_SIZE) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "图片太大，请控制在3MB以内上传"));
        }
        try {
            byte[] rawBytes = file.getBytes();
            String detected = detectImageFormat(rawBytes);
            if (detected == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "图片格式不受支持，请另存为标准 JPG/PNG/WebP 后重试"));
            }
            if ("webp".equals(detected)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "暂不支持 WebP 上传，请另存为 JPG 或 PNG"));
            }
            String ext = outputExt(detected);
            BufferedImage original = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (original == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "图片无法读取，可能已损坏或格式不受支持，请另存为标准 JPG/PNG"));
            }
            original = normalizeToRgb(original);
            BufferedImage processed = compress(original, ext);
            String newName = UUID.randomUUID() + "." + ext;
            byte[] bytes = encodeImage(processed, ext);
            int resizeAttempts = 0;
            while (bytes.length > MAX_FILE_SIZE && resizeAttempts < 6) {
                double ratio = Math.min(0.9,
                        Math.max(0.1, Math.sqrt((double) MAX_FILE_SIZE / bytes.length) * 0.9));
                int width = Math.max(1, (int) Math.round(processed.getWidth() * ratio));
                int height = Math.max(1, (int) Math.round(processed.getHeight() * ratio));
                processed = scale(processed, width, height);
                bytes = encodeImage(processed, ext);
                resizeAttempts++;
            }
            if (bytes.length > MAX_FILE_SIZE) {
                return ResponseEntity.status(413)
                        .body(Map.of("error", "图片压缩后仍超过3MB，请压缩后重试"));
            }
            // 原图（未加水印）存入 uploads-original，带水印版本存入 uploads
            byte[] storedBytes = writeWithWatermark(processed, ext, newName, module, bytes);
            Map<String, String> result = new HashMap<>();
            result.put("url", "/uploads/" + newName);
            result.put("filename", newName);
            if (storedBytes.length < size) result.put("compressed", "true");
            return ResponseEntity.ok(result);
        } catch (IOException e) {
            log.warn("图片处理失败: {}", e.getMessage());
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "图片处理失败，可能是格式不受支持或文件已损坏，请另存为标准 JPG/PNG 后重试"));
        }
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<?> handleMaxUploadSize() {
        return ResponseEntity.status(413)
                .body(Map.of("error", "图片太大，请控制在3MB以内上传"));
    }

    /**
     * 保存图片：原图（未加水印）写入 uploads-original，带水印版本写入 uploads。
     * 返回写入 uploads 的字节数；水印失败或加水印后超限则回退为未加水印的原图，不阻断上传。
     */
    private byte[] writeWithWatermark(BufferedImage processed, String ext, String newName,
                                      String module, byte[] fallbackBytes) throws IOException {
        Path originalPath = Paths.get(originalDir).resolve(newName);
        Files.createDirectories(originalPath.getParent());
        Files.write(originalPath, fallbackBytes);
        // 记录上传时所属模块，供「按当前配置重生成水印」使用
        Files.write(Paths.get(originalPath + ".meta"),
                (module == null ? "" : module).getBytes(java.nio.charset.StandardCharsets.UTF_8));

        byte[] storedBytes = fallbackBytes;
        try {
            WatermarkConfig config = watermarkService.getEffectiveConfig(module);
            BufferedImage watermarked = watermarkService.applyWatermark(processed, config);
            if (watermarked != processed) {
                byte[] watermarkedBytes = encodeImage(watermarked, ext);
                if (watermarkedBytes.length <= MAX_FILE_SIZE) {
                    storedBytes = watermarkedBytes;
                } else {
                    log.warn("图片 {} 加水印后超过3MB，已回退为无水印版本", newName);
                }
            }
        } catch (Exception e) {
            // 水印失败不阻断上传，但必须留痕，避免"配了水印却没有"的静默问题
            log.warn("图片 {} 添加水印失败，已回退为未加水印版本", newName, e);
        }
        Path target = Paths.get(uploadDir).resolve(newName);
        Files.createDirectories(target.getParent());
        Files.write(target, storedBytes);
        return storedBytes;
    }

    @PostMapping("/image-by-url")
    @PreAuthorize("hasAuthority('image.create')")
    public ResponseEntity<?> uploadByUrl(@RequestBody Map<String, String> body) {
        String url = body == null ? null : body.get("url");
        String module = body == null ? null : body.get("module");
        if (url == null || url.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "URL不能为空"));
        }
        url = url.trim();
        final String finalUrl;
        try {
            URI uri = new URI(url);
            String scheme = uri.getScheme();
            if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
                return ResponseEntity.badRequest().body(Map.of("error", "仅支持 http/https 链接"));
            }
            finalUrl = uri.normalize().toString();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "URL格式非法"));
        }

        try {
            byte[] bytes = fetchImageBytes(finalUrl);
            String detected = detectImageFormat(bytes);
            if (detected == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "链接内容不是支持的图片格式，请使用 JPG/PNG"));
            }
            if ("webp".equals(detected)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "暂不支持 WebP，请另存为 JPG 或 PNG"));
            }
            String ext = outputExt(detected);
            BufferedImage original = ImageIO.read(new ByteArrayInputStream(bytes));
            if (original == null) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "链接内容无法读取，可能已损坏，请换一张 JPG/PNG"));
            }
            original = normalizeToRgb(original);
            BufferedImage processed = compress(original, ext);
            String newName = UUID.randomUUID() + "." + ext;
            byte[] imgBytes = encodeImage(processed, ext);
            int resizeAttempts = 0;
            while (imgBytes.length > MAX_FILE_SIZE && resizeAttempts < 6) {
                double ratio = Math.min(0.9,
                        Math.max(0.1, Math.sqrt((double) MAX_FILE_SIZE / imgBytes.length) * 0.9));
                int width = Math.max(1, (int) Math.round(processed.getWidth() * ratio));
                int height = Math.max(1, (int) Math.round(processed.getHeight() * ratio));
                processed = scale(processed, width, height);
                imgBytes = encodeImage(processed, ext);
                resizeAttempts++;
            }
            if (imgBytes.length > MAX_FILE_SIZE) {
                return ResponseEntity.status(413)
                        .body(Map.of("error", "图片压缩后仍超过3MB，请换一张更小的图"));
            }
            // 原图（未加水印）存入 uploads-original，带水印版本存入 uploads
            byte[] storedBytes = writeWithWatermark(processed, ext, newName, module, imgBytes);
            Map<String, String> result = new HashMap<>();
            result.put("url", "/uploads/" + newName);
            result.put("filename", newName);
            if (storedBytes.length < bytes.length) result.put("compressed", "true");
            return ResponseEntity.ok(result);
        } catch (SSRFBlockedException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "图片下载失败：" + e.getMessage()));
        }
    }

    private static final class SSRFBlockedException extends Exception {
        SSRFBlockedException(String message) {
            super(message);
        }
    }

    private byte[] fetchImageBytes(String url) throws IOException, SSRFBlockedException {
        String current = url;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            URI uri;
            try {
                uri = new URI(current);
            } catch (Exception e) {
                throw new SSRFBlockedException("链接格式非法");
            }
            if (uri.getScheme() == null
                    || !(uri.getScheme().equalsIgnoreCase("http") || uri.getScheme().equalsIgnoreCase("https"))) {
                throw new SSRFBlockedException("仅支持 http/https 链接");
            }
            String host = uri.getHost();
            if (host == null) {
                throw new SSRFBlockedException("链接缺少有效主机名");
            }
            InetAddress[] addresses;
            try {
                addresses = InetAddress.getAllByName(host);
            } catch (Exception e) {
                throw new IOException("无法解析主机：" + host);
            }
            for (InetAddress addr : addresses) {
                if (addr.isLoopbackAddress() || addr.isSiteLocalAddress()
                        || addr.isLinkLocalAddress() || addr.isAnyLocalAddress()
                        || addr.isMulticastAddress()) {
                    throw new SSRFBlockedException("不允许访问内网地址");
                }
            }

            HttpURLConnection conn = (HttpURLConnection) uri.toURL().openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent", "YQWiremesh-ImageFetcher/1.0");

            int code = conn.getResponseCode();
            if (code >= 300 && code < 400) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isBlank()) {
                    throw new IOException("重定向缺少 Location 头");
                }
                if (i == MAX_REDIRECTS) {
                    throw new IOException("重定向次数过多");
                }
                try {
                    current = uri.resolve(location).normalize().toString();
                } catch (Exception e) {
                    throw new IOException("重定向地址非法");
                }
                continue;
            }
            if (code != 200) {
                conn.disconnect();
                throw new IOException("远程返回状态码 " + code);
            }

            String contentType = conn.getContentType();
            if (contentType != null && !contentType.toLowerCase().startsWith("image/")) {
                conn.disconnect();
                throw new SSRFBlockedException("链接内容不是图片");
            }
            long declaredLength = conn.getContentLengthLong();
            if (declaredLength > MAX_DOWNLOAD_SIZE) {
                conn.disconnect();
                throw new SSRFBlockedException("图片过大，超过20MB");
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            long total = 0;
            try (InputStream in = conn.getInputStream()) {
                int read;
                while ((read = in.read(buf)) != -1) {
                    total += read;
                    if (total > MAX_DOWNLOAD_SIZE) {
                        throw new SSRFBlockedException("图片过大，超过20MB");
                    }
                    out.write(buf, 0, read);
                }
            } finally {
                conn.disconnect();
            }
            return out.toByteArray();
        }
        throw new IOException("重定向次数过多");
    }

    private String getFileExtensionFromUrl(String url) {
        String path = "";
        try {
            path = new URI(url).getPath();
        } catch (Exception ignored) {
        }
        int dot = path.lastIndexOf('.');
        if (dot >= 0) {
            return path.substring(dot + 1).toLowerCase();
        }
        return "jpg";
    }

    private BufferedImage compress(BufferedImage src, String ext) throws IOException {
        int w = src.getWidth();
        int h = src.getHeight();
        if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
            double ratio = Math.min((double) TARGET_MAX_WIDTH / w, (double) TARGET_MAX_HEIGHT / h);
            BufferedImage resized = scale(src, (int)(w * ratio), (int)(h * ratio));
            return isJpeg(ext) ? qualityCompress(resized, 0.85f) : resized;
        }
        return isJpeg(ext) ? qualityCompress(src, 0.9f) : src;
    }

    private byte[] encodeImage(BufferedImage image, String ext) throws IOException {
        BufferedImage safe = normalizeToRgb(image);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        String format = ext.equalsIgnoreCase("png") ? "PNG" : "JPEG";
        if (!ImageIO.write(safe, format, baos)) {
            throw new IOException("Unsupported image format: " + format);
        }
        return baos.toByteArray();
    }

    /** 按文件头识别真实图片格式，避免“改扩展名”导致的编码失败。 */
    private String detectImageFormat(byte[] b) {
        if (b == null || b.length < 12) {
            return null;
        }
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) {
            return "jpg";
        }
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
            return "png";
        }
        if (b[0] == 'G' && b[1] == 'I' && b[2] == 'F') {
            return "gif";
        }
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "webp";
        }
        if (b[0] == 'B' && b[1] == 'M') {
            return "bmp";
        }
        return null;
    }

    /** GIF/BMP 统一输出 JPG，PNG 保持 PNG。 */
    private String outputExt(String detected) {
        return "png".equals(detected) ? "png" : "jpg";
    }

    /** 统一转 RGB（白底），规避索引色/CMYK/透明通道导致 JPEG writer 失败。 */
    private BufferedImage normalizeToRgb(BufferedImage src) {
        if (src == null) {
            return null;
        }
        if (src.getType() == BufferedImage.TYPE_INT_RGB) {
            return src;
        }
        BufferedImage dst = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = dst.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, dst.getWidth(), dst.getHeight());
        g.drawImage(src, 0, 0, null);
        g.dispose();
        return dst;
    }

    private BufferedImage scale(BufferedImage src, int tw, int th) {
        BufferedImage dst = new BufferedImage(tw, th, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = dst.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.drawImage(src, 0, 0, tw, th, null);
        g.dispose();
        return dst;
    }

    private BufferedImage qualityCompress(BufferedImage src, float q) throws IOException {
        float quality = q;
        ImageWriter writer = ImageIO.getImageWritersByFormatName("JPEG").next();
        ImageWriteParam param = writer.getDefaultWriteParam();
        param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        MemoryCacheImageOutputStream ios = new MemoryCacheImageOutputStream(baos);
        writer.setOutput(ios);
        for (int i = 0; i < 10; i++) {
            baos.reset();
            param.setCompressionQuality(quality);
            writer.write(null, new IIOImage(src, null, null), param);
            ios.flush();
            if (baos.size() <= MAX_FILE_SIZE) break;
            quality -= 0.08f;
            if (quality <= 0.1f) { quality = 0.1f; break; }
        }
        writer.dispose();
        ios.close();
        return ImageIO.read(new java.io.ByteArrayInputStream(baos.toByteArray()));
    }

    private boolean isJpeg(String ext) {
        return "jpg".equalsIgnoreCase(ext) || "jpeg".equalsIgnoreCase(ext);
    }

    private boolean isValidImageExt(String ext) {
        return ext != null && List.of("jpg","jpeg","png","webp","gif").contains(ext.toLowerCase());
    }

    private String getFileExtension(String filename) {
        if (filename != null && filename.contains(".")) {
            return filename.substring(filename.lastIndexOf(".") + 1).toLowerCase();
        }
        return "jpg";
    }

    private String formatSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.1f KB", bytes / 1024.0);
        return String.format("%.2f MB", bytes / (1024.0 * 1024.0));
    }
}

