package com.yqmetals.controller;

import com.yqmetals.service.SettingService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * 邮件通知配置单独接口，与“前台内容管理”权限隔离。
 */
@RestController
@RequestMapping("/api/admin/email-settings")
@PreAuthorize("hasAuthority('email.view')")
public class EmailSettingController {

    private static final Set<String> SENSITIVE_KEYS = Set.of("mail.smtp.password", "mail.password");

    private final SettingService settingService;

    public EmailSettingController(SettingService settingService) {
        this.settingService = settingService;
    }

    @GetMapping
    public Map<String, String> getAll() {
        return filterMail(settingService.getAll());
    }

    @PutMapping
    @PreAuthorize("hasAuthority('email.edit')")
    public Map<String, String> saveAll(@RequestBody Map<String, String> settings) {
        settings.forEach((key, value) -> {
            if (!key.startsWith("mail.")) {
                return;
            }
            if (SENSITIVE_KEYS.contains(key) && (value == null || value.isBlank())) {
                return;
            }
            settingService.save(key, value == null ? "" : value.trim());
        });
        return filterMail(settingService.getAll());
    }

    private Map<String, String> filterMail(Map<String, String> settings) {
        return settings.entrySet().stream()
                .filter(e -> e.getKey().startsWith("mail.") && !SENSITIVE_KEYS.contains(e.getKey()))
                .collect(LinkedHashMap::new,
                        (map, e) -> map.put(e.getKey(), e.getValue()),
                        Map::putAll);
    }
}
