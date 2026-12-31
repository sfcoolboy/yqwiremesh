package com.yqmetals.service.impl;

import com.yqmetals.entity.Category;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.entity.FactoryImage;
import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.DocumentLibraryService;
import com.yqmetals.service.FactoryImageService;
import com.yqmetals.service.ImageReferenceService;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ImageReferenceServiceImpl implements ImageReferenceService {

    /** 匹配正文 / Markdown 中的 /uploads/xxx 图片引用。 */
    private static final Pattern DOC_IMAGE_PATTERN = Pattern.compile("/uploads/([A-Za-z0-9._-]+)");

    private final FactoryImageService factoryImageService;
    private final ProductService productService;
    private final CategoryService categoryService;
    private final NewsService newsService;
    private final DocumentLibraryService documentLibraryService;

    public ImageReferenceServiceImpl(FactoryImageService factoryImageService,
                                     ProductService productService,
                                     CategoryService categoryService,
                                     NewsService newsService,
                                     @Lazy DocumentLibraryService documentLibraryService) {
        this.factoryImageService = factoryImageService;
        this.productService = productService;
        this.categoryService = categoryService;
        this.newsService = newsService;
        this.documentLibraryService = documentLibraryService;
    }

    @Override
    public Map<String, List<Map<String, String>>> collectReferences() {
        Map<String, List<Map<String, String>>> refMap = new HashMap<>();
        for (FactoryImage fi : factoryImageService.findAll()) {
            addRef(refMap, fi.getImageUrl(), factoryImageCategory(fi), factoryImageLabel(fi));
        }
        // 使用管理员全量范围（含草稿/下线），避免未发布内容的图片被误判为“未引用”而遭删除
        for (Product p : productService.findAllForAdmin()) {
            addRef(refMap, p.getImageUrl(), "product", "产品：" + safeName(p.getName()));
            // 附图（gallery_images 为 JSON 数组）与产品正文图片，避免被误判为未使用
            for (String galleryUrl : parseGallery(p.getGalleryImages())) {
                addRef(refMap, galleryUrl, "product-gallery",
                        "产品：" + safeName(p.getName()) + "（附图）");
            }
            String productContent = p.getContentHtml();
            if (productContent != null && !productContent.isBlank()) {
                Matcher matcher = DOC_IMAGE_PATTERN.matcher(productContent);
                while (matcher.find()) {
                    addRef(refMap, "/uploads/" + matcher.group(1), "product-content",
                            "产品正文：" + safeName(p.getName()));
                }
            }
        }
        for (Category c : categoryService.list()) {
            addRef(refMap, c.getImageUrl(), "category", "类目：" + safeName(c.getNameEn()));
            // 分类级产品详情模块图片（工艺流程 / 包装运输），避免被图片清理误删
            addConfigRefs(refMap, c.getProcessSteps(), "产品详情配置：工艺", c);
            addConfigRefs(refMap, c.getPackingItems(), "产品详情配置：包装", c);
        }
        for (News n : newsService.findAllForAdmin()) {
            addRef(refMap, n.getCoverImageUrl(), "news", "新闻：" + safeName(n.getTitle()));
            // 需求16：扫描新闻正文中的图片引用，避免正文图被误判为未使用
            String content = n.getContent();
            if (content != null && !content.isBlank()) {
                Matcher matcher = DOC_IMAGE_PATTERN.matcher(content);
                while (matcher.find()) {
                    addRef(refMap, "/uploads/" + matcher.group(1), "news-content",
                            "新闻正文：" + safeName(n.getTitle()));
                }
            }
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

    @Override
    public boolean isReferenced(String filename) {
        if (filename == null || filename.isBlank()) {
            return false;
        }
        return collectReferences().containsKey(filename);
    }

    /** 从 gallery_images JSON 中提取 /uploads/ 图片地址（去重，保持顺序）。 */
    private List<String> parseGallery(String raw) {
        List<String> result = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return result;
        }
        Matcher matcher = DOC_IMAGE_PATTERN.matcher(raw);
        while (matcher.find()) {
            String url = "/uploads/" + matcher.group(1);
            if (!result.contains(url)) {
                result.add(url);
            }
        }
        return result;
    }

    /** 从分类详情配置 JSON 中提取 /uploads/ 图片引用。 */
    private void addConfigRefs(Map<String, List<Map<String, String>>> refMap, String raw,
                               String category, Category source) {
        if (raw == null || raw.isBlank()) return;
        Matcher matcher = DOC_IMAGE_PATTERN.matcher(raw);
        while (matcher.find()) {
            addRef(refMap, "/uploads/" + matcher.group(1), category,
                    category + "：" + safeName(source.getNameEn()));
        }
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
        if ("factory".equals(type) || "factory-env".equals(type)) return "factory";
        if ("logo".equals(type)) return "logo";
        if ("home-img".equals(type)) return "home";
        if ("page-hero".equals(type)) return "page-hero";
        return "factory";
    }

    private String factoryImageLabel(FactoryImage fi) {
        String type = fi.getType();
        if ("factory".equals(type)) return "首页工厂图片：" + safeName(fi.getCaption());
        if ("factory-env".equals(type)) return "Company页图片：" + safeName(fi.getCaption());
        if ("logo".equals(type)) return "导航Logo";
        if ("home-img".equals(type)) return "首页配图：" + homePageLabel(fi.getPage());
        if ("page-hero".equals(type)) return "页面背景图：" + pageLabel(fi.getPage());
        return "首页工厂图片：" + safeName(fi.getCaption());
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
}
