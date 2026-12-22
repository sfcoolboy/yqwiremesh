package com.yqmetals.controller;

import com.yqmetals.entity.FactoryImage;
import com.yqmetals.entity.ImageName;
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

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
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
                                  RebuildService rebuildService) {
        this.factoryImageService = factoryImageService;
        this.productService = productService;
        this.categoryService = categoryService;
        this.newsService = newsService;
        this.imageNameService = imageNameService;
        this.documentLibraryService = documentLibraryService;
        this.imageReferenceService = imageReferenceService;
        this.rebuildService = rebuildService;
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


