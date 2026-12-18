package com.yqmetals.controller;

import com.yqmetals.entity.Product;
import com.yqmetals.service.ProductService;
import com.yqmetals.service.RebuildService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;
    private final RebuildService rebuildService;

    public ProductController(ProductService productService, RebuildService rebuildService) {
        this.productService = productService;
        this.rebuildService = rebuildService;
    }

    @GetMapping
    public List<Product> list() {
        return productService.findAllActive();
    }

    @GetMapping("/admin/list")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('product.view')")
    public List<Product> adminList() {
        return productService.findAllForAdmin();
    }

    @GetMapping("/category/{categoryId}")
    public List<Product> byCategory(@PathVariable Long categoryId) {
        return productService.findByCategoryId(categoryId);
    }

    @GetMapping("/{idOrSlug}")
    public Product get(@PathVariable String idOrSlug) {
        return productService.getByIdOrSlug(idOrSlug);
    }

    @PostMapping
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('product.create')")
    public Product create(@RequestBody Product p) {
        productService.save(p);
        return p;
    }

    @PutMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('product.edit')")
    public Product update(@PathVariable Long id, @RequestBody Product p) {
        p.setId(id);
        productService.updateById(p);
        return p;
    }

    @DeleteMapping("/{id}")
    @org.springframework.security.access.prepost.PreAuthorize("hasAuthority('product.delete')")
    public void delete(@PathVariable Long id) {
        Product existing = productService.getById(id);
        productService.removeById(id);
        rebuildService.enqueue("PRODUCT", "删除产品 " + (existing != null ? existing.getName() : id), null);
    }
}