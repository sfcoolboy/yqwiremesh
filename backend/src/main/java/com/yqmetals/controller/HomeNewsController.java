package com.yqmetals.controller;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.FactoryImage;
import com.yqmetals.entity.News;
import com.yqmetals.service.FactoryImageService;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.RebuildService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
public class HomeNewsController {

    private static final String TYPE = "news-home";
    private static final int MIN_IMAGES = 3;
    private static final int MAX_IMAGES = 4;
    private static final int MAX_SLOTS = 4;

    private final NewsService newsService;
    private final FactoryImageService factoryImageService;
    private final RebuildService rebuildService;

    public HomeNewsController(NewsService newsService,
                              FactoryImageService factoryImageService,
                              RebuildService rebuildService) {
        this.newsService = newsService;
        this.factoryImageService = factoryImageService;
        this.rebuildService = rebuildService;
    }

    @GetMapping("/api/admin/home-news")
    @PreAuthorize("hasAuthority('home.news.view')")
    public List<Map<String, Object>> adminList() {
        List<News> newsList = newsService.list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getHomeFeatured, true)
                .orderByAsc(News::getHomeSort)
                .orderByAsc(News::getId));
        return buildSlots(newsList);
    }

    @PutMapping("/api/admin/home-news")
    @PreAuthorize("hasAuthority('home.news.manage')")
    @Transactional
    public ResponseEntity<?> save(@RequestBody SaveRequest request, HttpServletRequest httpRequest) {
        List<SlotInput> slots = request == null || request.slots() == null
                ? List.of()
                : request.slots();
        if (slots.size() > MAX_SLOTS) {
            return badRequest("首页新闻最多配置 4 条");
        }

        Set<Long> seen = new HashSet<>();
        List<Long> nextIds = new ArrayList<>();
        for (int i = 0; i < slots.size(); i++) {
            SlotInput slot = slots.get(i);
            if (slot == null || slot.newsId() == null) {
                return badRequest("第 " + (i + 1) + " 个槽位未选择新闻");
            }
            if (!seen.add(slot.newsId())) {
                return badRequest("同一条新闻不能重复配置");
            }
            News news = newsService.getById(slot.newsId());
            if (news == null || Boolean.TRUE.equals(news.getDeleted())) {
                return badRequest("第 " + (i + 1) + " 个槽位的新闻不存在");
            }
            List<ImageInput> images = slot.images() == null ? List.of() : slot.images();
            if (images.size() < MIN_IMAGES || images.size() > MAX_IMAGES) {
                return badRequest("《" + news.getTitle() + "》必须配置 3–4 张首页图");
            }
            Set<String> urls = new HashSet<>();
            for (ImageInput image : images) {
                if (image == null || image.url() == null || image.url().isBlank()) {
                    return badRequest("《" + news.getTitle() + "》存在空图片");
                }
                if (!urls.add(image.url())) {
                    return badRequest("《" + news.getTitle() + "》存在重复图片");
                }
            }
            nextIds.add(slot.newsId());
        }

        List<News> currentlyFeatured = newsService.list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getHomeFeatured, true));
        for (News news : currentlyFeatured) {
            if (!nextIds.contains(news.getId())) {
                news.setHomeFeatured(false);
                news.setHomeSort(0);
                newsService.updateById(news);
            }
        }

        for (int i = 0; i < slots.size(); i++) {
            SlotInput slot = slots.get(i);
            News news = newsService.getById(slot.newsId());
            news.setHomeFeatured(true);
            news.setHomeSort(i + 1);
            newsService.updateById(news);

            factoryImageService.remove(new LambdaQueryWrapper<FactoryImage>()
                    .eq(FactoryImage::getType, TYPE)
                    .eq(FactoryImage::getPage, String.valueOf(news.getId())));
            List<ImageInput> images = slot.images();
            for (int j = 0; j < images.size(); j++) {
                ImageInput input = images.get(j);
                FactoryImage image = new FactoryImage();
                image.setImageUrl(input.url());
                image.setCaption(input.alt());
                image.setSort(j + 1);
                image.setType(TYPE);
                image.setPage(String.valueOf(news.getId()));
                image.setShowOnFactory(false);
                image.setEnabled(true);
                image.setDeleted(false);
                factoryImageService.save(image);
            }
        }

        if (httpRequest != null) {
            httpRequest.setAttribute("audit.detail", "更新首页新闻展示（" + slots.size() + " 条）");
        }
        if (!slots.isEmpty()) {
            rebuildService.enqueue("NEWS", "更新首页新闻展示", null);
        }
        return ResponseEntity.ok(Map.of("message", "saved", "slots", slots.size()));
    }

    @GetMapping("/api/public/home-news")
    public List<Map<String, Object>> publicList() {
        List<News> featured = newsService.list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getStatus, ContentStatus.PUBLISHED)
                .eq(News::getHomeFeatured, true)
                .orderByAsc(News::getHomeSort)
                .orderByAsc(News::getId));

        List<News> selected = new ArrayList<>();
        Set<Long> selectedIds = new HashSet<>();
        for (News news : featured) {
            if (selected.size() >= MAX_SLOTS) break;
            if (imagesFor(news.getId()).size() >= MIN_IMAGES) {
                selected.add(news);
                selectedIds.add(news.getId());
            }
        }

        if (selected.size() < MAX_SLOTS) {
            for (News news : newsService.findPublished()) {
                if (selected.size() >= MAX_SLOTS) break;
                if (selectedIds.contains(news.getId())) continue;
                if (imagesFor(news.getId()).size() >= MIN_IMAGES) {
                    selected.add(news);
                    selectedIds.add(news.getId());
                }
            }
        }

        if (selected.size() < MIN_IMAGES) {
            return List.of();
        }
        return buildSlots(selected);
    }

    private List<Map<String, Object>> buildSlots(List<News> newsList) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (News news : newsList) {
            List<FactoryImage> images = imagesFor(news.getId());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("newsId", news.getId());
            item.put("title", news.getTitle());
            item.put("slug", news.getSlug());
            item.put("sort", news.getHomeSort());
            item.put("images", images.stream().map(image -> {
                Map<String, Object> imageItem = new LinkedHashMap<>();
                imageItem.put("id", image.getId());
                imageItem.put("url", image.getImageUrl());
                imageItem.put("alt", image.getCaption());
                imageItem.put("sort", image.getSort());
                return imageItem;
            }).collect(Collectors.toList()));
            result.add(item);
        }
        return result;
    }

    private List<FactoryImage> imagesFor(Long newsId) {
        if (newsId == null) return List.of();
        return factoryImageService.findAll().stream()
                .filter(image -> TYPE.equals(image.getType()))
                .filter(image -> String.valueOf(newsId).equals(image.getPage()))
                .filter(image -> !Boolean.FALSE.equals(image.getEnabled()))
                .filter(image -> image.getImageUrl() != null && !image.getImageUrl().isBlank())
                .sorted((a, b) -> {
                    int sa = a.getSort() == null ? 0 : a.getSort();
                    int sb = b.getSort() == null ? 0 : b.getSort();
                    if (sa != sb) return Integer.compare(sa, sb);
                    return Long.compare(
                            a.getId() == null ? 0 : a.getId(),
                            b.getId() == null ? 0 : b.getId());
                })
                .limit(MAX_IMAGES)
                .collect(Collectors.toList());
    }

    private ResponseEntity<?> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("error", message));
    }

    public record SaveRequest(List<SlotInput> slots) {}

    public record SlotInput(Long newsId, List<ImageInput> images) {}

    public record ImageInput(String url, String alt) {}
}
