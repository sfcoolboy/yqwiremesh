package com.yqmetals.controller;

import com.yqmetals.entity.CustomPage;
import com.yqmetals.service.CustomPageService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicPageController {

    private final CustomPageService pageService;

    public PublicPageController(CustomPageService pageService) {
        this.pageService = pageService;
    }

    @GetMapping("/pages")
    public List<CustomPage> pages() {
        return pageService.publicList();
    }

    @GetMapping("/pages/{slug}")
    public CustomPage page(@PathVariable String slug) {
        return pageService.publicBySlug(slug);
    }
}
