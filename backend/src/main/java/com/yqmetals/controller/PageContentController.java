package com.yqmetals.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.RebuildService;
import com.yqmetals.service.SettingService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * 需求41：首页内容管理。按前台区块聚合文案键，保存时只允许写该区块的白名单键。
 */
@RestController
@RequestMapping("/api/admin/page-content")
public class PageContentController {

    private static final Map<String, Set<String>> HOME_BLOCKS = buildHomeBlocks();
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int MAX_PROTECTING_ITEMS = 8;
    private static final Set<String> CONTACT_KEYS = keys(
            "contact.hero.title", "contact.hero.desc", "contact.banner.image",
            "contact.banner.primaryLabel", "contact.banner.primaryHref", "contact.banner.mailLabel",
            "contact.direct.subtitle", "contact.direct.title", "contact.intro", "contact.factory.title",
            "contact.form.subtitle", "contact.form.title", "contact.form.desc",
            "contact.protecting.title", "contact.protecting.items",
            "seo.contact.title", "seo.contact.description",
            "contact.address", "contact.phone", "contact.email",
            "contact.map.image", "contact.map.alt", "contact.map.link");

    private static final Map<String, String> BLOCK_LABELS = Map.ofEntries(
            Map.entry("hero", "首屏"),
            Map.entry("stats", "数据统计"),
            Map.entry("featured", "产品推荐"),
            Map.entry("applications", "行业应用"),
            Map.entry("about", "About 区"),
            Map.entry("news", "新闻与展会"),
            Map.entry("factory", "工厂展示"),
            Map.entry("partners", "合作伙伴"),
            Map.entry("subscribe", "订阅与社交")
    );

    private final SettingService settingService;
    private final AuditLogService auditLogService;
    private final RebuildService rebuildService;

    public PageContentController(SettingService settingService,
                                 AuditLogService auditLogService,
                                 RebuildService rebuildService) {
        this.settingService = settingService;
        this.auditLogService = auditLogService;
        this.rebuildService = rebuildService;
    }

    @GetMapping("/home/{block}")
    public Map<String, String> getHomeBlock(@PathVariable("block") String block) {
        Set<String> allowed = allowedKeys(block);
        Map<String, String> all = settingService.getAll();
        Map<String, String> result = new LinkedHashMap<>();
        for (String key : allowed) {
            String value = all.get(key);
            if (value != null) {
                result.put(key, value);
            }
        }
        return result;
    }

