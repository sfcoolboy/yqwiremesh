package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.News;
import com.yqmetals.mapper.NewsMapper;
import com.yqmetals.service.NewsService;
import com.yqmetals.util.SlugUtil;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class NewsServiceImpl extends ServiceImpl<NewsMapper, News> implements NewsService {

    @Override
    public List<News> findPublished() {
        return list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .orderByDesc(News::getPublishDate));
    }

    @Override
    public List<News> findByCategory(String category) {
        return list(new LambdaQueryWrapper<News>()
                .eq(News::getDeleted, false)
                .eq(News::getCategory, category)
                .orderByDesc(News::getPublishDate));
    }

    @Override
    public News getByIdOrSlug(String idOrSlug) {
        if (idOrSlug == null || idOrSlug.isBlank()) {
            return null;
        }
        if (idOrSlug.matches("\\d+")) {
            News byId = getById(Long.valueOf(idOrSlug));
            if (byId != null) {
                return byId;
            }
        }
        return getOne(new LambdaQueryWrapper<News>()
                .eq(News::getSlug, idOrSlug), false);
    }

    @Override
    public boolean save(News n) {
        if (n.getSlug() == null || n.getSlug().isBlank()) {
            n.setSlug(generateUniqueSlug(n.getTitle(), null));
        }
        return super.save(n);
    }

    @Override
    public boolean updateById(News n) {
        boolean slugNeedsSync = false;
        if (n.getSlug() == null || n.getSlug().isBlank()) {
            slugNeedsSync = n.getTitle() != null;
        } else if (n.getTitle() != null) {
            News existing = getById(n.getId());
            String existingTitle = existing != null ? existing.getTitle() : null;
            if (existingTitle == null || !existingTitle.equals(n.getTitle())) {
                slugNeedsSync = true;
            }
        }
        if (slugNeedsSync) {
            n.setSlug(generateUniqueSlug(n.getTitle(), n.getId()));
        }
        return super.updateById(n);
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
