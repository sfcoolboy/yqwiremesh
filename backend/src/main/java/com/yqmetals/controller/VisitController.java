package com.yqmetals.controller;

import com.yqmetals.entity.VisitLog;
import com.yqmetals.service.VisitLogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
public class VisitController {

    private final VisitLogService visitLogService;

    public VisitController(VisitLogService visitLogService) {
        this.visitLogService = visitLogService;
    }

    /** 前台页面访问埋点上报，公开接口，无需登录。 */
    @PostMapping("/api/visits/log")
    public ResponseEntity<Map<String, String>> log(@Valid @RequestBody LogRequest req) {
        VisitLog visitLog = new VisitLog();
        visitLog.setPath(trimToNull(req.path()));
        visitLog.setVisitorId(trimToNull(req.visitorId()));
        visitLog.setDeviceType(req.deviceType());
        visitLog.setReferrer(trimToNull(req.referrer()));
        visitLogService.log(visitLog);
        return ResponseEntity.ok(Map.of("message", "ok"));
    }

    /** 管理端流量统计：按天/月，支持年/月筛选，分终端。 */
    @GetMapping("/api/stats/visits")
    @PreAuthorize("hasAuthority('dashboard.traffic')")
    public Map<String, Object> stats(
            @RequestParam(defaultValue = "daily") String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        return visitLogService.getVisitStats(period, year, month);
    }

    /** 按 referrer 聚合来源，用于识别 ChatGPT / Perplexity 等 AI 入口。 */
    @GetMapping("/api/stats/referrers")
    @PreAuthorize("hasAuthority('dashboard.ai')")
    public Map<String, Object> referrers(@RequestParam(defaultValue = "30") int days) {
        return visitLogService.getReferrerStats(days);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record LogRequest(
            @NotBlank String path,
            @NotBlank String visitorId,
            String deviceType,
            String referrer
    ) {}
}

