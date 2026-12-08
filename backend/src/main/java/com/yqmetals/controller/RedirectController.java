package com.yqmetals.controller;

import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

/**
 * 旧的数值型详情 URL（/product/{id}、/news/{id}）301 迁移到语义化 slug URL。
 * 仅由 Nginx 在命中数字 ID 时代理进来，查不到或缺少 slug 时返回 404。
 */
@RestController
public class RedirectController {

    @Value("${app.base-url}")
    private String baseUrl;

    private final ProductService productService;
    private final NewsService newsService;

    public RedirectController(ProductService productService, NewsService newsService) {
        this.productService = productService;
        this.newsService = newsService;
    }

    @GetMapping("/redirect/product/{id}")
    public ResponseEntity<Void> redirectProduct(@PathVariable Long id) {
        Product product = productService.getByIdOrSlug(String.valueOf(id));
        if (product == null
                || Boolean.TRUE.equals(product.getDeleted())
                || product.getSlug() == null || product.getSlug().isBlank()
                || product.getCategorySlug() == null || product.getCategorySlug().isBlank()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        String location = baseUrl + "/products/" + product.getCategorySlug() + "/" + product.getSlug();
        return ResponseEntity.status(HttpStatus.MOVED_PERMANENTLY)
                .location(URI.create(location))
                .build();
    }

    @GetMapping("/redirect/news/{id}")
    public ResponseEntity<Void> redirectNews(@PathVariable Long id) {
        News news = newsService.getByIdOrSlug(String.valueOf(id));
        if (news == null
                || Boolean.TRUE.equals(news.getDeleted())
                || news.getSlug() == null || news.getSlug().isBlank()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        String location = baseUrl + "/news/" + news.getSlug();
        return ResponseEntity.status(HttpStatus.MOVED_PERMANENTLY)
                .location(URI.create(location))
                .build();
    }
}
