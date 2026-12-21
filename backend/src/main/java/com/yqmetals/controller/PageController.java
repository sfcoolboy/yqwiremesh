package com.yqmetals.controller;

import com.yqmetals.entity.CustomPage;
import com.yqmetals.service.CustomPageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/pages")
@PreAuthorize("hasAuthority('page.view')")
public class PageController {

    private final CustomPageService pageService;

    public PageController(CustomPageService pageService) {
        this.pageService = pageService;
    }

    @GetMapping
    public List<CustomPage> list() {
        return pageService.adminList();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('page.manage')")
    public CustomPage create(@RequestBody CustomPage page, HttpServletRequest request) {
        CustomPage saved = pageService.create(page);
        request.setAttribute("audit.detail", "创建页面 " + saved.getTitle());
        return saved;
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('page.manage')")
    public CustomPage update(@PathVariable Long id, @RequestBody CustomPage page, HttpServletRequest request) {
        CustomPage saved = pageService.update(id, page);
        request.setAttribute("audit.detail", "更新页面 " + saved.getTitle());
        return saved;
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('page.manage')")
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        CustomPage existing = pageService.adminList().stream()
                .filter(item -> item.getId().equals(id)).findFirst().orElse(null);
        pageService.deletePage(id);
        request.setAttribute("audit.detail", "删除页面 " + (existing != null ? existing.getTitle() : id));
    }
}
