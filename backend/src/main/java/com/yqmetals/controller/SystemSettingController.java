package com.yqmetals.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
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
import java.util.regex.Pattern;

/**
 * 需求53：系统设置（后台品牌 Logo/名称、菜单分组/名称/排序、系统维护信息）。
 * 配置存储在 settings 表的 admin.* 键，不参与前台公开接口与前台重建。
 */
@RestController
public class SystemSettingController {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Pattern GROUP_ID = Pattern.compile("^[a-z0-9_-]{1,32}$");
    private static final int MAX_GROUPS = 12;

    private static final String BRAND_LOGO = "admin.brand.logo";
    private static final String BRAND_NAME = "admin.brand.name";
    private static final String BRAND_SUB = "admin.brand.sub";
    private static final String LOGIN_LOGO = "admin.login.logo";
    private static final String BRAND_FAVICON = "admin.brand.favicon";
    private static final String MENU_CONFIG = "admin.menu.config";

    private static final String DEFAULT_BRAND_NAME = "源钧泉";
    private static final String DEFAULT_BRAND_SUB = "管理后台 v1.0";
    private static final String DEFAULT_FAVICON = "/favicon.svg";

    private static final List<Map<String, String>> DEFAULT_GROUPS = List.of(
            group("overview", "概览", 1),
            group("operations", "运营", 2),
            group("pages", "页面", 3),
            group("resources", "资源", 4),
            group("system", "系统", 5));

    private static final List<Map<String, String>> DEFAULT_ITEMS = List.of(
            item("/admin/dashboard", "数据看板", "overview", 1),
            item("/admin/inquiries", "询单管理", "operations", 1),
            item("/admin/categories", "类目管理", "operations", 2),
            item("/admin/products", "产品管理", "operations", 3),
            item("/admin/news", "新闻管理", "operations", 4),
            item("/admin/content/home", "首页配置", "pages", 1),
            item("/admin/page-config/about", "About页配置", "pages", 2),
            item("/admin/page-config/contact", "Contact页配置", "pages", 3),
            item("/admin/page-config/news", "News页配置", "pages", 4),
            item("/admin/page-config/company", "Company页配置", "pages", 5),
            item("/admin/faq", "FAQ页配置", "pages", 6),
            item("/admin/navigation", "导航管理", "pages", 7),
            item("/admin/image-manager", "图片管理", "resources", 1),
            item("/admin/docs", "资料库", "resources", 2),
            item("/admin/system", "系统设置", "system", 1),
            item("/admin/users", "用户管理", "system", 2),
            item("/admin/roles", "角色权限设置", "system", 3),
            item("/admin/email-settings", "邮件通知", "system", 4),
            item("/admin/audit-logs", "系统日志", "system", 5));

    private static final Set<String> KNOWN_PATHS = new LinkedHashSet<>();
    static {
        for (Map<String, String> entry : DEFAULT_ITEMS) KNOWN_PATHS.add(entry.get("path"));
    }

    private final SettingService settingService;
    private final AuditLogService auditLogService;

    public SystemSettingController(SettingService settingService, AuditLogService auditLogService) {
        this.settingService = settingService;
        this.auditLogService = auditLogService;
    }

    private static Map<String, String> group(String id, String label, int order) {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("id", id);
        map.put("label", label);
        map.put("order", String.valueOf(order));
        return map;
    }

    private static Map<String, String> item(String path, String label, String group, int order) {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("path", path);
        map.put("label", label);
        map.put("group", group);
        map.put("order", String.valueOf(order));
        return map;
    }

    @GetMapping("/api/admin-branding")
    public Map<String, Object> branding() {
        Map<String, String> all = settingService.getAll();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("railLogo", value(all, BRAND_LOGO, ""));
        result.put("brandName", value(all, BRAND_NAME, DEFAULT_BRAND_NAME));
        result.put("brandSub", value(all, BRAND_SUB, DEFAULT_BRAND_SUB));
        result.put("loginLogo", value(all, LOGIN_LOGO, ""));
        result.put("favicon", value(all, BRAND_FAVICON, DEFAULT_FAVICON));
        return result;
    }

    @GetMapping("/api/admin/menu-config")
    @PreAuthorize("isAuthenticated()")
    public Map<String, Object> menuConfig() {
        Map<String, String> all = settingService.getAll();
        return resolveMenuConfig(all.get(MENU_CONFIG));
    }