    @PutMapping("/home/{block}")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveHomeBlock(@PathVariable("block") String block,
                                             @RequestBody Map<String, String> body,
                                             HttpServletRequest request) {
        Set<String> allowed = allowedKeys(block);
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!allowed.contains(key)) {
                unknown.add(key);
            }
        }
        if (!unknown.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "不允许修改的字段：" + String.join("、", unknown));
        }

        Map<String, String> before = settingService.getAll();
        List<String> changed = new ArrayList<>();
        body.forEach((key, value) -> {
            String normalized = value == null ? "" : value.trim();
            validateStyleValue(key, normalized);
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });

        String label = BLOCK_LABELS.getOrDefault(block, block);
        String action = changed.isEmpty() ? "更新首页内容：" + label + "（无变化）" : "更新首页内容：" + label;
        String detail = changed.isEmpty()
                ? "区块「" + label + "」保存，内容无变化"
                : "区块「" + label + "」修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(getUsername(), action, "page-content:home:" + block, detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) {
            rebuildService.enqueue("SETTING", "更新首页内容：" + label, getUsername());
        }
        return getHomeBlock(block);
    }

    @GetMapping("/contact")
    public Map<String, String> getContact() {
        return readKeys(CONTACT_KEYS);
    }

    @PutMapping("/contact")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveContact(@RequestBody Map<String, String> body,
                                           HttpServletRequest request) {
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!CONTACT_KEYS.contains(key)) {
                unknown.add(key);
            }
        }
        if (!unknown.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "不允许修改的字段：" + String.join("、", unknown));
        }

        Map<String, String> before = settingService.getAll();
        List<String> changed = new ArrayList<>();
        body.forEach((key, value) -> {
            String normalized = value == null ? "" : value.trim();
            validateContactValue(key, normalized);
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });

        String action = changed.isEmpty() ? "更新Contact页配置（无变化）" : "更新Contact页配置";
        String detail = changed.isEmpty()
                ? "Contact页配置保存，内容无变化"
                : "Contact页配置修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(getUsername(), action, "page-content:contact", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) {
            rebuildService.enqueue("SETTING", "更新Contact页配置", getUsername());
        }
        return getContact();
    }

    private Map<String, String> readKeys(Set<String> allowed) {
        Map<String, String> all = settingService.getAll();
        Map<String, String> result = new LinkedHashMap<>();
        for (String key : allowed) {
            String value = all.get(key);
            if (value != null) {
                result.put(key, value);
            }
        }
        return result;
    }

    private void validateContactValue(String key, String value) {
        if (!"contact.protecting.items".equals(key) || value.isBlank()) {
            return;
        }
        JsonNode root;
        try {
            root = JSON.readTree(value);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目格式无效");
        }
        if (root == null || !root.isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目必须是数组");
        }
        if (root.size() > MAX_PROTECTING_ITEMS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目最多 8 条");
        }
        for (JsonNode item : root) {
            if (item == null || !item.isObject()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目格式无效");
            }
            if (item.path("title").asText("").trim().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目需填写标题");
            }
            if (item.path("title").asText("").length() > 120
                    || item.path("desc").asText("").length() > 800
                    || item.path("icon").asText("").length() > 500) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "保障区条目内容过长");
            }
        }
    }

    private Set<String> allowedKeys(String block) {
        Set<String> allowed = HOME_BLOCKS.get(block);
        if (allowed == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "未知区块：" + block);
        }
        return allowed;
    }

    private void validateStyleValue(String key, String value) {
        if (value == null || value.isBlank()) {
            return;
        }
        if (key.endsWith("Size")) {
            try {
                int size = Integer.parseInt(value);
                if (size < 10 || size > 72) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字号需在 10–72px：" + key);
                }
            } catch (NumberFormatException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字号必须是整数：" + key);
            }
        } else if (key.endsWith("Color")) {
            if (!value.matches("^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "颜色需为十六进制值：" + key);
            }
        } else if (key.endsWith("Weight")) {
            if (!Set.of("400", "500", "700").contains(value)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "粗细仅支持 400/500/700：" + key);
            }
        }
    }

    private String preview(List<String> keys) {
        String joined = String.join(", ", keys.subList(0, Math.min(3, keys.size())));
        return keys.size() > 3 ? joined + " 等" : joined;
    }

    private String getUsername() {
        try {
            org.springframework.security.core.Authentication auth =
                    org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
                return auth.getName();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private static Map<String, Set<String>> buildHomeBlocks() {
        Map<String, Set<String>> blocks = new LinkedHashMap<>();
        blocks.put("hero", keys(
                "home.hero.kicker", "hero.title", "hero.subtitle",
                "home.hero.primaryCta", "home.hero.secondaryCta", "home.hero.autoplaySeconds",
                "home.hero.kickerSize", "home.hero.kickerColor", "home.hero.kickerWeight",
                "home.hero.titleSize", "home.hero.titleColor", "home.hero.titleWeight",
                "home.hero.subtitleSize", "home.hero.subtitleColor", "home.hero.subtitleWeight"));
        blocks.put("stats", keys(
                "home.stats.years", "home.stats.years_label",
                "home.stats.area", "home.stats.area_label",
                "home.stats.countries", "home.stats.countries_label",
                "home.stats.cert", "home.stats.cert_label"));
        blocks.put("featured", keys(
                "home.featured.title", "home.featured.button",
                "home.featured.titleSize", "home.featured.titleColor", "home.featured.titleWeight",
                "home.featured.subtitleSize", "home.featured.subtitleColor", "home.featured.subtitleWeight",
                "home.featured.buttonSize", "home.featured.buttonColor", "home.featured.buttonWeight"));
        blocks.put("applications", keys(
                "home.applications.title", "home.applications.subtitle",
                "home.applications.1.title", "home.applications.1.desc",
                "home.applications.2.title", "home.applications.2.desc",
                "home.applications.3.title", "home.applications.3.desc",
                "home.applications.4.title", "home.applications.4.desc",
                "home.applications.5.title", "home.applications.5.desc",
                "home.applications.overlayColor", "home.applications.overlayOpacity", "home.applications.overlayHeight",
                "home.applications.overlayStartColor", "home.applications.overlayStartOpacity",
                "home.applications.overlayEndColor", "home.applications.overlayEndOpacity",
                "home.applications.cardTitleSize", "home.applications.cardTitleColor", "home.applications.cardTitleWeight"));
        blocks.put("about", keys(
                "home.about.kicker", "home.about.title", "home.about.p1", "home.about.p2",
                "home.about.tags", "home.about.link", "home.about.cta",
                "home.about.kickerSize", "home.about.kickerColor", "home.about.kickerWeight",
                "home.about.titleSize", "home.about.titleColor", "home.about.titleWeight",
                "home.about.bodySize", "home.about.bodyColor", "home.about.bodyWeight",
                "home.about.tagsSize", "home.about.tagsColor", "home.about.tagsWeight",
                "home.about.buttonSize", "home.about.buttonColor", "home.about.buttonWeight"));
        blocks.put("news", keys(
                "home.exhibitions.title", "home.exhibitions.empty",
                "home.news.title", "home.news.subtitle", "home.news.empty"));
        blocks.put("factory", keys(
                "home.factory.title", "home.factory.cta",
                "home.factory.captionSize", "home.factory.captionColor", "home.factory.captionWeight"));
        blocks.put("partners", keys("home.partners.title"));
        blocks.put("subscribe", keys(
                "home.subscribe.title", "home.subscribe.subtitle",
                "home.subscribe.ctaText", "home.subscribe.ctaUrl",
                "home.social.facebook.enabled", "home.social.facebook.url",
                "home.social.tiktok.enabled", "home.social.tiktok.url",
                "home.social.youtube.enabled", "home.social.youtube.url",
                "home.social.x.enabled", "home.social.x.url",
                "home.social.instagram.enabled", "home.social.instagram.url",
                "home.social.linkedin.enabled", "home.social.linkedin.url"));
        return Map.copyOf(blocks);
    }

    private static Set<String> keys(String... values) {
        return java.util.Collections.unmodifiableSet(new LinkedHashSet<>(List.of(values)));
    }
}
