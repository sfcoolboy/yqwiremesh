package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.FaqCategory;
import com.yqmetals.entity.FaqItem;
import com.yqmetals.mapper.FaqCategoryMapper;
import com.yqmetals.mapper.FaqItemMapper;
import com.yqmetals.service.FaqService;
import com.yqmetals.util.SlugUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class FaqServiceImpl implements FaqService {

    private final FaqCategoryMapper categoryMapper;
    private final FaqItemMapper itemMapper;

    public FaqServiceImpl(FaqCategoryMapper categoryMapper, FaqItemMapper itemMapper) {
        this.categoryMapper = categoryMapper;
        this.itemMapper = itemMapper;
    }

    @Override
    public List<FaqCategory> publicTree() {
        List<FaqCategory> categories = categoryMapper.selectList(new LambdaQueryWrapper<FaqCategory>()
                .eq(FaqCategory::getDeleted, false)
                .eq(FaqCategory::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(FaqCategory::getSort)
                .orderByAsc(FaqCategory::getId));
        List<FaqCategory> result = new ArrayList<>();
        for (FaqCategory category : categories) {
            List<FaqItem> items = itemMapper.selectList(new LambdaQueryWrapper<FaqItem>()
                    .eq(FaqItem::getCategoryId, category.getId())
                    .eq(FaqItem::getDeleted, false)
                    .eq(FaqItem::getStatus, ContentStatus.PUBLISHED)
                    .orderByAsc(FaqItem::getSort)
                    .orderByAsc(FaqItem::getId));
            if (items.isEmpty()) continue;
            category.setItems(items);
            result.add(category);
        }
        return result;
    }

    @Override
    public List<FaqCategory> listCategories() {
        return categoryMapper.selectList(new LambdaQueryWrapper<FaqCategory>()
                .eq(FaqCategory::getDeleted, false)
                .orderByAsc(FaqCategory::getSort)
                .orderByAsc(FaqCategory::getId));
    }

    @Override
    public List<FaqItem> listItems(Long categoryId) {
        LambdaQueryWrapper<FaqItem> wrapper = new LambdaQueryWrapper<FaqItem>()
                .eq(FaqItem::getDeleted, false)
                .orderByAsc(FaqItem::getSort)
                .orderByAsc(FaqItem::getId);
        if (categoryId != null) wrapper.eq(FaqItem::getCategoryId, categoryId);
        List<FaqItem> items = itemMapper.selectList(wrapper);
        Map<Long, String> names = new HashMap<>();
        for (FaqCategory category : listCategories()) names.put(category.getId(), category.getName());
        for (FaqItem item : items) item.setCategoryName(names.get(item.getCategoryId()));
        return items;
    }

    @Override
    public FaqCategory createCategory(FaqCategory category) {
        normalizeCategory(category);
        category.setId(null);
        category.setDeleted(false);
        category.setSlug(generateSlug(category.getName(), category.getSlug(), null));
        categoryMapper.insert(category);
        return category;
    }

    @Override
    public FaqCategory updateCategory(Long id, FaqCategory category) {
        FaqCategory existing = categoryMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ category not found");
        }
        normalizeCategory(category);
        category.setId(id);
        category.setSlug(generateSlug(category.getName(), category.getSlug(), id));
        categoryMapper.updateById(category);
        return category;
    }

    @Override
    @Transactional
    public void deleteCategory(Long id) {
        FaqCategory existing = categoryMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ category not found");
        }
        Long items = itemMapper.selectCount(new LambdaQueryWrapper<FaqItem>()
                .eq(FaqItem::getCategoryId, id)
                .eq(FaqItem::getDeleted, false));
        if (items > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Delete FAQ items first");
        }
        String archived = existing.getSlug() + "-deleted-" + id;
        if (archived.length() > 120) archived = archived.substring(archived.length() - 120);
        categoryMapper.update(null, new LambdaUpdateWrapper<FaqCategory>()
                .eq(FaqCategory::getId, id)
                .set(FaqCategory::getSlug, archived));
        categoryMapper.deleteById(id);
    }

    @Override
    public FaqItem createItem(FaqItem item) {
        normalizeItem(item);
        item.setId(null);
        item.setDeleted(false);
        itemMapper.insert(item);
        return item;
    }

    @Override
    public FaqItem updateItem(Long id, FaqItem item) {
        FaqItem existing = itemMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ item not found");
        }
        if (item.getCategoryId() == null) item.setCategoryId(existing.getCategoryId());
        if (item.getQuestion() == null || item.getQuestion().isBlank()) item.setQuestion(existing.getQuestion());
        if (item.getAnswer() == null) item.setAnswer(existing.getAnswer());
        if (item.getSort() == null) item.setSort(existing.getSort());
        if (item.getStatus() == null) item.setStatus(existing.getStatus());
        normalizeItem(item);
        item.setId(id);
        itemMapper.updateById(item);
        return item;
    }

    @Override
    public void deleteItem(Long id) {
        FaqItem existing = itemMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ item not found");
        }
        itemMapper.deleteById(id);
    }

    private void normalizeCategory(FaqCategory category) {
        if (category.getName() == null || category.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "FAQ category name is required");
        }
        category.setName(category.getName().trim());
        category.setStatus(ContentStatus.normalize(category.getStatus()));
        if (category.getSort() == null) category.setSort(0);
    }

    private void normalizeItem(FaqItem item) {
        if (item.getCategoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "FAQ category is required");
        }
        FaqCategory category = categoryMapper.selectById(item.getCategoryId());
        if (category == null || Boolean.TRUE.equals(category.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "FAQ category not found");
        }
        if (item.getQuestion() == null || item.getQuestion().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "FAQ question is required");
        }
        item.setQuestion(item.getQuestion().trim());
        item.setAnswer(item.getAnswer() == null ? null : item.getAnswer().trim());
        item.setStatus(ContentStatus.normalize(item.getStatus()));
        if (ContentStatus.PUBLISHED.equals(item.getStatus()) && (item.getAnswer() == null || item.getAnswer().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A published FAQ answer is required");
        }
        if (item.getSort() == null) item.setSort(0);
    }

    private String generateSlug(String name, String rawSlug, Long excludeId) {
        String base = SlugUtil.slugify(rawSlug == null || rawSlug.isBlank() ? name : rawSlug);
        if (base.isEmpty()) base = "faq";
        String candidate = base;
        int i = 2;
        while (slugExists(candidate, excludeId)) {
            candidate = base + "-" + i;
            i++;
        }
        return candidate;
    }

    private boolean slugExists(String slug, Long excludeId) {
        LambdaQueryWrapper<FaqCategory> wrapper = new LambdaQueryWrapper<FaqCategory>()
                .eq(FaqCategory::getSlug, slug)
                .eq(FaqCategory::getDeleted, false);
        if (excludeId != null) wrapper.ne(FaqCategory::getId, excludeId);
        return categoryMapper.selectCount(wrapper) > 0;
    }
}
