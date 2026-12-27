package com.yqmetals.controller;

import com.yqmetals.entity.Category;
import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 产品详情页相关新闻：按“类目关键词 → 本类目产品名 → 今年产品名 → 最新”四层补齐。
 */
@RestController
@RequestMapping("/api/products")
public class RelatedNewsController {

    private final ProductService productService;
    private final CategoryService categoryService;
    private final NewsService newsService;

    public RelatedNewsController(ProductService productService,
                                 CategoryService categoryService,
                                 NewsService newsService) {
        this.productService = productService;
        this.categoryService = categoryService;
        this.newsService = newsService;
    }

    @GetMapping("/{slug}/related-news")
    public ResponseEntity<?> relatedNews(@PathVariable String slug) {
        Product product = productService.getByIdOrSlug(slug);
        if (product == null || !"PUBLISHED".equals(product.getStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "产品不存在或已下线");
        }
        Category category = categoryService.getById(product.getCategoryId());
        List<Product> allProducts = productService.findAllActive();
        List<News> published = newsService.findPublished();

        List<NewsMatcher> matchers = new ArrayList<>();
        for (News news : published) {
            matchers.add(new NewsMatcher(news, tokenize(news.getTitle() + " " + safe(news.getSummary()) + " " + safe(news.getContent()))));
        }

        List<News> selected = new ArrayList<>();
        Set<Long> used = new LinkedHashSet<>();

        collectTier(selected, used, filterByCategory(matchers, category), 2);
        collectTier(selected, used, filterByCategoryProducts(matchers, allProducts, product.getCategoryId()), 2);
        collectTier(selected, used, filterByAnyProductCurrentYear(matchers, allProducts), 2);

        if (selected.size() < 2) {
            List<News> latest = new ArrayList<>(published);
            latest.sort(Comparator.comparing(RelatedNewsController::publishTime,
                    Comparator.nullsLast(Comparator.reverseOrder())));
            for (News news : latest) {
                if (selected.size() >= 2) break;
                if (used.add(news.getId())) selected.add(news);
            }
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (News news : selected) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", news.getId());
            item.put("title", news.getTitle());
            item.put("slug", news.getSlug());
            item.put("summary", news.getSummary());
            item.put("coverImageUrl", news.getCoverImageUrl());
            item.put("publishDate", news.getPublishDate());
            result.add(item);
        }
        return ResponseEntity.ok(result);
    }

    private void collectTier(List<News> selected, Set<Long> used, List<News> candidates, int limit) {
        if (selected.size() >= limit || candidates.isEmpty()) return;
        List<News> shuffled = new ArrayList<>(candidates);
        Collections.shuffle(shuffled);
        for (News news : shuffled) {
            if (selected.size() >= limit) break;
            if (news.getId() != null && used.add(news.getId())) {
                selected.add(news);
            }
        }
    }

    private List<News> filterByCategory(List<NewsMatcher> matchers, Category category) {
        if (category == null) return List.of();
        Set<String> keywords = new LinkedHashSet<>();
        addKeyword(keywords, category.getNameEn());
        addKeyword(keywords, category.getSlug() == null ? null : category.getSlug().replace('-', ' '));
        List<News> result = new ArrayList<>();
        for (NewsMatcher matcher : matchers) {
            for (String keyword : keywords) {
                if (containsAllTokens(matcher.tokens, keyword)) {
                    result.add(matcher.news);
                    break;
                }
            }
        }
        return result;
    }

    private List<News> filterByCategoryProducts(List<NewsMatcher> matchers, List<Product> products, Long categoryId) {
        List<String> names = new ArrayList<>();
        for (Product product : products) {
            if (categoryId != null && categoryId.equals(product.getCategoryId())) {
                names.add(product.getName());
            }
        }
        return matchAnyKeyword(matchers, names);
    }

    private List<News> filterByAnyProductCurrentYear(List<NewsMatcher> matchers, List<Product> products) {
        int year = LocalDate.now().getYear();
        List<String> names = new ArrayList<>();
        for (Product product : products) {
            names.add(product.getName());
        }
        List<News> matched = matchAnyKeyword(matchers, names);
        List<News> result = new ArrayList<>();
        for (News news : matched) {
            LocalDateTime time = publishTime(news);
            if (time != null && time.getYear() == year) {
                result.add(news);
            }
        }
        return result;
    }

    private List<News> matchAnyKeyword(List<NewsMatcher> matchers, List<String> keywords) {
        List<News> result = new ArrayList<>();
        Set<String> cleaned = new LinkedHashSet<>();
        for (String keyword : keywords) {
            addKeyword(cleaned, keyword);
        }
        for (NewsMatcher matcher : matchers) {
            for (String keyword : cleaned) {
                if (containsAllTokens(matcher.tokens, keyword)) {
                    result.add(matcher.news);
                    break;
                }
            }
        }
        return result;
    }

    private void addKeyword(Set<String> keywords, String raw) {
        String normalized = normalize(raw);
        if (!normalized.isBlank()) keywords.add(normalized);
    }

    private boolean containsAllTokens(List<String> textTokens, String keyword) {
        if (keyword == null || keyword.isBlank()) return false;
        List<String> required = new ArrayList<>();
        for (String token : keyword.split(" ")) {
            if (token.length() > 1 && !token.matches("\\d+")) {
                required.add(token);
            }
        }
        if (required.isEmpty()) return false;
        return textTokens.containsAll(required);
    }

    private List<String> tokenize(String raw) {
        String normalized = normalize(raw);
        List<String> tokens = new ArrayList<>();
        if (normalized.isBlank()) return tokens;
        for (String token : normalized.split(" ")) {
            if (!token.isBlank()) tokens.add(token);
        }
        return tokens;
    }

    private String normalize(String raw) {
        if (raw == null) return "";
        String text = raw.replaceAll("<[^>]+>", " ");
        text = Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        text = text.replaceAll("[^a-z0-9\\u4e00-\\u9fa5]+", " ");
        StringBuilder sb = new StringBuilder();
        for (String token : text.trim().split("\\s+")) {
            if (token.isBlank()) continue;
            if (token.length() > 3 && token.endsWith("s") && !token.endsWith("ss")) {
                token = token.substring(0, token.length() - 1);
            }
            if (sb.length() > 0) sb.append(' ');
            sb.append(token);
        }
        return sb.toString();
    }

    private static LocalDateTime publishTime(News news) {
        if (news.getPublishDate() != null) return news.getPublishDate();
        return news.getPublishedAt();
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }

    private record NewsMatcher(News news, List<String> tokens) {
    }
}
