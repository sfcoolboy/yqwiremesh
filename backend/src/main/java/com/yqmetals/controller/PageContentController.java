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
            "contact.banner.visible", "contact.direct.visible", "contact.form.visible", "contact.protecting.visible",
            "seo.contact.title", "seo.contact.description",
            "contact.address", "contact.phone", "contact.email",
            "contact.map.image", "contact.map.alt", "contact.map.link",
            "global.inquiry.country.ph", "global.inquiry.country.options");
    private static final Set<String> ABOUT_KEYS = keys(
            "about.page.hero.image", "about.page.hero.title", "about.page.breadcrumb.label",
            "about.page.hero.visible", "about.page.counter.visible", "about.page.vision.visible",
            "about.page.brand.visible", "about.page.strength.visible", "about.page.capabilities.visible",
            "about.page.certifications.visible",
            "about.page.counter.image", "about.page.counter.title", "about.page.counter.subtitle", "about.page.counter.items",
            "about.page.vision.image", "about.page.vision.title", "about.page.vision.items", "about.page.vision.images",
            "about.page.brand.image", "about.page.brand.title", "about.page.brand.desc",
            "about.page.strength.image", "about.page.strength.title", "about.page.strength.desc", "about.page.strength.items",
            "about.page.capabilities.image", "about.page.capabilities.title", "about.page.capabilities.desc", "about.page.capabilities.items",
            "about.page.certifications.image", "about.page.certifications.title", "about.page.certifications.items", "about.page.certifications.logos",
            "seo.about.title", "seo.about.description");
    private static final Set<String> NEWS_PAGE_KEYS = keys(
            "news.page.hero.image", "news.page.detail.image", "news.page.hero.title", "news.page.hero.desc",
            "news.page.search.placeholder", "news.page.search.buttonLabel",
            "news.page.recent.title", "news.page.popular.title",
            "news.page.filter.allLabel", "news.page.filter.submitLabel",
            "news.page.empty", "news.page.popular.empty",
            "news.page.hero.visible", "news.page.filter.visible", "news.page.recent.visible",
            "news.page.popular.visible", "news.page.detail.hero.visible", "news.page.detail.popular.visible",
            "seo.news.title", "seo.news.description");
    private static final int MAX_ABOUT_COUNTER_ITEMS = 4;
    private static final int MAX_ABOUT_VISION_ITEMS = 2;
    private static final int MAX_ABOUT_VISION_IMAGES = 4;
    private static final int MAX_ABOUT_STRENGTH_ITEMS = 4;
    private static final int MAX_ABOUT_CAPABILITIES_ITEMS = 12;
    private static final int MAX_ABOUT_CERT_ITEMS = 8;
    private static final int MAX_ABOUT_LOGOS = 8;

    private static final Map<String, String> BLOCK_LABELS = Map.ofEntries(
            Map.entry("header", "Header 与询单占位"),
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
            if ("global.inquiry.country.options".equals(key)) {
                normalized = normalizeCountryOptions(normalized);
            }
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

    @GetMapping("/news")
    public Map<String, String> getNewsPage() {
        return readKeys(NEWS_PAGE_KEYS);
    }

    @PutMapping("/news")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveNewsPage(@RequestBody Map<String, String> body,
                                            HttpServletRequest request) {
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!NEWS_PAGE_KEYS.contains(key)) {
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
            if (key.endsWith(".visible")) {
                validateVisibilityValue(key, normalized);
            } else if (key.endsWith(".image")) {
                if (normalized.length() > 500) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片地址过长");
                }
            } else if (normalized.length() > 2000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字段内容过长：" + key);
            }
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });
        String action = changed.isEmpty() ? "更新News页配置（无变化）" : "更新News页配置";
        String detail = changed.isEmpty()
                ? "News页配置保存，内容无变化"
                : "News页配置修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(getUsername(), action, "page-content:news", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) {
            rebuildService.enqueue("SETTING", "更新News页配置", getUsername());
        }
        return getNewsPage();
    }

    @GetMapping("/about")
    public Map<String, String> getAbout() {
        return readKeys(ABOUT_KEYS);
    }

    @PutMapping("/about")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveAbout(@RequestBody Map<String, String> body,
                                         HttpServletRequest request) {
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!ABOUT_KEYS.contains(key)) {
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
            validateAboutValue(key, normalized);
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });

        String action = changed.isEmpty() ? "更新About页配置（无变化）" : "更新About页配置";
        String detail = changed.isEmpty()
                ? "About页配置保存，内容无变化"
                : "About页配置修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(getUsername(), action, "page-content:about", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) {
            rebuildService.enqueue("SETTING", "更新About页配置", getUsername());
        }
        return getAbout();
    }

    private void validateAboutValue(String key, String value) {
        if (key.endsWith(".visible")) {
            validateVisibilityValue(key, value);
            return;
        }
        if (key.endsWith(".image") || key.endsWith(".btnHref")) {
            if (value.length() > 500) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片或链接地址过长");
            }
            return;
        }
        if (value.length() > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字段内容过长：" + key);
        }
        if (value.isEmpty()) {
            return;
        }
        switch (key) {
            case "about.page.counter.items":
                validateAboutObjectArray(value, "数据概览条目", MAX_ABOUT_COUNTER_ITEMS, "counter");
                break;
            case "about.page.vision.items":
                validateAboutObjectArray(value, "Vision 卡片", MAX_ABOUT_VISION_ITEMS, "vision");
                break;
            case "about.page.vision.images":
                validateAboutObjectArray(value, "Vision 圆角图片", MAX_ABOUT_VISION_IMAGES, "logo");
                break;
            case "about.page.strength.items":
                validateAboutObjectArray(value, "Strength 卡片", MAX_ABOUT_STRENGTH_ITEMS, "strength");
                break;
            case "about.page.capabilities.items":
                validateAboutStringArray(value, "Capabilities 条目", MAX_ABOUT_CAPABILITIES_ITEMS, 160);
                break;
            case "about.page.certifications.items":
                validateAboutStringArray(value, "认证成就条目", MAX_ABOUT_CERT_ITEMS, 200);
                break;
            case "about.page.certifications.logos":
                validateAboutObjectArray(value, "认证 Logo", MAX_ABOUT_LOGOS, "logo");
                break;
            default:
                break;
        }
    }

    private void validateAboutObjectArray(String value, String label, int max, String kind) {
        JsonNode root;
        try {
            root = JSON.readTree(value);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "格式无效");
        }
        if (root == null || !root.isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "必须是数组");
        }
        if (root.size() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "最多 " + max + " 条");
        }
        for (JsonNode item : root) {
            if (item == null || !item.isObject()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "格式无效");
            }
            if ("logo".equals(kind)) {
                String image = item.path("image").asText("").trim();
                if (image.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "认证 Logo 需上传图片");
                }
                if (image.length() > 500) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "认证 Logo 地址过长");
                }
                continue;
            }
            if ("counter".equals(kind)) {
                String itemValue = item.path("value").asText("").trim();
                String suffix = item.path("suffix").asText("").trim();
                String text = item.path("label").asText("").trim();
                if (itemValue.isEmpty() || text.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "数据概览条目需填写数值和标签");
                }
                if (itemValue.length() > 24 || suffix.length() > 12 || text.length() > 80) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "数据概览条目内容过长");
                }
                continue;
            }
            String title = item.path("title").asText("").trim();
            if ("vision".equals(kind)) {
                String desc = item.path("desc").asText("").trim();
                if (title.isEmpty() || desc.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vision 卡片需填写标题和正文");
                }
                if (title.length() > 80 || desc.length() > 600) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vision 卡片内容过长");
                }
                continue;
            }
            if (title.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "需填写标题");
            }
            if (title.length() > 80) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "标题过长");
            }
            String image = item.path("image").asText("").trim();
            if (image.length() > 500) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "图片地址过长");
            }
        }
    }

    private void validateAboutStringArray(String value, String label, int max, int itemMax) {
        JsonNode root;
        try {
            root = JSON.readTree(value);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "格式无效");
        }
        if (root == null || !root.isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "必须是数组");
        }
        if (root.size() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "最多 " + max + " 条");
        }
        for (JsonNode item : root) {
            if (item == null || !item.isTextual() || item.asText("").trim().isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "不能包含空条目");
            }
            if (item.asText("").trim().length() > itemMax) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "单条内容过长");
            }
        }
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

    private static final int MAX_COUNTRY_OPTIONS = 200;
    private static final int MAX_COUNTRY_LENGTH = 60;
    private static final int MAX_COUNTRY_TOTAL = 8000;

    private static String normalizeCountryOptions(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        List<String> lines = new ArrayList<>();
        for (String raw : value.split("\\r?\\n")) {
            String line = raw.trim();
            if (!line.isEmpty()) {
                lines.add(line);
            }
        }
        return String.join("\n", lines);
    }

    private void validateCountryOptions(String value) {
        if (value == null || value.isBlank()) {
            return;
        }
        String[] lines = value.split("\\n");
        if (lines.length > MAX_COUNTRY_OPTIONS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "国家/地区选项最多 " + MAX_COUNTRY_OPTIONS + " 项");
        }
        Set<String> seen = new LinkedHashSet<>();
        for (String line : lines) {
            if (line.length() > MAX_COUNTRY_LENGTH) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "单个国家/地区名称不能超过 " + MAX_COUNTRY_LENGTH + " 个字符");
            }
            if (!seen.add(line.toLowerCase())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "国家/地区选项不能重复：" + line);
            }
        }
        if (value.length() > MAX_COUNTRY_TOTAL) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "国家/地区选项总长度不能超过 " + MAX_COUNTRY_TOTAL + " 个字符");
        }
    }

    private void validateContactValue(String key, String value) {
        if (key.endsWith(".visible")) {
            validateVisibilityValue(key, value);
            return;
        }
        if ("global.inquiry.country.ph".equals(key)) {
            if (value.length() > 100) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "国家/地区占位提示不能超过 100 个字符");
            }
            return;
        }
        if ("global.inquiry.country.options".equals(key)) {
            validateCountryOptions(value);
            return;
        }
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

    private void validateVisibilityValue(String key, String value) {
        if (!"true".equals(value) && !"false".equals(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "显示开关仅支持 true 或 false：" + key);
        }
    }

    private void validateStyleValue(String key, String value) {
        if (key.endsWith(".visible")) {
            validateVisibilityValue(key, value == null ? "" : value.trim());
            return;
        }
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
        } else if (key.endsWith("Italic")) {
            if (!Set.of("normal", "italic").contains(value)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "斜体仅支持 normal 或 italic：" + key);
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
        blocks.put("header", keys(
                "global.header.brandText", "global.header.cta", "global.header.ctaUrl",
                "global.inquiry.contact.ph",
                "global.header.brandTextSize", "global.header.brandTextColor",
                "global.header.brandTextWeight", "global.header.brandTextItalic"));
        blocks.put("hero", keys(
                "home.block.hero.visible",
                "home.hero.kicker", "hero.title", "hero.subtitle",
                "home.hero.primaryCta", "home.hero.secondaryCta", "home.hero.autoplaySeconds",
                "home.hero.kickerSize", "home.hero.kickerColor", "home.hero.kickerWeight",
                "home.hero.titleSize", "home.hero.titleColor", "home.hero.titleWeight",
                "home.hero.subtitleSize", "home.hero.subtitleColor", "home.hero.subtitleWeight"));
        blocks.put("stats", keys(
                "home.block.stats.visible",
                "home.stats.years", "home.stats.years_label",
                "home.stats.area", "home.stats.area_label",
                "home.stats.countries", "home.stats.countries_label",
                "home.stats.cert", "home.stats.cert_label"));
        blocks.put("featured", keys(
                "home.block.featured.visible",
                "home.featured.title", "home.featured.button",
                "home.featured.titleSize", "home.featured.titleColor", "home.featured.titleWeight",
                "home.featured.subtitleSize", "home.featured.subtitleColor", "home.featured.subtitleWeight",
                "home.featured.buttonSize", "home.featured.buttonColor", "home.featured.buttonWeight"));
        blocks.put("applications", keys(
                "home.block.applications.visible",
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
                "home.block.about.visible",
                "home.about.kicker", "home.about.title", "home.about.p1", "home.about.p2",
                "home.about.tags", "home.about.link", "home.about.cta",
                "home.about.kickerSize", "home.about.kickerColor", "home.about.kickerWeight",
                "home.about.titleSize", "home.about.titleColor", "home.about.titleWeight",
                "home.about.bodySize", "home.about.bodyColor", "home.about.bodyWeight",
                "home.about.tagsSize", "home.about.tagsColor", "home.about.tagsWeight",
                "home.about.buttonSize", "home.about.buttonColor", "home.about.buttonWeight"));
        blocks.put("news", keys(
                "home.block.news.visible",
                "home.exhibitions.title", "home.exhibitions.empty",
                "home.news.title", "home.news.subtitle", "home.news.empty"));
        blocks.put("factory", keys(
                "home.block.factory.visible",
                "home.factory.title", "home.factory.cta",
                "home.factory.captionSize", "home.factory.captionColor", "home.factory.captionWeight"));
        blocks.put("partners", keys("home.block.partners.visible", "home.partners.title"));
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
