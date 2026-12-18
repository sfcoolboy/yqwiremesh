package com.yqmetals.controller;

import com.yqmetals.entity.RebuildTask;
import com.yqmetals.service.RebuildService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/rebuild")
public class RebuildController {

    private final RebuildService rebuildService;

    public RebuildController(RebuildService rebuildService) {
        this.rebuildService = rebuildService;
    }

    @GetMapping("/latest")
    @PreAuthorize("hasAuthority('content.rebuild')")
    public RebuildTask latest() {
        return rebuildService.latest();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('content.rebuild')")
    public RebuildTask trigger(@RequestBody(required = false) Map<String, String> body) {
        String reason = body == null ? null : body.get("reason");
        return rebuildService.triggerManual(reason);
    }
}
