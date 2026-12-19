package com.yqmetals.controller;

import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.entity.WatermarkModule;
import com.yqmetals.service.WatermarkRegenerationService;
import com.yqmetals.service.WatermarkService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/watermark")
public class WatermarkController {

    private final WatermarkService watermarkService;
    private final WatermarkRegenerationService regenerationService;

    public WatermarkController(WatermarkService watermarkService,
                               WatermarkRegenerationService regenerationService) {
        this.watermarkService = watermarkService;
        this.regenerationService = regenerationService;
    }

    @GetMapping("/config")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public Map<String, Object> getConfig() {
        WatermarkConfig global = watermarkService.getGlobalConfig();
        List<WatermarkModule> modules = watermarkService.listModules();
        List<Map<String, Object>> moduleList = new ArrayList<>();
        for (WatermarkModule m : modules) {
            Map<String, Object> item = new HashMap<>();
            item.put("moduleCode", m.getModuleCode());
            item.put("moduleName", m.getModuleName());
            item.put("watermarkEnabled", m.getWatermarkEnabled());
            item.put("config", watermarkService.getModuleConfig(m.getModuleCode()));
            moduleList.add(item);
        }
        Map<String, Object> result = new HashMap<>();
        result.put("global", global);
        result.put("modules", moduleList);
        return result;
    }

    @PutMapping("/config/global")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> saveGlobal(@RequestBody WatermarkConfig config) {
        watermarkService.saveGlobalConfig(config);
        regenerationService.triggerAsync();
        return ResponseEntity.ok(Map.of("message", "已保存全局水印设置，正在更新已有图片"));
    }

    @PutMapping("/config/{moduleCode}")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> saveModule(@PathVariable("moduleCode") String moduleCode,
                                        @RequestBody WatermarkConfig config) {
        watermarkService.saveModuleConfig(moduleCode, config);
        regenerationService.triggerAsync();
        return ResponseEntity.ok(Map.of("message", "已保存模块水印设置，正在更新已有图片", "moduleCode", moduleCode));
    }

    @PostMapping("/regenerate")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> regenerate() {
        regenerationService.triggerAsync();
        return ResponseEntity.accepted().body(Map.of("message", "已开始重新生成已有图片"));
    }

    /** 开关即生效：切换模块水印开关并立即按新状态重生成图片；参数仍由保存接口控制。 */
    @PutMapping("/config/{moduleCode}/enabled")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> setModuleEnabled(@PathVariable("moduleCode") String moduleCode,
                                              @RequestBody Map<String, Object> body) {
        boolean enabled = body != null && Boolean.parseBoolean(String.valueOf(body.get("enabled")));
        watermarkService.setModuleEnabled(moduleCode, enabled);
        regenerationService.triggerAsync();
        return ResponseEntity.ok(Map.of(
                "message", enabled ? "已开启该模块水印，正在更新已有图片" : "已关闭该模块水印，正在恢复原图",
                "moduleCode", moduleCode,
                "enabled", enabled));
    }

    @GetMapping("/regenerate/status")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public Map<String, Object> regenerateStatus() {
        return regenerationService.status();
    }
}
