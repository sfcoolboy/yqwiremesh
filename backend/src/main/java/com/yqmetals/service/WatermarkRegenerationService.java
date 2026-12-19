package com.yqmetals.service;

import com.yqmetals.entity.WatermarkConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Stream;

/**
 * 按当前生效的水印配置，用 uploads-original 中的原图重新生成 uploads 下的图片。
 * 单线程后台执行，多次触发会合并为一次重跑；没有原图的存量图只记录清单，不做处理。
 */
@Service
public class WatermarkRegenerationService {

    private static final Logger log = LoggerFactory.getLogger(WatermarkRegenerationService.class);
    private static final long MAX_FILE_SIZE = 3L * 1024 * 1024;
    private static final int MAX_ERRORS = 20;
    private static final int MAX_MISSING = 500;
    private static final Set<String> SUPPORTED_EXT = Set.of("jpg", "jpeg", "png");

    private final WatermarkService watermarkService;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "watermark-regeneration");
        t.setDaemon(true);
        return t;
    });
    private final AtomicBoolean running = new AtomicBoolean(false);
    private final AtomicBoolean rerun = new AtomicBoolean(false);

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    @Value("${app.upload.original-dir:./uploads-original}")
    private String originalDir;

    private volatile Snapshot snapshot = Snapshot.idle();

    public WatermarkRegenerationService(WatermarkService watermarkService) {
        this.watermarkService = watermarkService;
    }

    /** 触发一次后台重生成；若正在执行则标记重跑，避免并发覆盖。 */
    public void triggerAsync() {
        if (running.get()) {
            rerun.set(true);
            return;
        }
        executor.submit(this::runLoop);
    }

    public Map<String, Object> status() {
        Snapshot s = snapshot;
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("running", s.running);
        result.put("total", s.total);
        result.put("processed", s.processed);
        result.put("updated", s.updated);
        result.put("restored", s.restored);
        result.put("failed", s.failed);
        result.put("missing", s.missingCopy());
        result.put("errors", s.errorsCopy());
        result.put("startedAt", s.startedAt);
        result.put("finishedAt", s.finishedAt);
        return result;
    }

    private void runLoop() {
        if (!running.compareAndSet(false, true)) {
            rerun.set(true);
            return;
        }
        try {
            do {
                rerun.set(false);
                try {
                    runOnce();
                } catch (Exception e) {
                    log.error("水印重生成任务异常", e);
                }
            } while (rerun.get());
        } finally {
            running.set(false);
        }
        if (rerun.get()) {
            triggerAsync();
        }
    }

    private void runOnce() throws IOException {
        Path base = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path originalBase = Paths.get(originalDir).toAbsolutePath().normalize();
        List<Path> files = new ArrayList<>();
        if (Files.isDirectory(base)) {
            try (Stream<Path> stream = Files.walk(base)) {
                stream.filter(Files::isRegularFile)
                        .filter(p -> SUPPORTED_EXT.contains(extension(p.getFileName().toString())))
                        .forEach(files::add);
            }
        }

        Snapshot snap = new Snapshot(true, files.size());
        snapshot = snap;
        log.info("水印重生成开始，待处理图片 {} 张", files.size());

        for (Path file : files) {
            Path relative = base.relativize(file);
            Path originalFile = originalBase.resolve(relative);
            String display = relative.toString().replace('\\', '/');
            if (!Files.isRegularFile(originalFile)) {
                snap.addMissing(display);
                snap.processed++;
                continue;
            }
            try {
                String moduleCode = readModuleCode(originalBase.resolve(relative + ".meta"));
                WatermarkConfig config = watermarkService.getEffectiveConfig(moduleCode);
                boolean apply = config != null
                        && Boolean.TRUE.equals(config.getEnabled())
                        && config.getText() != null && !config.getText().isBlank();
                byte[] originalBytes = Files.readAllBytes(originalFile);
                byte[] output;
                if (!apply) {
                    // 模块/全局关闭时用原图覆盖，恢复到无水印状态
                    output = originalBytes;
                } else {
                    BufferedImage source = ImageIO.read(new ByteArrayInputStream(originalBytes));
                    if (source == null) {
                        snap.addError(display + ": 无法读取图片");
                        snap.failed++;
                        snap.processed++;
                        continue;
                    }
                    BufferedImage watermarked = watermarkService.applyWatermark(source, config);
                    output = encode(watermarked, extension(file.getFileName().toString()));
                    if (output == null) {
                        snap.addError(display + ": 加水印后超过3MB，已跳过");
                        snap.failed++;
                        snap.processed++;
                        continue;
                    }
                }
                writeAtomically(file, output);
                if (apply) {
                    snap.updated++;
                } else {
                    snap.restored++;
                }
            } catch (Exception e) {
                snap.addError(display + ": " + e.getMessage());
                snap.failed++;
                log.warn("水印重生成失败: {}", display, e);
            }
            snap.processed++;
        }

        snap.running = false;
        snap.finishedAt = LocalDateTime.now().toString();
        log.info("水印重生成完成：更新 {} 张，恢复原图 {} 张，缺原图 {} 张，失败 {} 张",
                snap.updated, snap.restored, snap.missing.size(), snap.failed);
    }

    private String readModuleCode(Path metaFile) {
        if (!Files.isRegularFile(metaFile)) {
            return null;
        }
        try {
            String module = new String(Files.readAllBytes(metaFile), StandardCharsets.UTF_8).trim();
            return module.isEmpty() ? null : module;
        } catch (IOException e) {
            log.warn("读取水印模块标记失败: {}", metaFile, e);
            return null;
        }
    }

    private byte[] encode(BufferedImage image, String ext) throws IOException {
        if ("png".equals(ext)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!ImageIO.write(image, "PNG", out)) {
                return null;
            }
            byte[] bytes = out.toByteArray();
            return bytes.length <= MAX_FILE_SIZE ? bytes : null;
        }
        byte[] bytes = encodeJpeg(image, 0.9f);
        if (bytes.length <= MAX_FILE_SIZE) {
            return bytes;
        }
        bytes = encodeJpeg(image, 0.75f);
        return bytes.length <= MAX_FILE_SIZE ? bytes : null;
    }

    private byte[] encodeJpeg(BufferedImage image, float quality) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("JPEG").next();
        try {
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(quality);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (MemoryCacheImageOutputStream ios = new MemoryCacheImageOutputStream(out)) {
                writer.setOutput(ios);
                writer.write(null, new IIOImage(image, null, null), param);
            }
            return out.toByteArray();
        } finally {
            writer.dispose();
        }
    }

    private void writeAtomically(Path target, byte[] bytes) throws IOException {
        Path temp = target.resolveSibling(target.getFileName() + ".tmp");
        Files.write(temp, bytes);
        try {
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private String extension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot >= 0 ? filename.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
    }

    private static final class Snapshot {
        volatile boolean running;
        volatile int total;
        volatile int processed;
        volatile int updated;
        volatile int restored;
        volatile int failed;
        final List<String> missing = new ArrayList<>();
        final List<String> errors = new ArrayList<>();
        volatile String startedAt;
        volatile String finishedAt;

        Snapshot(boolean running, int total) {
            this.running = running;
            this.total = total;
            this.startedAt = LocalDateTime.now().toString();
        }

        static Snapshot idle() {
            Snapshot s = new Snapshot(false, 0);
            s.startedAt = null;
            s.finishedAt = null;
            return s;
        }

        synchronized void addMissing(String name) {
            if (missing.size() < MAX_MISSING) {
                missing.add(name);
            }
        }

        synchronized void addError(String message) {
            if (errors.size() < MAX_ERRORS) {
                errors.add(message);
            }
        }

        synchronized List<String> missingCopy() {
            return new ArrayList<>(missing);
        }

        synchronized List<String> errorsCopy() {
            return new ArrayList<>(errors);
        }
    }
}
