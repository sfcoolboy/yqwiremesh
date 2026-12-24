package com.yqmetals.controller;

import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.entity.WatermarkModule;
import com.yqmetals.service.WatermarkRegenerationService;
import com.yqmetals.service.WatermarkService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/watermark")
public class WatermarkController {

    /** 审计日志拦截器读取该属性作为详情，便于记录到具体模块和参数变化。 */
    public static final String AUDIT_DETAIL_ATTR = "audit.detail";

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
    public ResponseEntity<?> saveGlobal(@RequestBody WatermarkConfig config, HttpServletRequest request) {
        WatermarkConfig before = watermarkService.getGlobalConfig();
        watermarkService.saveGlobalConfig(config);
        request.setAttribute(AUDIT_DETAIL_ATTR, "更新全局默认参数：" + describeDiff(before, config));
        regenerationService.triggerAsync();
        return ResponseEntity.ok(Map.of("message", "已保存全局水印设置，正在更新已有图片"));
    }

    @PutMapping("/config/{moduleCode}")
    @PreAuthorize("hasAuthority('watermark.manage')")
    public ResponseEntity<?> saveModule(@PathVariable("moduleCode") String moduleCode,
                                        @RequestBody WatermarkConfig config,
                                        HttpServletRequest request) {
        WatermarkConfig before = watermarkService.getModuleConfig(moduleCode);
        watermarkService.saveModuleConfig(moduleCode, config);
        request.setAttribute(AUDIT_DETAIL_ATTR,
                "更新「" + moduleName(moduleCode) + "」水印参数：" + describeDiff(before, config));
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
                                              @RequestBody Map<String, Object> body,
                                              HttpServletRequest request) {
        boolean enabled = body != null && Boolean.parseBoolean(String.valueOf(body.get("enabled")));
        watermarkService.setModuleEnabled(moduleCode, enabled);
        request.setAttribute(AUDIT_DETAIL_ATTR,
                (enabled ? "开启「" : "关闭「") + moduleName(moduleCode) + "」水印");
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

    private String moduleName(String moduleCode) {
        try {
            return watermarkService.listModules().stream()
                    .filter(m -> moduleCode.equals(m.getModuleCode()))
                    .map(WatermarkModule::getModuleName)
                    .findFirst()
                    .orElse(moduleCode);
        } catch (Exception e) {
            return moduleCode;
        }
    }

    /** 把参数差异描述成审计日志可读的文本，例如「透明度 25%→5%，字号 5%→4%」。 */
    private String describeDiff(WatermarkConfig before, WatermarkConfig after) {
        if (after == null) {
            return "无参数";
        }
        if (before == null) {
            return "新建参数（" + snapshot(after) + "）";
        }
        List<String> changes = new ArrayList<>();
        if (!sameText(before.getText(), after.getText())) {
            changes.add("文字 " + safe(before.getText()) + "→" + safe(after.getText()));
        }
        if (!sameText(before.getColor(), after.getColor())) {
            changes.add("颜色 " + safe(before.getColor()) + "→" + safe(after.getColor()));
        }
        if (diffNum(before.getOpacity(), after.getOpacity())) {
            changes.add("透明度 " + pct(before.getOpacity()) + "→" + pct(after.getOpacity()));
        }
        if (diffNum(before.getFontScale(), after.getFontScale())) {
            changes.add("字号 " + pct(before.getFontScale()) + "→" + pct(after.getFontScale()));
        }
        if (!sameText(before.getMode(), after.getMode())) {
            changes.add("模式 " + modeText(before.getMode()) + "→" + modeText(after.getMode()));
        }
        if (diffNum(before.getAngle(), after.getAngle())) {
            changes.add("角度 " + before.getAngle() + "°→" + after.getAngle() + "°");
        }
        if (diffNum(before.getSpacing(), after.getSpacing())) {
            changes.add("间距 " + before.getSpacing() + "→" + after.getSpacing() + " 倍字号");
        }
        return changes.isEmpty() ? "参数无变化" : String.join("，", changes);
    }

    private String snapshot(WatermarkConfig c) {
        return "文字=" + safe(c.getText())
                + "，颜色=" + safe(c.getColor())
                + "，透明度=" + pct(c.getOpacity())
                + "，字号=" + pct(c.getFontScale())
                + "，模式=" + modeText(c.getMode())
                + "，角度=" + c.getAngle() + "°"
                + "，间距=" + c.getSpacing() + " 倍字号";
    }

    private boolean sameText(String a, String b) {
        return a == null ? b == null : a.equals(b);
    }

    private boolean diffNum(Object a, Object b) {
        if (a == null && b == null) {
            return false;
        }
        if (a == null || b == null) {
            return true;
        }
        if (a instanceof BigDecimal ba && b instanceof BigDecimal bb) {
            return ba.compareTo(bb) != 0;
        }
        return !a.equals(b);
    }

    private String pct(Object value) {
        if (value == null) {
            return "-";
        }
        double v = value instanceof BigDecimal bd ? bd.doubleValue() : Double.parseDouble(String.valueOf(value));
        return Math.round(v * 100) + "%";
    }

    private String modeText(String mode) {
        if ("center".equalsIgnoreCase(mode)) {
            return "单条居中";
        }
        if ("top-left".equalsIgnoreCase(mode)) {
            return "左上角";
        }
        if ("tile".equalsIgnoreCase(mode)) {
            return "平铺";
        }
        return safe(mode);
    }

    private String safe(String value) {
        return value == null || value.isBlank() ? "(空)" : value;
    }
}
