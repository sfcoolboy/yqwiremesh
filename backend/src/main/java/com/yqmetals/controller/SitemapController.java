package com.yqmetals.controller;

import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.entity.Category;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.NavGroupService;
import com.yqmetals.service.CustomPageService;
import com.yqmetals.entity.NavGroup;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.time.format.DateTimeFormatter;
import java.time.LocalDateTime;
import java.time.Duration;

@RestController
@RequestMapping("")
public class SitemapController {

    @Value("${app.base-url}")
    private String baseUrl;

    private final NewsService newsService;
    private final ProductService productService;
    private final CategoryService categoryService;
    private final NavGroupService navGroupService;
    private final CustomPageService customPageService;

    public SitemapController(NewsService newsService, ProductService productService,
                             CategoryService categoryService, NavGroupService navGroupService,
                             CustomPageService customPageService) {
        this.newsService = newsService;
        this.productService = productService;
        this.categoryService = categoryService;
        this.navGroupService = navGroupService;
        this.customPageService = customPageService;
    }

    private static String escapeXml(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    @GetMapping(value = "/sitemap.xml", produces = "application/xml;charset=UTF-8")
    public ResponseEntity<String> sitemap() {
        List<News> newsList = newsService.findPublished();
        List<Product> productList = productService.findAllActive();

        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"\n");
        sb.append("        xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">\n");

        // Static pages with priorities
        sb.append("  <url><loc>").append(baseUrl).append("/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/products</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/about</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/contact</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/factory</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/news</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>\n");
        sb.append("  <url><loc>").append(baseUrl).append("/about/faq</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n");
        for (com.yqmetals.entity.CustomPage page : customPageService.publicList()) {
            if (page.getSlug() == null || page.getSlug().isBlank()) continue;
            sb.append(String.format("  <url><loc>%s/about/%s</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n", baseUrl, page.getSlug()));
        }

        for (NavGroup group : navGroupService.listActive()) {
            if (group.getSlug() == null || group.getSlug().isBlank()) continue;
            sb.append(String.format("  <url><loc>%s/%s</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>\n", baseUrl, group.getSlug()));
        }

        // Category landing pages (added in phase 6.2)
        List<Category> categoryList = categoryService.findByType("PRODUCT");
        for (Category c : categoryList) {
            if (c.getSlug() == null || c.getSlug().isBlank()) {
                continue;
            }
            LocalDateTime catLastmod = c.getUpdateTime() != null ? c.getUpdateTime() : c.getCreateTime();
            if (catLastmod != null) {
                sb.append(String.format("  <url><loc>%s/products/%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n", baseUrl, c.getSlug(), catLastmod.format(DateTimeFormatter.ISO_LOCAL_DATE)));
            } else {
                sb.append(String.format("  <url><loc>%s/products/%s</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>\n", baseUrl, c.getSlug()));
            }
        }

        // Product detail pages
        for (Product p : productList) {
            if (p.getSlug() == null || p.getSlug().isBlank()
                    || p.getCategorySlug() == null || p.getCategorySlug().isBlank()) {
                continue;
            }
            LocalDateTime lastmod = p.getUpdateTime() != null ? p.getUpdateTime() : p.getCreateTime();
            sb.append(String.format("  <url><loc>%s/products/%s/%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.6</priority>", baseUrl, p.getCategorySlug(), p.getSlug(), lastmod.format(DateTimeFormatter.ISO_LOCAL_DATE)));
            if (p.getImageUrl() != null) {
                sb.append(String.format("<image:image><image:loc>%s%s</image:loc><image:caption>%s</image:caption></image:image>", baseUrl, escapeXml(p.getImageUrl()), escapeXml(p.getName())));
            }
            sb.append("</url>\n");
        }

        // News detail pages
        for (News n : newsList) {
            if (n.getSlug() == null || n.getSlug().isBlank()) {
                continue;
            }
            sb.append(String.format("  <url><loc>%s/news/%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.5</priority>", baseUrl, n.getSlug(), n.getPublishDate().format(DateTimeFormatter.ISO_LOCAL_DATE)));
            if (n.getCoverImageUrl() != null) {
                sb.append(String.format("<image:image><image:loc>%s%s</image:loc><image:caption>%s</image:caption></image:image>", baseUrl, escapeXml(n.getCoverImageUrl()), escapeXml(n.getTitle())));
            }
            sb.append("</url>\n");
        }

        sb.append("</urlset>");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_XML)
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .body(sb.toString());
    }
}
