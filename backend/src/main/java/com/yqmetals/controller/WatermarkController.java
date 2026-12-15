package com.yqmetals.controller;

import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.entity.WatermarkModule;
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

    public WatermarkController(WatermarkService watermarkService) {
        this.watermarkService = watermarkService;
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
        return ResponseEntity.ok(Map.of("message", "已保存全局水印设置"));
    }

    @PutMapping("/config/{moduleCode}")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> saveModule(@PathVariable("moduleCode") String moduleCode,
                                        @RequestBody WatermarkConfig config) {
        watermarkService.saveModuleConfig(moduleCode, config);
        return ResponseEntity.ok(Map.of("message", "已保存模块水印设置", "moduleCode", moduleCode));
    }
}
