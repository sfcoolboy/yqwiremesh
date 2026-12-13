package com.yqmetals.controller;

import com.yqmetals.entity.Category;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.entity.FactoryImage;
import com.yqmetals.entity.ImageName;
import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.DocumentLibraryService;
import com.yqmetals.service.FactoryImageService;
import com.yqmetals.service.ImageNameService;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@RestController
public class FactoryImageController {

    private static final Pattern DOC_IMAGE_PATTERN = Pattern.compile("/uploads/([A-Za-z0-9._-]+)");

    private final FactoryImageService factoryImageService;
    private final ProductService productService;
    private final CategoryService categoryService;
    private final NewsService newsService;
    private final ImageNameService imageNameService;
    private final DocumentLibraryService documentLibraryService;

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    @Value("${app.upload.original-dir:./uploads-original}")
    private String originalDir;

    public FactoryImageController(FactoryImageService factoryImageService,
                                  ProductService productService,
                                  CategoryService categoryService,
                                  NewsService newsService,
                                  ImageNameService imageNameService,
                                  DocumentLibraryService documentLibraryService) {
        this.factoryImageService = factoryImageService;
        this.productService = productService;
        this.categoryService = categoryService;
        this.newsService = newsService;
        this.imageNameService = imageNameService;
        this.documentLibraryService = documentLibraryService;
    }

    @GetMapping("/api/factory-images")
    public List<FactoryImage> publicList(
            @RequestParam(required = false) String type) {
        if (type != null) {
            return factoryImageService.findAll().stream()
                    .filter(img -> type.equals(img.getType()))
                    .collect(Collectors.toList());
        }
        return factoryImageService.findAll();
    }

    @GetMapping("/api/admin/factory-images")
    @PreAuthorize("hasRole('ADMIN')")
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
                .collect(Collectors.toList());
    }

    @GetMapping("/api/home-images/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<FactoryImage> adminHomeImages() {
        return factoryImageService.findAll().stream()
                .filter(img -> "home-img".equals(img.getType()))
                .collect(Collectors.toList());
    }

    @PostMapping("/api/admin/factory-images")
    @PreAuthorize("hasRole('ADMIN')")
    public FactoryImage create(@RequestBody FactoryImage image) {
        factoryImageService.save(image);
        return image;
    }

    @PutMapping("/api/admin/factory-images/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public FactoryImage update(@PathVariable("id") Long id, @RequestBody FactoryImage image) {
        image.setId(id);
        factoryImageService.updateById(image);
        return image;
    }

    @GetMapping("/api/factory-images/for-factory")
    public List<FactoryImage> forFactory() {
        return factoryImageService.findAll().stream()
                .filter(img -> "factory".equals(img.getType()))
                .filter(img -> Boolean.TRUE.equals(img.getShowOnFactory()))
                .collect(Collectors.toList());
    }

    @DeleteMapping("/api/admin/factory-images/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable("id") Long id) {
        factoryImageService.removeById(id);
    }

    @GetMapping("/api/admin/factory-images/all")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Map<String, Object>> allImages() {
        Map<String, List<Map<String, String>>> refMap = collectReferences();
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
                         Map<String, Object> item = new HashMap<>();
                         item.put("url", url);
                        item.put("name", nameMap.getOrDefault(filename, filename));
                         item.put("used", used);
                         item.put("references", refs);
                         item.put("categories", cats);
                         result.add(item);
                     });
            } catch (IOException ignored) {
            }
        }
        return result;
    }

    @PutMapping("/api/admin/uploads/name")
    @PreAuthorize("hasRole('ADMIN')")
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
    @PreAuthorize("hasRole('ADMIN')")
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
        Map<String, List<Map<String, String>>> refMap = collectReferences();
        if (refMap.containsKey(filename)) {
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
            // 清理资料库图片登记，避免"所有图片"残留已删除图片的资料库分类
            documentLibraryService.removeImageRecord(filename);
            return ResponseEntity.ok(Map.of("message", "已删除"));
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "删除失败: " + e.getMessage()));
        }
    }

    private Map<String, List<Map<String, String>>> collectReferences() {
        Map<String, List<Map<String, String>>> refMap = new HashMap<>();
        for (FactoryImage fi : factoryImageService.findAll()) {
            addRef(refMap, fi.getImageUrl(), factoryImageCategory(fi), factoryImageLabel(fi));
        }
        for (Product p : productService.list()) {
            addRef(refMap, p.getImageUrl(), "product", "产品：" + safeName(p.getName()));
        }
        for (Category c : categoryService.list()) {
            addRef(refMap, c.getImageUrl(), "category", "类目：" + safeName(c.getNameEn()));
        }
        for (News n : newsService.list()) {
            addRef(refMap, n.getCoverImageUrl(), "news", "新闻：" + safeName(n.getTitle()));
        }
        for (DocumentLibrary doc : documentLibraryService.listAll()) {
            try {
                String content = documentLibraryService.readContent(doc);
                Matcher matcher = DOC_IMAGE_PATTERN.matcher(content);
                while (matcher.find()) {
                    addRef(refMap, "/uploads/" + matcher.group(1), "docs",
                            "资料库：" + safeName(doc.getFileName()));
                }
            } catch (IOException ignored) {
                // 文档文件缺失时跳过引用收集，不影响图片列表展示
            }
        }
        return refMap;
    }

    private void addRef(Map<String, List<Map<String, String>>> refMap,
                        String url, String category, String label) {
        if (url == null || url.isBlank()) return;
        String filename = urlToFilename(url);
        if (filename == null || filename.isBlank()) return;
        refMap.computeIfAbsent(filename, k -> new ArrayList<>())
              .add(Map.of("category", category, "label", label));
    }

    private String urlToFilename(String url) {
        if (url == null) return null;
        int slash = url.lastIndexOf('/');
        return slash >= 0 ? url.substring(slash + 1) : url;
    }

    private String factoryImageCategory(FactoryImage fi) {
        String type = fi.getType();
        if ("factory".equals(type)) return "factory";
        if ("logo".equals(type)) return "logo";
        if ("home-img".equals(type)) return "home";
        if ("page-hero".equals(type)) return "page-hero";
        return "factory";
    }

    private String factoryImageLabel(FactoryImage fi) {
        String type = fi.getType();
        if ("factory".equals(type)) return "工厂图片：" + safeName(fi.getCaption());
        if ("logo".equals(type)) return "导航Logo";
        if ("home-img".equals(type)) return "首页配图：" + homePageLabel(fi.getPage());
        if ("page-hero".equals(type)) return "页面背景图：" + pageLabel(fi.getPage());
        return "工厂图片：" + safeName(fi.getCaption());
    }

    private String homePageLabel(String page) {
        if ("about".equals(page)) return "About";
        if ("faq".equals(page)) return "FAQ";
        if ("quality".equals(page)) return "Quality";
        return page != null ? page : "";
    }

    private String pageLabel(String page) {
        if (page == null) return "";
        Map<String, String> labels = Map.of(
            "home", "首页", "products", "Products",
            "about", "About", "news", "News", "factory", "Factory"
        );
        return labels.getOrDefault(page, page);
    }

    private String safeName(String s) {
        return s != null ? s : "未命名";
    }

    private boolean isImageFile(String name) {
        String lower = name.toLowerCase();
        return lower.endsWith(".jpg") || lower.endsWith(".jpeg")
            || lower.endsWith(".png") || lower.endsWith(".webp")
            || lower.endsWith(".gif");
    }
}

