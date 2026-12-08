package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.service.CategoryService;
import com.yqmetals.util.SlugUtil;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CategoryServiceImpl extends ServiceImpl<CategoryMapper, Category> implements CategoryService {

    @Override
    public List<Category> findTree() {
        return list(new LambdaQueryWrapper<Category>()
                .isNull(Category::getParentId)
                .eq(Category::getType, "PRODUCT")
                .eq(Category::getDeleted, false)
                .orderByAsc(Category::getSort));
    }

    @Override
    public List<Category> findByType(String type) {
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
                .eq(Category::getDeleted, false), false);
    }

    @Override
    public boolean save(Category c) {
        if (c.getSlug() == null || c.getSlug().isBlank()) {
            c.setSlug(generateUniqueSlug(c.getNameEn(), null));
        }
        return super.save(c);
    }

    @Override
    public boolean updateById(Category c) {
        boolean slugNeedsSync = false;
        if (c.getSlug() == null || c.getSlug().isBlank()) {
            slugNeedsSync = c.getNameEn() != null;
        } else if (c.getNameEn() != null) {
            Category existing = getById(c.getId());
            String existingName = existing != null ? existing.getNameEn() : null;
            if (existingName == null || !existingName.equals(c.getNameEn())) {
                slugNeedsSync = true;
            }
        }
        if (slugNeedsSync) {
            c.setSlug(generateUniqueSlug(c.getNameEn(), c.getId()));
        }
        return super.updateById(c);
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
