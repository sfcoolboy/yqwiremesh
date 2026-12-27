package com.yqmetals.controller;

import com.yqmetals.entity.FactoryImage;
import com.yqmetals.entity.ImageName;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.DocumentLibraryService;
import com.yqmetals.service.FactoryImageService;
import com.yqmetals.service.ImageNameService;
import com.yqmetals.service.ImageReferenceService;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.RebuildService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.servlet.http.HttpServletRequest;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@RestController
public class FactoryImageController {

    private final FactoryImageService factoryImageService;
    private final ProductService productService;
    private final CategoryService categoryService;
    private final NewsService newsService;
    private final ImageNameService imageNameService;
    private final DocumentLibraryService documentLibraryService;
    private final ImageReferenceService imageReferenceService;
    private final RebuildService rebuildService;
    private final AuditLogService auditLogService;

    /** 回收站目录（位于 uploads 挂载卷内，保证容器重建后仍可恢复）。 */
    private static final String TRASH_DIR = ".trash";
    private static final String TRASH_MANIFEST = "manifest.txt";
    private static final long TRASH_RETENTION_MS = 7L * 24 * 60 * 60 * 1000;
    private final Object cleanupLock = new Object();

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    @Value("${app.upload.original-dir:./uploads-original}")
    private String originalDir;

