package com.yqmetals.controller;

import com.yqmetals.service.RebuildService;
import com.yqmetals.service.SettingService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin/settings")
@PreAuthorize("hasAuthority('settings.view')")
public class SettingController {

    /** 管理端全量读取时脱敏，避免把 SMTP 密码暴露在接口响应里。 */
    private static final Set<String> SENSITIVE_KEYS = Set.of("mail.smtp.password", "mail.password");

    private final SettingService settingService;
    private final RebuildService rebuildService;

    public SettingController(SettingService settingService, RebuildService rebuildService) {
        this.settingService = settingService;
        this.rebuildService = rebuildService;
    }

    @GetMapping
    public Map<String, String> getAll() {
        return filterSensitive(settingService.getAll());
    }

    @PutMapping
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveAll(@RequestBody Map<String, String> settings) {
        Map<String, String> before = settingService.getAll();
        List<String> changed = new ArrayList<>();
        settings.forEach((key, value) -> {
            // 邮件配置由 EmailSettingController 单独管理，避免与前台内容权限混用。
            if (key.startsWith("mail.")) {
                return;
            }
            // 系统设置（后台品牌/菜单配置）由 SystemSettingController 单独管理。
            if (key.startsWith("admin.")) {
                return;
            }
            // 密码字段留空时跳过，防止页面刷新后把已存的密码冲掉。
            if (SENSITIVE_KEYS.contains(key) && (value == null || value.isBlank())) {
                return;
            }
            String normalized = value == null ? "" : value.trim();
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });
        if (!changed.isEmpty()) {
            String preview = changed.stream().limit(3).collect(Collectors.joining(", "));
            rebuildService.enqueue("SETTING", "保存前台文案：" + preview
                    + (changed.size() > 3 ? " 等 " + changed.size() + " 项" : ""), null);
        }
        return filterSensitive(settingService.getAll());
    }

    private Map<String, String> filterSensitive(Map<String, String> settings) {
        return settings.entrySet().stream()
                .filter(e -> !SENSITIVE_KEYS.contains(e.getKey()) && !e.getKey().startsWith("mail.")
                        && !e.getKey().startsWith("admin."))
                .collect(LinkedHashMap::new,
                        (map, e) -> map.put(e.getKey(), e.getValue()),
                        Map::putAll);
    }
}