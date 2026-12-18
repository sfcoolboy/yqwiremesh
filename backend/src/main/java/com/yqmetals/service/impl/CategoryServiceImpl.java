package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.RebuildService;
import com.yqmetals.util.SlugUtil;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class CategoryServiceImpl extends ServiceImpl<CategoryMapper, Category> implements CategoryService {

    private final RebuildService rebuildService;

    public CategoryServiceImpl(RebuildService rebuildService) {
        this.rebuildService = rebuildService;
    }

    @Override
    public List<Category> findTree() {
        return list(new LambdaQueryWrapper<Category>()
                .isNull(Category::getParentId)
                .eq(Category::getType, "PRODUCT")
                .eq(Category::getDeleted, false)
                .eq(Category::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Category::getSort));
    }

    @Override
    public List<Category> findByType(String type) {
        return list(new LambdaQueryWrapper<Category>()
                .eq(Category::getType, type)
                .eq(Category::getDeleted, false)
                .eq(Category::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Category::getSort));
    }

    @Override
    public List<Category> findByTypeForAdmin(String type) {
        return list(new LambdaQueryWrapper<Category>()
                .eq(Category::getType, type)
                .eq(Category::getDeleted, false)
                .orderByAsc(Category::getSort));
    }

    @Override
    public List<Category> findByParentId(Long parentId) {
        return list(new LambdaQueryWrapper<Category>()
                .eq(Category::getParentId, parentId)
                .eq(Category::getDeleted, false)
                .eq(Category::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Category::getSort));
    }

    @Override
    public Category getBySlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return null;
        }
        return getOne(new LambdaQueryWrapper<Category>()
                .eq(Category::getSlug, slug)
                .eq(Category::getType, "PRODUCT")
                .eq(Category::getDeleted, false)
                .eq(Category::getStatus, ContentStatus.PUBLISHED), false);
    }

    @Override
    public boolean save(Category c) {
        normalizeStatus(c, null);
        if (c.getSlug() == null || c.getSlug().isBlank()) {
            c.setSlug(generateUniqueSlug(c.getNameEn(), null));
        }
        boolean saved = super.save(c);
        if (saved && ContentStatus.PUBLISHED.equals(c.getStatus())) {
            rebuildService.enqueue("CATEGORY", "发布类目 " + c.getNameEn(), null);
        }
        return saved;
    }

    @Override
    public boolean updateById(Category c) {
        Category existing = c.getId() == null ? null : getById(c.getId());
        boolean slugNeedsSync = false;
        if (c.getSlug() == null || c.getSlug().isBlank()) {
            slugNeedsSync = c.getNameEn() != null;
        } else if (c.getNameEn() != null) {
            String existingName = existing != null ? existing.getNameEn() : null;
            if (existingName == null || !existingName.equals(c.getNameEn())) {
                slugNeedsSync = true;
            }
        }
        if (slugNeedsSync) {
            c.setSlug(generateUniqueSlug(c.getNameEn(), c.getId()));
        }
        normalizeStatus(c, existing);
        boolean updated = super.updateById(c);
        if (updated && shouldRebuild(existing, c)) {
            rebuildService.enqueue("CATEGORY", "更新类目 " + c.getNameEn(), null);
        }
        return updated;
    }

    private void normalizeStatus(Category c, Category existing) {
        if (c.getStatus() == null || c.getStatus().isBlank()) {
            c.setStatus(existing != null ? ContentStatus.normalize(existing.getStatus()) : ContentStatus.PUBLISHED);
        } else {
            c.setStatus(ContentStatus.normalize(c.getStatus()));
        }
        if (ContentStatus.PUBLISHED.equals(c.getStatus()) && c.getPublishedAt() == null) {
            c.setPublishedAt(LocalDateTime.now());
        }
    }

    private boolean shouldRebuild(Category existing, Category updated) {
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
        LambdaQueryWrapper<Category> wrapper = new LambdaQueryWrapper<Category>()
                .eq(Category::getSlug, slug);
        if (excludeId != null) {
            wrapper.ne(Category::getId, excludeId);
        }
        return count(wrapper) > 0;
    }
}
