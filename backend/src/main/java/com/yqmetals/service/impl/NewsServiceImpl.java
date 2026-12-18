package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.News;
import com.yqmetals.mapper.NewsMapper;
import com.yqmetals.service.NewsService;
import com.yqmetals.service.RebuildService;
import com.yqmetals.util.SlugUtil;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class NewsServiceImpl extends ServiceImpl<NewsMapper, News> implements NewsService {

    private final RebuildService rebuildService;

    public NewsServiceImpl(RebuildService rebuildService) {
        this.rebuildService = rebuildService;
    }

    @Override
    public List<News> findPublished() {
        return list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getStatus, ContentStatus.PUBLISHED)
                .orderByDesc(News::getPublishDate));
    }

    @Override
    public List<News> findByCategory(String category) {
        return list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getCategory, category)
                .eq(News::getStatus, ContentStatus.PUBLISHED)
                .orderByDesc(News::getPublishDate));
    }

    @Override
    public List<News> findAllForAdmin() {
        return list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .orderByDesc(News::getPublishDate));
    }

    @Override
    public News getByIdOrSlug(String idOrSlug) {
        if (idOrSlug == null || idOrSlug.isBlank()) {
            return null;
        }
        if (idOrSlug.matches("\\d+")) {
            News byId = getOne(new LambdaQueryWrapper<News>()
                    .eq(News::getId, Long.valueOf(idOrSlug))
                    .eq(News::getDeleted, false)
                    .eq(News::getStatus, ContentStatus.PUBLISHED), false);
            if (byId != null) {
                return byId;
            }
        }
        return getOne(new LambdaQueryWrapper<News>()
                .eq(News::getSlug, idOrSlug)
                .eq(News::getDeleted, false)
                .eq(News::getStatus, ContentStatus.PUBLISHED), false);
    }

    @Override
    public boolean save(News n) {
        normalizeStatus(n, null);
        if (n.getSlug() == null || n.getSlug().isBlank()) {
            n.setSlug(generateUniqueSlug(n.getTitle(), null));
        }
        boolean saved = super.save(n);
        if (saved && ContentStatus.PUBLISHED.equals(n.getStatus())) {
            rebuildService.enqueue("NEWS", "发布新闻 " + n.getTitle(), null);
        }
        return saved;
    }

    @Override
    public boolean updateById(News n) {
        News existing = n.getId() == null ? null : getById(n.getId());
        boolean slugNeedsSync = false;
        if (n.getSlug() == null || n.getSlug().isBlank()) {
            slugNeedsSync = n.getTitle() != null;
        } else if (n.getTitle() != null) {
            String existingTitle = existing != null ? existing.getTitle() : null;
            if (existingTitle == null || !existingTitle.equals(n.getTitle())) {
                slugNeedsSync = true;
            }
        }
        if (slugNeedsSync) {
            n.setSlug(generateUniqueSlug(n.getTitle(), n.getId()));
        }
        normalizeStatus(n, existing);
        boolean updated = super.updateById(n);
        if (updated && shouldRebuild(existing, n)) {
            rebuildService.enqueue("NEWS", "更新新闻 " + n.getTitle(), null);
        }
        return updated;
    }

    private void normalizeStatus(News n, News existing) {
        if (n.getStatus() == null || n.getStatus().isBlank()) {
            n.setStatus(existing != null ? ContentStatus.normalize(existing.getStatus()) : ContentStatus.PUBLISHED);
        } else {
            n.setStatus(ContentStatus.normalize(n.getStatus()));
        }
        if (ContentStatus.PUBLISHED.equals(n.getStatus()) && n.getPublishedAt() == null) {
            n.setPublishedAt(LocalDateTime.now());
        }
    }

    private boolean shouldRebuild(News existing, News updated) {
        String next = ContentStatus.normalize(updated.getStatus());
        if (ContentStatus.PUBLISHED.equals(next)) {
            return true;
        }
        return existing != null && ContentStatus.PUBLISHED.equals(ContentStatus.normalize(existing.getStatus()));
    }

    private String generateUniqueSlug(String source, Long excludeId) {
        String base = SlugUtil.slugify(source);
        if (base.isEmpty()) {
            base = "item";
        }
        String candidate = base;
        int i = 2;
        while (slugExists(candidate, excludeId)) {
            candidate = base + "-" + i;
            i++;
        }
        return candidate;
    }

    private boolean slugExists(String slug, Long excludeId) {
        LambdaQueryWrapper<News> wrapper = new LambdaQueryWrapper<News>()
                .eq(News::getSlug, slug);
        if (excludeId != null) {
            wrapper.ne(News::getId, excludeId);
        }
        return count(wrapper) > 0;
    }
}
