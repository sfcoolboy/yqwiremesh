package com.yqmetals.controller;

import com.yqmetals.entity.FaqCategory;
import com.yqmetals.entity.FaqItem;
import com.yqmetals.service.FaqService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/faq")
@PreAuthorize("hasAuthority('faq.view')")
public class FaqController {

    private final FaqService faqService;

    public FaqController(FaqService faqService) {
        this.faqService = faqService;
    }

    @GetMapping("/categories")
    public List<FaqCategory> categories() {
        return faqService.listCategories();
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqCategory createCategory(@RequestBody FaqCategory category, HttpServletRequest request) {
        FaqCategory saved = faqService.createCategory(category);
        request.setAttribute("audit.detail", "创建FAQ类别 " + saved.getName());
        return saved;
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqCategory updateCategory(@PathVariable Long id, @RequestBody FaqCategory category,
                                      HttpServletRequest request) {
        FaqCategory saved = faqService.updateCategory(id, category);
        request.setAttribute("audit.detail", "更新FAQ类别 " + saved.getName());
        return saved;
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public void deleteCategory(@PathVariable Long id, HttpServletRequest request) {
        FaqCategory existing = faqService.listCategories().stream()
                .filter(item -> item.getId().equals(id)).findFirst().orElse(null);
        faqService.deleteCategory(id);
        request.setAttribute("audit.detail", "删除FAQ类别 " + (existing != null ? existing.getName() : id));
    }

    @GetMapping("/items")
    public List<FaqItem> items(@RequestParam(required = false) Long categoryId) {
        return faqService.listItems(categoryId);
    }

    @PostMapping("/items")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqItem createItem(@RequestBody FaqItem item, HttpServletRequest request) {
        FaqItem saved = faqService.createItem(item);
        request.setAttribute("audit.detail", "创建FAQ问答 " + saved.getQuestion());
        return saved;
    }

    @PutMapping("/items/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqItem updateItem(@PathVariable Long id, @RequestBody FaqItem item, HttpServletRequest request) {
        FaqItem saved = faqService.updateItem(id, item);
        request.setAttribute("audit.detail", "更新FAQ问答 " + saved.getQuestion());
        return saved;
    }

    @DeleteMapping("/items/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public void deleteItem(@PathVariable Long id, HttpServletRequest request) {
        FaqItem existing = faqService.listItems(null).stream()
                .filter(item -> item.getId().equals(id)).findFirst().orElse(null);
        faqService.deleteItem(id);
        request.setAttribute("audit.detail", "删除FAQ问答 " + (existing != null ? existing.getQuestion() : id));
    }
}