    public FactoryImageController(FactoryImageService factoryImageService,
                                  ProductService productService,
                                  CategoryService categoryService,
                                  NewsService newsService,
                                  ImageNameService imageNameService,
                                  DocumentLibraryService documentLibraryService,
                                  ImageReferenceService imageReferenceService,
                                  RebuildService rebuildService,
                                  AuditLogService auditLogService) {
        this.factoryImageService = factoryImageService;
        this.productService = productService;
        this.categoryService = categoryService;
        this.newsService = newsService;
        this.imageNameService = imageNameService;
        this.documentLibraryService = documentLibraryService;
        this.imageReferenceService = imageReferenceService;
        this.rebuildService = rebuildService;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/api/factory-images")
    public List<FactoryImage> publicList(
            @RequestParam(required = false) String type) {
        if (type != null) {
            return factoryImageService.findAll().stream()
                    .filter(img -> type.equals(img.getType()))
                    .filter(this::isPubliclyEnabled)
                    .collect(Collectors.toList());
        }
        return factoryImageService.findAll().stream()
                .filter(this::isPubliclyEnabled)
                .collect(Collectors.toList());
    }

    @GetMapping("/api/admin/factory-images")
    @PreAuthorize("hasAuthority('image.view')")
    public List<FactoryImage> adminList() {
        return factoryImageService.findAll();
    }

    @GetMapping("/api/home-images")
    public List<FactoryImage> publicHomeImages(
            @RequestParam(required = false) String subtype) {
        List<FactoryImage> all = factoryImageService.findAll();
        if (subtype == null) {
            return List.of();
        }
        if ("about".equals(subtype)) {
            return all.stream().filter(img -> "home-img".equals(img.getType()) && "about".equals(img.getPage()))
                    .collect(Collectors.toList());
        }
        if ("faq".equals(subtype)) {
            return all.stream().filter(img -> "home-img".equals(img.getType()) && "faq".equals(img.getPage()))
                    .collect(Collectors.toList());
        }
        if ("quality".equals(subtype)) {
            return all.stream().filter(img -> "home-img".equals(img.getType()) && "quality".equals(img.getPage()))
                    .collect(Collectors.toList());
        }
        return all.stream().filter(img -> "home-img".equals(img.getType()))
                .filter(this::isPubliclyEnabled)
                .collect(Collectors.toList());
    }

    @GetMapping("/api/home-images/admin")
    @PreAuthorize("hasAuthority('image.view')")
    public List<FactoryImage> adminHomeImages() {
        return factoryImageService.findAll().stream()
                .filter(img -> "home-img".equals(img.getType()))
                .collect(Collectors.toList());
    }

    @PostMapping("/api/admin/factory-images")
    @PreAuthorize("hasAuthority('image.create')")
    public FactoryImage create(@RequestBody FactoryImage image) {
        validateHomeSelection(image, null);
        factoryImageService.save(image);
        rebuildService.enqueue("IMAGE", "新增图片 " + image.getType() + " " + image.getImageUrl(), null);
        return image;
    }

    @PutMapping("/api/admin/factory-images/{id}")
    @PreAuthorize("hasAuthority('image.edit')")
    public FactoryImage update(@PathVariable("id") Long id, @RequestBody FactoryImage image) {
        image.setId(id);
        validateHomeSelection(image, id);
        factoryImageService.updateById(image);
        rebuildService.enqueue("IMAGE", "更新图片 " + image.getType() + " " + image.getImageUrl(), null);
        return image;
    }

    /** 首页工厂展示最多 4 张，防止接口绕过前端限制。 */
    private void validateHomeSelection(FactoryImage image, Long excludeId) {
        if (!"factory".equals(image.getType()) || !Boolean.TRUE.equals(image.getShowOnHome())) {
            return;
        }
        long selected = factoryImageService.findAll().stream()
                .filter(item -> "factory".equals(item.getType()))
                .filter(item -> !Boolean.FALSE.equals(item.getShowOnHome()))
                .filter(item -> !Boolean.FALSE.equals(item.getEnabled()))
                .filter(item -> excludeId == null || !excludeId.equals(item.getId()))
                .count();
        if (selected >= 4) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "首页最多展示 4 张工厂图片，请先取消一张");
        }
    }

    @GetMapping("/api/factory-images/for-factory")
    public List<FactoryImage> forFactory() {
        return factoryImageService.findAll().stream()
                .filter(img -> "factory".equals(img.getType()))
                .filter(img -> Boolean.TRUE.equals(img.getShowOnFactory()))
                .filter(this::isPubliclyEnabled)
                .collect(Collectors.toList());
    }

    @GetMapping("/api/factory-images/for-home")
    public List<FactoryImage> forHome() {
        return factoryImageService.findAll().stream()
                .filter(img -> "factory".equals(img.getType()))
                .filter(img -> !Boolean.FALSE.equals(img.getShowOnHome()))
                .filter(this::isPubliclyEnabled)
                .collect(Collectors.toList());
    }

    private boolean isPubliclyEnabled(FactoryImage image) {
        return image != null && !Boolean.FALSE.equals(image.getEnabled());
    }

    @DeleteMapping("/api/admin/factory-images/{id}")
    @PreAuthorize("hasAuthority('image.delete')")
    public void delete(@PathVariable("id") Long id) {
        FactoryImage existing = factoryImageService.getById(id);
        factoryImageService.removeById(id);
        rebuildService.enqueue("IMAGE", "删除图片 " + (existing != null ? existing.getType() : id), null);
    }

    @GetMapping("/api/admin/factory-images/all")
    @PreAuthorize("hasAuthority('image.view')")
    public List<Map<String, Object>> allImages() {
        Map<String, List<Map<String, String>>> refMap = imageReferenceService.collectReferences();
        // 优先使用用户自定义的重命名，未重命名的图回退到文件名
        Map<String, String> nameMap = imageNameService.list().stream()
                .collect(Collectors.toMap(
                        ImageName::getFilename, ImageName::getName, (a, b) -> a));
        Set<String> docImageFilenames = documentLibraryService.listDocImageFilenames();
        List<Map<String, Object>> result = new ArrayList<>();
        Path dir = Paths.get(uploadDir);
        if (Files.isDirectory(dir)) {
            try (Stream<Path> files = Files.list(dir)) {
                files.filter(Files::isRegularFile)
                     .filter(p -> isImageFile(p.getFileName().toString()))
                     .forEach(p -> {
                         String filename = p.getFileName().toString();
                         String url = "/uploads/" + filename;
                         List<Map<String, String>> refs =
                                 refMap.getOrDefault(filename, List.of());
                         boolean used = !refs.isEmpty();
                         Set<String> cats = new HashSet<>();
                         for (Map<String, String> r : refs) cats.add(r.get("category"));
                         if (docImageFilenames.contains(filename)) cats.add("docs");
                        // 上传时间取文件最后修改时间（上传时 Files.write 落盘写入）；读取失败回退 0
                        long uploadTime;
                        try {
                            uploadTime = Files.getLastModifiedTime(p).toMillis();
                        } catch (IOException ex) {
                            uploadTime = 0L;
                        }
                         Map<String, Object> item = new HashMap<>();
                         item.put("url", url);
                        item.put("name", nameMap.getOrDefault(filename, filename));
                         item.put("used", used);
                         item.put("references", refs);
                         item.put("categories", cats);
                        item.put("uploadTime", uploadTime);
                        item.put("filename", filename);
                         result.add(item);
                     });
            } catch (IOException ignored) {
            }
        }
        // 按上传时间倒序（最新上传在前），时间相同按文件名升序，保证顺序稳定可复现
        result.sort(Comparator
                .comparingLong((Map<String, Object> m) -> (Long) m.get("uploadTime")).reversed()
                .thenComparing(m -> (String) m.get("filename")));
        return result;
    }

    @PutMapping("/api/admin/uploads/name")
    @PreAuthorize("hasAuthority('image.rename')")
    public ResponseEntity<?> renameImage(@RequestBody Map<String, String> body) {
        String filename = body.get("filename");
        String name = body.get("name");
        if (filename == null || filename.isBlank()
                || filename.contains("..")
                || filename.contains("/")
                || filename.contains("\\")) {
            return ResponseEntity.badRequest().body(Map.of("error", "文件名不合法"));
        }
        if (name == null || name.trim().isBlank() || name.trim().length() > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "名称不合法"));
        }
        String trimmed = name.trim();
        imageNameService.saveOrUpdateName(filename, trimmed);
        return ResponseEntity.ok(Map.of("message", "已重命名", "filename", filename, "name", trimmed));
    }

    @DeleteMapping("/api/admin/uploads/unused")
    @PreAuthorize("hasAuthority('image.deleteFile')")
    public ResponseEntity<?> deleteUnused(@RequestParam("url") String url) {
        String filename = urlToFilename(url);
        if (filename == null || filename.isBlank()
                || filename.contains("..")
                || filename.contains("/")
                || filename.contains("\\")) {
            return ResponseEntity.badRequest().body(Map.of("error", "文件名不合法"));
        }
        if (!isImageFile(filename)) {
            return ResponseEntity.badRequest().body(Map.of("error", "不是图片文件"));
        }
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path target = dir.resolve(filename).normalize();
        if (!target.startsWith(dir)) {
            return ResponseEntity.badRequest().body(Map.of("error", "路径不合法"));
        }
        if (!Files.exists(target)) {
            return ResponseEntity.badRequest().body(Map.of("error", "文件不存在"));
        }
        if (imageReferenceService.isReferenced(filename)) {
            return ResponseEntity.badRequest().body(Map.of("error", "图片已被使用，无法删除"));
        }
        try {
            Files.delete(target);
            // 同步删除未加水印的原图，避免残留
            Path originalDirPath = Paths.get(originalDir).toAbsolutePath().normalize();
            Path originalTarget = originalDirPath.resolve(filename).normalize();
            if (originalTarget.startsWith(originalDirPath) && Files.exists(originalTarget)) {
                Files.delete(originalTarget);
            }
            Path metaTarget = originalDirPath.resolve(filename + ".meta").normalize();
            if (metaTarget.startsWith(originalDirPath) && Files.exists(metaTarget)) {
                Files.delete(metaTarget);
            }
            // 清理资料库图片登记，避免"所有图片"残留已删除图片的资料库分类
            documentLibraryService.removeImageRecord(filename);
            return ResponseEntity.ok(Map.of("message", "已删除"));
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "删除失败: " + e.getMessage()));
        }
    }
    /**
     * 批量清理未被引用的图片：dryRun=true 仅预检返回候选；执行时移入回收站（7 天后自动清除）。
     * olderThanHours 默认 48；传 0 或负数表示不限上传时间。
     */
    @PostMapping("/api/admin/uploads/unused/batch")
    @PreAuthorize("hasAuthority('image.deleteFile')")
    public ResponseEntity<?> cleanupUnused(@RequestBody(required = false) Map<String, Object> body,
                                           HttpServletRequest request) {
        Map<String, Object> payload = body != null ? body : Map.of();
        boolean dryRun = !Boolean.FALSE.equals(payload.get("dryRun"));
        long olderThanHours;
        try {
            olderThanHours = parseLong(payload.get("olderThanHours"), 48L);
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "时间范围参数不合法"));
        }
        if (olderThanHours > 24L * 365) {
            olderThanHours = 24L * 365;
        }
        // 可选：只处理指定文件名（用于定向清理/测试，避免触碰其它未引用图片）
        Set<String> onlyFilenames = new HashSet<>();
        Object rawFilenames = payload.get("filenames");
        if (rawFilenames instanceof List<?> list) {
            for (Object item : list) {
                if (item != null) onlyFilenames.add(String.valueOf(item));
            }
        }

        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Map<String, List<Map<String, String>>> refMap = imageReferenceService.collectReferences();
        Map<String, String> nameMap = imageNameService.list().stream()
                .collect(Collectors.toMap(ImageName::getFilename, ImageName::getName, (a, b) -> a));
        long threshold = olderThanHours > 0 ? System.currentTimeMillis() - olderThanHours * 3600_000L : 0L;

        if (!Files.isDirectory(dir)) {
            return ResponseEntity.ok(buildCleanupSummary(true, olderThanHours, List.of(), 0L));
        }

        List<Path> candidates = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            files.filter(Files::isRegularFile)
                 .filter(p -> isImageFile(p.getFileName().toString()))
                 .forEach(p -> {
                     String filename = p.getFileName().toString();
                     if (refMap.containsKey(filename)) return;
                     if (!onlyFilenames.isEmpty() && !onlyFilenames.contains(filename)) return;
                     long mtime;
                     try {
                         mtime = Files.getLastModifiedTime(p).toMillis();
                     } catch (IOException ex) {
                         mtime = 0L;
                     }
                     if (threshold > 0 && mtime > threshold) return;
                     candidates.add(p);
                 });
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "读取图片目录失败：" + e.getMessage()));
        }

        long totalBytes = 0L;
        for (Path p : candidates) {
            try {
                totalBytes += Files.size(p);
            } catch (IOException ignored) {
                // 单个文件大小读取失败不影响候选统计
            }
        }

        if (dryRun) {
            List<Map<String, Object>> preview = new ArrayList<>();
            for (int i = 0; i < Math.min(candidates.size(), 20); i++) {
                Path p = candidates.get(i);
                String filename = p.getFileName().toString();
                Map<String, Object> item = new HashMap<>();
                item.put("filename", filename);
                item.put("url", "/uploads/" + filename);
                item.put("name", nameMap.getOrDefault(filename, filename));
                try {
                    item.put("size", Files.size(p));
                    item.put("uploadTime", Files.getLastModifiedTime(p).toMillis());
                } catch (IOException ex) {
                    item.put("size", 0L);
                    item.put("uploadTime", 0L);
                }
                preview.add(item);
            }
            Map<String, Object> summary = buildCleanupSummary(true, olderThanHours, preview, totalBytes);
            summary.put("candidates", candidates.size());
            summary.put("totalBytes", totalBytes);
            return ResponseEntity.ok(summary);
        }

        int deleted = 0;
        long freedBytes = 0L;
        List<Map<String, String>> failed = new ArrayList<>();
        String batchId;
        synchronized (cleanupLock) {
            try {
                purgeOldTrash(dir);
                batchId = newBatchId();
                Path batchDir = dir.resolve(TRASH_DIR).resolve(batchId);
                Files.createDirectories(batchDir);
                List<String> manifest = new ArrayList<>();
                manifest.add("# batchId=" + batchId);
                for (Path source : candidates) {
                    String filename = source.getFileName().toString();
                    try {
                        long size = Files.size(source);
                        Files.move(source, batchDir.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
                        moveOriginalToTrash(filename, batchDir.resolve("originals"));
                        documentLibraryService.removeImageRecord(filename);
                        manifest.add(filename + "\t" + size);
                        deleted++;
                        freedBytes += size;
                    } catch (IOException e) {
                        if (failed.size() < 20) {
                            failed.add(Map.of("filename", filename, "error", String.valueOf(e.getMessage())));
                        }
                    }
                }
                if (deleted == 0) {
                    deleteRecursively(batchDir);
                    batchId = null;
                } else {
                    Files.write(batchDir.resolve(TRASH_MANIFEST), manifest, StandardCharsets.UTF_8);
                }
            } catch (IOException e) {
                return ResponseEntity.internalServerError().body(Map.of("error", "清理失败：" + e.getMessage()));
            }
        }

        recordAudit(request, deleted, freedBytes, failed.size());
        Map<String, Object> result = buildCleanupSummary(false, olderThanHours, List.of(), freedBytes);
        result.put("deleted", deleted);
        result.put("failed", failed);
        result.put("failedCount", failed.size());
        result.put("batchId", batchId);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/api/admin/uploads/trash")
    @PreAuthorize("hasAuthority('image.deleteFile')")
    public List<Map<String, Object>> trashList() {
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        List<Map<String, Object>> result = new ArrayList<>();
        Path trashRoot = dir.resolve(TRASH_DIR);
        if (!Files.isDirectory(trashRoot)) {
            return result;
        }
        purgeOldTrash(dir);
        try (Stream<Path> batches = Files.list(trashRoot)) {
            batches.filter(Files::isDirectory).forEach(batch -> {
                String batchId = batch.getFileName().toString();
                if (batchId.startsWith(".")) return;
                long createdAt;
                try {
                    createdAt = Files.getLastModifiedTime(batch).toMillis();
                } catch (IOException ex) {
                    createdAt = 0L;
                }
                long count = 0L;
                long size = 0L;
                try (Stream<Path> files = Files.list(batch)) {
                    List<Path> list = files.filter(Files::isRegularFile).collect(Collectors.toList());
                    for (Path p : list) {
                        String name = p.getFileName().toString();
                        if (TRASH_MANIFEST.equals(name)) continue;
                        count++;
                        try {
                            size += Files.size(p);
                        } catch (IOException ignored) {
                        }
                    }
                } catch (IOException ignored) {
                }
                if (count == 0) return;
                Map<String, Object> item = new HashMap<>();
                item.put("batchId", batchId);
                item.put("createdAt", createdAt);
                item.put("count", count);
                item.put("sizeBytes", size);
                item.put("expiresAt", createdAt + TRASH_RETENTION_MS);
                result.add(item);
            });
        } catch (IOException ignored) {
        }
        result.sort(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("createdAt")).reversed());
        return result;
    }

    @PostMapping("/api/admin/uploads/trash/restore")
    @PreAuthorize("hasAuthority('image.deleteFile')")
    public ResponseEntity<?> restoreTrash(@RequestBody Map<String, String> body, HttpServletRequest request) {
        String batchId = body.get("batchId");
        if (batchId == null || !batchId.matches("[0-9A-Za-z-]{4,40}")) {
            return ResponseEntity.badRequest().body(Map.of("error", "批次号不合法"));
        }
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path batchDir = dir.resolve(TRASH_DIR).resolve(batchId).normalize();
        if (!batchDir.startsWith(dir.resolve(TRASH_DIR)) || !Files.isDirectory(batchDir)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "回收站记录不存在或已过期"));
        }
        int restored = 0;
        int skipped = 0;
        synchronized (cleanupLock) {
            try {
                List<String> lines = Files.exists(batchDir.resolve(TRASH_MANIFEST))
                        ? Files.readAllLines(batchDir.resolve(TRASH_MANIFEST), StandardCharsets.UTF_8)
                        : List.of();
                for (String line : lines) {
                    if (line == null || line.isBlank() || line.startsWith("#")) continue;
                    String filename = line.split("\t")[0].trim();
                    if (!filename.isEmpty() && !filename.contains("/") && !filename.contains("\\")
                            && !filename.contains("..")) {
                        if (restoreFile(batchDir.resolve(filename), dir.resolve(filename))) {
                            restored++;
                        } else {
                            skipped++;
                        }
                    }
                    Path original = batchDir.resolve("originals").resolve(filename);
                    if (Files.exists(original)) {
                        restoreFile(original, Paths.get(originalDir).toAbsolutePath().normalize().resolve(filename));
                    }
                    Path meta = batchDir.resolve("originals").resolve(filename + ".meta");
                    if (Files.exists(meta)) {
                        restoreFile(meta, Paths.get(originalDir).toAbsolutePath().normalize().resolve(filename + ".meta"));
                    }
                }
                deleteRecursively(batchDir);
            } catch (IOException e) {
                return ResponseEntity.internalServerError().body(Map.of("error", "恢复失败：" + e.getMessage()));
            }
        }
        try {
            auditLogService.record(getUsername(), "恢复回收站图片", "image-trash:" + batchId,
                    "恢复 " + restored + " 张，跳过 " + skipped + " 张",
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        Map<String, Object> result = new HashMap<>();
        result.put("restored", restored);
        result.put("skipped", skipped);
        return ResponseEntity.ok(result);
    }

    private boolean restoreFile(Path source, Path target) throws IOException {
        if (!Files.exists(source)) return false;
        if (Files.exists(target)) return false;
        Files.move(source, target);
        return true;
    }

    private void moveOriginalToTrash(String filename, Path trashOriginalDir) {
        Path originalRoot = Paths.get(originalDir).toAbsolutePath().normalize();
        Path original = originalRoot.resolve(filename).normalize();
        if (original.startsWith(originalRoot) && Files.exists(original)) {
            try {
                Files.createDirectories(trashOriginalDir);
                Files.move(original, trashOriginalDir.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ignored) {
            }
        }
        Path meta = originalRoot.resolve(filename + ".meta").normalize();
        if (meta.startsWith(originalRoot) && Files.exists(meta)) {
            try {
                Files.createDirectories(trashOriginalDir);
                Files.move(meta, trashOriginalDir.resolve(filename + ".meta"), StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ignored) {
            }
        }
    }

    private void purgeOldTrash(Path dir) {
        Path trashRoot = dir.resolve(TRASH_DIR);
        if (!Files.isDirectory(trashRoot)) return;
        long cutoff = System.currentTimeMillis() - TRASH_RETENTION_MS;
        try (Stream<Path> batches = Files.list(trashRoot)) {
            batches.filter(Files::isDirectory).forEach(batch -> {
                try {
                    if (Files.getLastModifiedTime(batch).toMillis() < cutoff) {
                        deleteRecursively(batch);
                    }
                } catch (IOException ignored) {
                }
            });
        } catch (IOException ignored) {
        }
    }

    private void deleteRecursively(Path target) {
        if (!Files.exists(target)) return;
        try (Stream<Path> walk = Files.walk(target)) {
            List<Path> paths = walk.sorted(Comparator.reverseOrder()).collect(Collectors.toList());
            for (Path p : paths) {
                Files.deleteIfExists(p);
            }
        } catch (IOException ignored) {
        }
    }

    private String newBatchId() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS");
        String suffix = Long.toHexString(Instant.now().toEpochMilli() % 0xFFFF);
        return LocalDateTime.now(ZoneId.systemDefault()).format(fmt) + "-" + suffix;
    }

    private Map<String, Object> buildCleanupSummary(boolean dryRun, long olderThanHours,
                                                    List<Map<String, Object>> preview, long bytes) {
        Map<String, Object> summary = new HashMap<>();
        summary.put("dryRun", dryRun);
        summary.put("olderThanHours", olderThanHours);
        summary.put("preview", preview);
        summary.put("totalBytes", bytes);
        return summary;
    }

    private long parseLong(Object value, long fallback) {
        if (value == null) return fallback;
        if (value instanceof Number) return ((Number) value).longValue();
        return Long.parseLong(String.valueOf(value).trim());
    }

    private void recordAudit(HttpServletRequest request, int deleted, long freedBytes, int failedCount) {
        try {
            auditLogService.record(getUsername(), "清理未引用图片", "image-cleanup",
                    "删除 " + deleted + " 张（" + (freedBytes / 1024 / 1024) + "MB），失败 " + failedCount + " 张",
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
    }

    private String getUsername() {
        try {
            org.springframework.security.core.Authentication auth =
                    org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
                return auth.getName();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String urlToFilename(String url) {
        if (url == null) return null;
        int slash = url.lastIndexOf('/');
        return slash >= 0 ? url.substring(slash + 1) : url;
    }
    private boolean isImageFile(String name) {
        String lower = name.toLowerCase();
        return lower.endsWith(".jpg") || lower.endsWith(".jpeg")
            || lower.endsWith(".png") || lower.endsWith(".webp")
            || lower.endsWith(".gif");
    }
}


