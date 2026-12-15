package com.yqmetals.controller;

import com.yqmetals.service.GoogleSearchConsoleService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class SeoController {

    private final GoogleSearchConsoleService gscService;

    public SeoController(GoogleSearchConsoleService gscService) {
        this.gscService = gscService;
    }

    /** 管理端 SEO 关键词：来源为 Google Search Console，凭证缺失时优雅降级。 */
    @GetMapping("/api/stats/seo-queries")
    @PreAuthorize("hasAuthority('dashboard.view')")
    public Map<String, Object> queries(@RequestParam(defaultValue = "20") int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        return gscService.getQueries(safeLimit);
    }
}