    @GetMapping("/api/admin/system-settings")
    @PreAuthorize("hasAuthority('system.view')")
    public Map<String, Object> adminSettings() {
        Map<String, String> all = settingService.getAll();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("brand", branding());
        Map<String, Object> menu = resolveMenuConfig(all.get(MENU_CONFIG));
        menu.put("defaults", defaultMenuConfig());
        result.put("menu", menu);
        result.put("knownMenus", DEFAULT_ITEMS);
        Map<String, Object> systemInfo = new LinkedHashMap<>();
        systemInfo.put("adminVersion", "v1.0");
        systemInfo.put("rebuildHint", "前台文案/图片/类目保存后自动重建，通常 2–10 分钟生效；失败可在系统维护中重试。");
        result.put("systemInfo", systemInfo);
        return result;
    }

    @PutMapping("/api/admin/system-settings/brand")
    @PreAuthorize("hasAuthority('system.edit')")
    public Map<String, Object> saveBrand(@RequestBody Map<String, Object> body,
                                         HttpServletRequest request) {
        Set<String> allowed = Set.of(BRAND_LOGO, BRAND_NAME, BRAND_SUB, LOGIN_LOGO, BRAND_FAVICON);
        for (String key : body.keySet()) {
            if (!allowed.contains(key)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "不允许修改的字段：" + key);
            }
        }
        Map<String, String> before = settingService.getAll();
        List<String> changed = new ArrayList<>();
        body.forEach((key, raw) -> {
            String value = raw == null ? "" : String.valueOf(raw).trim();
            switch (key) {
                case BRAND_LOGO, LOGIN_LOGO -> validateOptionalImageUrl(value, 500, "Logo 图片地址");
                case BRAND_FAVICON -> {
                    if (!value.isEmpty()) validateOptionalImageUrl(value, 500, "favicon 地址");
                }
                case BRAND_NAME -> {
                    if (value.isEmpty()) value = DEFAULT_BRAND_NAME;
                    if (value.length() > 20) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "后台名称不能超过 20 个字符");
                }
                case BRAND_SUB -> {
                    if (value.isEmpty()) value = DEFAULT_BRAND_SUB;
                    if (value.length() > 30) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "后台副标题不能超过 30 个字符");
                }
                default -> { }
            }
            if (!Objects.equals(before.get(key), value)) changed.add(key);
            settingService.save(key, value);
        });
        String action = changed.isEmpty() ? "更新系统Logo配置（无变化）" : "更新系统Logo配置";
        try {
            auditLogService.record(username(), action, "system:brand",
                    changed.isEmpty() ? "系统Logo配置保存，内容无变化" : "修改 " + changed.size() + " 项：" + String.join(", ", changed),
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        return branding();
    }

    @PutMapping("/api/admin/system-settings/menu")
    @PreAuthorize("hasAuthority('system.edit')")
    public Map<String, Object> saveMenu(@RequestBody Map<String, Object> body,
                                        HttpServletRequest request) {
        JsonNode root;
        try {
            root = JSON.valueToTree(body);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单配置格式无效");
        }
        Map<String, Object> normalized = normalizeAndValidateMenu(root);
        String serialized;
        try {
            serialized = JSON.writeValueAsString(normalized);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单配置序列化失败");
        }
        if (serialized.length() > 8000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单配置内容过长");
        }
        String before = settingService.getAll().get(MENU_CONFIG);
        settingService.save(MENU_CONFIG, serialized);
        boolean changed = !Objects.equals(before == null ? "" : before, serialized);
        try {
            auditLogService.record(username(), changed ? "更新菜单配置" : "更新菜单配置（无变化）", "system:menu",
                    changed ? "更新后台菜单分组/名称/排序" : "菜单配置保存，内容无变化",
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        return resolveMenuConfig(serialized);
    }

    private Map<String, Object> defaultMenuConfig() {
        List<Map<String, Object>> groups = new ArrayList<>();
        for (Map<String, String> g : DEFAULT_GROUPS) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", g.get("id"));
            item.put("label", g.get("label"));
            item.put("order", Integer.parseInt(g.get("order")));
            groups.add(item);
        }
        Map<String, Object> items = new LinkedHashMap<>();
        for (Map<String, String> entry : DEFAULT_ITEMS) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("label", entry.get("label"));
            item.put("group", entry.get("group"));
            item.put("order", Integer.parseInt(entry.get("order")));
            items.put(entry.get("path"), item);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("groups", groups);
        result.put("items", items);
        return result;
    }

    private Map<String, Object> resolveMenuConfig(String raw) {
        Map<String, Object> defaults = defaultMenuConfig();
        if (raw == null || raw.isBlank()) return defaults;
        try {
            JsonNode root = JSON.readTree(raw);
            Map<String, Object> normalized = normalizeAndValidateMenu(root);
            // 合并默认项：新增/缺失的菜单路径自动补默认（保证后续新菜单可见）
            List<Map<String, Object>> savedGroups = castList(normalized.get("groups"));
            Set<String> groupIds = new LinkedHashSet<>();
            for (Map<String, Object> g : savedGroups) groupIds.add(String.valueOf(g.get("id")));
            Map<String, Object> savedItems = castMap(normalized.get("items"));
            Map<String, Object> mergedItems = new LinkedHashMap<>();
            for (Map<String, String> defEntry : DEFAULT_ITEMS) {
                String path = defEntry.get("path");
                Object savedObj = savedItems.get(path);
                if (savedObj instanceof Map<?, ?> savedMap) {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("label", savedMap.get("label"));
                    item.put("group", savedMap.get("group"));
                    item.put("order", savedMap.get("order"));
                    mergedItems.put(path, item);
                } else {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> defItems = (Map<String, Object>) defaults.get("items");
                    mergedItems.put(path, defItems.get(path));
                }
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("groups", savedGroups);
            result.put("items", mergedItems);
            return result;
        } catch (Exception ex) {
            return defaults;
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> normalizeAndValidateMenu(JsonNode root) {
        if (root == null || !root.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单配置必须是对象");
        }
        JsonNode groupsNode = root.get("groups");
        JsonNode itemsNode = root.get("items");
        if (groupsNode == null || !groupsNode.isArray() || itemsNode == null || !itemsNode.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单配置缺少 groups/items");
        }
        if (groupsNode.size() > MAX_GROUPS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单分组最多 " + MAX_GROUPS + " 个");
        }
        List<Map<String, Object>> groups = new ArrayList<>();
        Set<String> groupIds = new LinkedHashSet<>();
        for (JsonNode g : groupsNode) {
            if (!g.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单分组格式无效");
            String id = g.path("id").asText("").trim();
            String label = g.path("label").asText("").trim();
            if (!GROUP_ID.matcher(id).matches()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单分组标识无效：" + id);
            }
            if (!groupIds.add(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单分组标识重复：" + id);
            }
            if (label.isEmpty() || label.length() > 20) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单分组名称需为 1–20 个字符：" + id);
            }
            int order = parseOrder(g.get("order"), "菜单分组排序");
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", id);
            item.put("label", label);
            item.put("order", order);
            groups.add(item);
        }
        if (groups.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "至少保留 1 个菜单分组");
        }
        for (String required : List.of("system")) {
            if (!groupIds.contains(required)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "系统分组不能删除");
            }
        }
        Map<String, Object> items = new LinkedHashMap<>();
        var fields = itemsNode.fields();
        while (fields.hasNext()) {
            var entry = fields.next();
            String path = entry.getKey();
            if (!KNOWN_PATHS.contains(path)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "未知菜单路径：" + path);
            }
            JsonNode value = entry.getValue();
            if (!value.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单项格式无效：" + path);
            String label = value.path("label").asText("").trim();
            if (label.isEmpty() || label.length() > 20) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单名称需为 1–20 个字符：" + path);
            }
            String group = value.path("group").asText("").trim();
            if (!groupIds.contains(group)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单所属分组不存在：" + path);
            }
            int order = parseOrder(value.get("order"), "菜单排序");
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("label", label);
            item.put("group", group);
            item.put("order", order);
            items.put(path, item);
        }
        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "菜单项不能为空");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("groups", groups);
        result.put("items", items);
        return result;
    }

    private int parseOrder(JsonNode node, String label) {
        int value;
        try {
            if (node == null || node.isNull()) return 0;
            if (node.isNumber()) value = node.asInt();
            else value = Integer.parseInt(node.asText("").trim());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "必须是非负整数");
        }
        if (value < 0 || value > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "必须是非负整数（0–9999）");
        }
        return value;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> castList(Object value) {
        return (List<Map<String, Object>>) value;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> castMap(Object value) {
        return (Map<String, Object>) value;
    }

    private void validateOptionalImageUrl(String value, int maxLength, String label) {
        if (value == null || value.isEmpty()) return;
        if (value.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "过长");
        }
        boolean favicon = label.contains("favicon");
        if (!(value.startsWith("/uploads/") || value.startsWith("/images/") || (favicon && "/favicon.svg".equals(value)))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + "必须是站内上传图片或站内图片");
        }
    }

    private String value(Map<String, String> all, String key, String fallback) {
        String value = all.get(key);
        if (value == null || value.isBlank()) return fallback;
        return value;
    }

    private String username() {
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
}
