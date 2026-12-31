package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.NavGroup;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.NavGroupService;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.RebuildService;
import com.yqmetals.util.SlugUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class CategoryServiceImpl extends ServiceImpl<CategoryMapper, Category> implements CategoryService {

    private final RebuildService rebuildService;
    private final NavGroupService navGroupService;
    private final ProductService productService;

    public CategoryServiceImpl(RebuildService rebuildService, NavGroupService navGroupService,
                               ProductService productService) {
        this.rebuildService = rebuildService;
        this.navGroupService = navGroupService;
        this.productService = productService;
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

    private static final java.util.Set<String> ALLOWED_TYPES = java.util.Set.of("PRODUCT", "NEWS", "FACTORY");

    private void validateFactoryFields(Category c, Category existing) {
        String effectiveType = c.getType() != null ? c.getType()
                : existing != null ? existing.getType() : null;
        if (!"FACTORY".equals(effectiveType)) return;
        if (c.getNameEn() != null) c.setNameEn(c.getNameEn().trim());
        String name = c.getNameEn() != null ? c.getNameEn()
                : existing != null ? existing.getNameEn() : null;
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "工厂页类目名称不能为空");
        }
        if (name.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "工厂页类目名称不能超过 80 个字符");
        }
        if (c.getSort() != null && c.getSort() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "排序必须是非负整数");
        }
    }

    @Override
    public boolean save(Category c) {
        if (c.getType() == null || c.getType().isBlank()) c.setType("PRODUCT");
        c.setType(c.getType().trim().toUpperCase());
        if (!ALLOWED_TYPES.contains(c.getType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "类目类型无效");
        }
        validateFactoryFields(c, null);
        normalizeStatus(c, null);
        validateNavGroup(c, null);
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
        if (c.getType() != null) {
            c.setType(c.getType().trim().toUpperCase());
            if (!ALLOWED_TYPES.contains(c.getType())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "类目类型无效");
            }
            if (existing != null && "FACTORY".equals(existing.getType()) && !"FACTORY".equals(c.getType())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "工厂页类目不允许修改类型");
            }
        }
        validateFactoryFields(c, existing);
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
        validateUnpublish(c, existing);
        validateNavGroup(c, existing);
        boolean updated = super.updateById(c);
        if (updated && shouldRebuild(existing, c)) {
            rebuildService.enqueue("CATEGORY", "更新类目 " + c.getNameEn(), null);
        }
        return updated;
    }

    private void validateUnpublish(Category c, Category existing) {
        if (existing == null) {
            return;
        }
        String type = c.getType() != null ? c.getType() : existing.getType();
        if (!"PRODUCT".equals(type)) {
            return;
        }
        String previous = ContentStatus.normalize(existing.getStatus());
        String next = ContentStatus.normalize(c.getStatus());
        if (!ContentStatus.PUBLISHED.equals(previous) || ContentStatus.PUBLISHED.equals(next)) {
            return;
        }
        long publishedProducts = productService.countPublishedByCategoryId(existing.getId());
        if (publishedProducts > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "该分类下还有 " + publishedProducts + " 个已发布产品，请先迁移或下线产品");
        }
    }

    private void validateNavGroup(Category c, Category existing) {
        String type = c.getType() != null ? c.getType() : existing != null ? existing.getType() : "PRODUCT";
        if (!"PRODUCT".equals(type)) return;
        String status = c.getStatus() != null ? ContentStatus.normalize(c.getStatus())
                : existing != null ? ContentStatus.normalize(existing.getStatus()) : ContentStatus.PUBLISHED;
        if (!ContentStatus.PUBLISHED.equals(status)) return;
        Long groupId = c.getNavGroupId() != null ? c.getNavGroupId()
                : existing != null ? existing.getNavGroupId() : null;
        if (groupId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product category must belong to a navigation group");
        }
        NavGroup group = navGroupService.getById(groupId);
        if (group == null || Boolean.TRUE.equals(group.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Navigation group not found");
        }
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
