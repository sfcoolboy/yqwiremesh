package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.Product;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.mapper.ProductMapper;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.RebuildService;
import com.yqmetals.util.SlugUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ProductServiceImpl extends ServiceImpl<ProductMapper, Product> implements ProductService {

    private final CategoryMapper categoryMapper;
    private final RebuildService rebuildService;

    public ProductServiceImpl(CategoryMapper categoryMapper, RebuildService rebuildService) {
        this.categoryMapper = categoryMapper;
        this.rebuildService = rebuildService;
    }

    @Override
    public List<Product> findByCategoryId(Long categoryId) {
        List<Product> list = list(new LambdaQueryWrapper<Product>()
                .eq(Product::getCategoryId, categoryId)
                .eq(Product::getDeleted, false)
                .eq(Product::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Product::getSort));
        fillCategorySlugs(list);
        return list;
    }

    @Override
    public List<Product> findAllActive() {
        List<Product> list = list(new LambdaQueryWrapper<Product>()
                .eq(Product::getDeleted, false)
                .eq(Product::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Product::getSort));
        filterPublishedCategories(list);
        fillCategorySlugs(list);
        return list;
    }

    @Override
    public List<Product> findAllForAdmin() {
        List<Product> list = list(new LambdaQueryWrapper<Product>()
                .eq(Product::getDeleted, false)
                .orderByAsc(Product::getSort));
        fillCategorySlugs(list);
        return list;
    }

    @Override
    public Product getByIdOrSlug(String idOrSlug) {
        if (idOrSlug == null || idOrSlug.isBlank()) {
            return null;
        }
        Product product;
        if (idOrSlug.matches("\\d+")) {
            product = getOne(new LambdaQueryWrapper<Product>()
                    .eq(Product::getId, Long.valueOf(idOrSlug))
                    .eq(Product::getDeleted, false)
                    .eq(Product::getStatus, ContentStatus.PUBLISHED), false);
        } else {
            product = getOne(new LambdaQueryWrapper<Product>()
                    .eq(Product::getSlug, idOrSlug)
                    .eq(Product::getDeleted, false)
                    .eq(Product::getStatus, ContentStatus.PUBLISHED), false);
        }
        if (product != null && !isPublishedCategory(product.getCategoryId())) {
            return null;
        }
        if (product != null) {
            fillCategorySlugs(List.of(product));
        }
        return product;
    }

    @Override
    public long countPublishedByCategoryId(Long categoryId) {
        if (categoryId == null) {
            return 0;
        }
        return count(new LambdaQueryWrapper<Product>()
                .eq(Product::getCategoryId, categoryId)
                .eq(Product::getDeleted, false)
                .eq(Product::getStatus, ContentStatus.PUBLISHED));
    }

    @Override
    public boolean save(Product p) {
        normalizeStatus(p, null);
        validateForPublish(p, null);
        if (p.getSlug() == null || p.getSlug().isBlank()) {
            p.setSlug(generateUniqueSlug(p.getName(), null));
        }
        boolean saved = super.save(p);
        if (saved) {
            afterPublicChange(p, "发布产品 " + p.getName());
        }
        return saved;
    }

    @Override
    public boolean updateById(Product p) {
        Product existing = p.getId() == null ? null : getById(p.getId());
        boolean locked = existing != null && (existing.getPublishedAt() != null
                || ContentStatus.PUBLISHED.equals(ContentStatus.normalize(existing.getStatus())));
        if (locked && p.getCategoryId() != null && !p.getCategoryId().equals(existing.getCategoryId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "已发布产品不能修改所属分类；如需迁移请先下线并配置旧地址 301");
        }
        if (locked) {
            // 首次发布后锁定 slug，改名不改变既有 URL。
            p.setSlug(null);
        } else {
            boolean slugNeedsSync = false;
            if (p.getSlug() == null || p.getSlug().isBlank()) {
                slugNeedsSync = p.getName() != null;
            } else if (p.getName() != null) {
                String existingName = existing != null ? existing.getName() : null;
                if (existingName == null || !existingName.equals(p.getName())) {
                    slugNeedsSync = true;
                }
            }
            if (slugNeedsSync) {
                p.setSlug(generateUniqueSlug(p.getName(), p.getId()));
            }
        }
        normalizeStatus(p, existing);
        validateForPublish(p, existing);
        boolean updated = super.updateById(p);
        if (updated && shouldRebuild(existing, p)) {
            rebuildService.enqueue("PRODUCT", "更新产品 " + p.getName(), null);
        }
        return updated;
    }

    private void validateForPublish(Product incoming, Product existing) {
        if (!ContentStatus.PUBLISHED.equals(ContentStatus.normalize(incoming.getStatus()))) {
            return;
        }
        String name = firstNonBlank(incoming.getName(), existing != null ? existing.getName() : null);
        if (name == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "产品名称不能为空");
        }
        Long categoryId = incoming.getCategoryId() != null
                ? incoming.getCategoryId()
                : existing != null ? existing.getCategoryId() : null;
        if (categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择产品分类");
        }
        if (!isPublishedCategory(categoryId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "产品分类不存在或已下线，不能发布");
        }
        String imageUrl = firstNonBlank(incoming.getImageUrl(), existing != null ? existing.getImageUrl() : null);
        if (imageUrl == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "产品主图不能为空");
        }
    }

    private boolean isPublishedCategory(Long categoryId) {
        if (categoryId == null) {
            return false;
        }
        Category category = categoryMapper.selectById(categoryId);
        return category != null
                && !Boolean.TRUE.equals(category.getDeleted())
                && ContentStatus.PUBLISHED.equals(ContentStatus.normalize(category.getStatus()));
    }

    private String firstNonBlank(String first, String second) {
        if (first != null && !first.isBlank()) {
            return first.trim();
        }
        if (second != null && !second.isBlank()) {
            return second.trim();
        }
        return null;
    }

    private void filterPublishedCategories(List<Product> products) {
        if (products == null || products.isEmpty()) {
            return;
        }
        Set<Long> categoryIds = products.stream()
                .map(Product::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (categoryIds.isEmpty()) {
            products.clear();
            return;
        }
        Set<Long> publishedCategoryIds = categoryMapper.selectBatchIds(categoryIds).stream()
                .filter(category -> !Boolean.TRUE.equals(category.getDeleted()))
                .filter(category -> ContentStatus.PUBLISHED.equals(ContentStatus.normalize(category.getStatus())))
                .map(Category::getId)
                .collect(Collectors.toSet());
        products.removeIf(product -> product.getCategoryId() == null
                || !publishedCategoryIds.contains(product.getCategoryId()));
    }

    private void normalizeStatus(Product p, Product existing) {
        if (p.getStatus() == null || p.getStatus().isBlank()) {
            p.setStatus(existing != null ? ContentStatus.normalize(existing.getStatus()) : ContentStatus.PUBLISHED);
        } else {
            p.setStatus(ContentStatus.normalize(p.getStatus()));
        }
        if (ContentStatus.PUBLISHED.equals(p.getStatus()) && p.getPublishedAt() == null) {
            // 已发布过的产品再次编辑/重新发布时保留首次发布时间，不能每次保存都刷新。
            p.setPublishedAt(existing != null && existing.getPublishedAt() != null
                    ? existing.getPublishedAt()
                    : LocalDateTime.now());
        }
    }

    private boolean shouldRebuild(Product existing, Product updated) {
        String next = ContentStatus.normalize(updated.getStatus());
        if (ContentStatus.PUBLISHED.equals(next)) {
            return true;
        }
        if (existing == null) {
            return false;
        }
        // 已发布内容被下线，需要重建以移除静态页。
        return ContentStatus.PUBLISHED.equals(ContentStatus.normalize(existing.getStatus()));
    }

    private void afterPublicChange(Product p, String reason) {
        if (ContentStatus.PUBLISHED.equals(ContentStatus.normalize(p.getStatus()))) {
            rebuildService.enqueue("PRODUCT", reason, null);
        }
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
        LambdaQueryWrapper<Product> wrapper = new LambdaQueryWrapper<Product>()
                .eq(Product::getSlug, slug);
        if (excludeId != null) {
            wrapper.ne(Product::getId, excludeId);
        }
        return count(wrapper) > 0;
    }

    private void fillCategorySlugs(List<Product> products) {
        if (products == null || products.isEmpty()) {
            return;
        }
        Set<Long> categoryIds = products.stream()
                .map(Product::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (categoryIds.isEmpty()) {
            return;
        }
        Map<Long, String> slugById = new HashMap<>();
        for (Category c : categoryMapper.selectBatchIds(categoryIds)) {
            if (c.getSlug() != null) {
                slugById.put(c.getId(), c.getSlug());
            }
        }
        for (Product p : products) {
            if (p.getCategoryId() != null) {
                p.setCategorySlug(slugById.get(p.getCategoryId()));
            }
        }
    }
}
