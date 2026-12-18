package com.yqmetals.controller;

import com.yqmetals.entity.News;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.RebuildService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/news")
public class NewsController {

    private final NewsService newsService;
    private final RebuildService rebuildService;

    public NewsController(NewsService newsService, RebuildService rebuildService) {
        this.newsService = newsService;
        this.rebuildService = rebuildService;
    }

    @GetMapping
    public List<News> list() {
        return newsService.findPublished();
    }

    @GetMapping("/admin/list")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('news.view')")
    public List<News> adminList() {
        return newsService.findAllForAdmin();
    }

    @GetMapping("/category/{category}")
    public List<News> byCategory(@PathVariable String category) {
        return newsService.findByCategory(category);
    }

    @GetMapping("/{idOrSlug}")
    public News get(@PathVariable String idOrSlug) {
        return newsService.getByIdOrSlug(idOrSlug);
    }

    @PostMapping
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('news.create')")
    public News create(@RequestBody News n) {
        normalizeAuthor(n);
        newsService.save(n);
        return n;
    }

    @PutMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('news.edit')")
    public News update(@PathVariable Long id, @RequestBody News n) {
        normalizeAuthor(n);
        n.setId(id);
        newsService.updateById(n);
        return n;
    }

    @DeleteMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('news.delete')")
    public void delete(@PathVariable Long id) {
        News existing = newsService.getById(id);
        newsService.removeById(id);
        rebuildService.enqueue("NEWS", "删除新闻 " + (existing != null ? existing.getTitle() : id), null);
    }

    private void normalizeAuthor(News news) {
        if (news == null || news.getAuthor() == null) return;
        String author = news.getAuthor().trim();
        if (author.isEmpty()) {
            news.setAuthor(null);
            return;
        }
        news.setAuthor(author.length() > 100 ? author.substring(0, 100) : author);
    }
}