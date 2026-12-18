package com.yqmetals.controller;

import com.yqmetals.entity.Category;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.RebuildService;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryService categoryService;
    private final ProductService productService;
    private final RebuildService rebuildService;

    public CategoryController(CategoryService categoryService, ProductService productService,
                              RebuildService rebuildService) {
        this.categoryService = categoryService;
        this.productService = productService;
        this.rebuildService = rebuildService;
    }

    @GetMapping("/tree")
    public List<Category> tree() {
        return categoryService.findTree();
    }

    @GetMapping("/list/{type}")
    public List<Category> listByType(@PathVariable String type) {
        return categoryService.findByType(type);
    }

    @GetMapping("/admin/list/{type}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('category.view')")
    public List<Category> adminListByType(@PathVariable String type) {
        return categoryService.findByTypeForAdmin(type);
    }

    @GetMapping("/{parentId}/children")
    public List<Category> children(@PathVariable Long parentId) {
        return categoryService.findByParentId(parentId);
    }

    // 分类落地页接口：按 slug 返回分类信息与其下产品列表，保证落地页有实质内容。
    @GetMapping("/slug/{slug}")
    public Map<String, Object> detailBySlug(@PathVariable String slug) {
        Category category = categoryService.getBySlug(slug);
        List<com.yqmetals.entity.Product> products =
                category != null ? productService.findByCategoryId(category.getId()) : List.of();
        // category 不存在时返回 null，前端据此走 not-found 分支；Map.of 不允许 null 值，故用 HashMap。
        Map<String, Object> result = new HashMap<>();
        result.put("category", category);
        result.put("products", products);
        return result;
    }

    @PostMapping
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('category.create')")
    public Category create(@RequestBody Category c) {
        categoryService.save(c);
        return c;
    }

    @PutMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('category.edit')")
    public Category update(@PathVariable Long id, @RequestBody Category c) {
        c.setId(id);
        categoryService.updateById(c);
        return c;
    }

    @DeleteMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('category.delete')")
    public void delete(@PathVariable Long id) {
        Category existing = categoryService.getById(id);
        categoryService.removeById(id);
        rebuildService.enqueue("CATEGORY", "删除类目 " + (existing != null ? existing.getNameEn() : id), null);
    }
}