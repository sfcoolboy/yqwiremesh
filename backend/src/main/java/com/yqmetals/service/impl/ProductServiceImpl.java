package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.Product;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.mapper.ProductMapper;
import com.yqmetals.service.ProductService;
import com.yqmetals.util.SlugUtil;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ProductServiceImpl extends ServiceImpl<ProductMapper, Product> implements ProductService {

    private final CategoryMapper categoryMapper;

    public ProductServiceImpl(CategoryMapper categoryMapper) {
        this.categoryMapper = categoryMapper;
    }

    @Override
    public List<Product> findByCategoryId(Long categoryId) {
        List<Product> list = list(new LambdaQueryWrapper<Product>()
                .eq(Product::getCategoryId, categoryId)
                .eq(Product::getDeleted, false)
                .orderByAsc(Product::getSort));
        fillCategorySlugs(list);
        return list;
    }

    @Override
    public List<Product> findAllActive() {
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
            product = getById(Long.valueOf(idOrSlug));
        } else {
            product = getOne(new LambdaQueryWrapper<Product>()
                    .eq(Product::getSlug, idOrSlug), false);
        }
        if (product != null) {
            fillCategorySlugs(List.of(product));
        }
        return product;
    }

    @Override
    public boolean save(Product p) {
        if (p.getSlug() == null || p.getSlug().isBlank()) {
            p.setSlug(generateUniqueSlug(p.getName(), null));
        }
        return super.save(p);
    }

    @Override
    public boolean updateById(Product p) {
        boolean slugNeedsSync = false;
        if (p.getSlug() == null || p.getSlug().isBlank()) {
            slugNeedsSync = p.getName() != null;
        } else if (p.getName() != null) {
            Product existing = getById(p.getId());
            String existingName = existing != null ? existing.getName() : null;
            if (existingName == null || !existingName.equals(p.getName())) {
                slugNeedsSync = true;
            }
        }
        if (slugNeedsSync) {
            p.setSlug(generateUniqueSlug(p.getName(), p.getId()));
        }
        return super.updateById(p);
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
