package com.yqmetals.controller;

import com.yqmetals.entity.FaqCategory;
import com.yqmetals.entity.FaqItem;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.FaqService;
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

@RestController
@RequestMapping("/api/admin/faq")
@PreAuthorize("hasAuthority('faq.view')")
public class FaqController {

    private static final Set<String> FAQ_PAGE_KEYS = new LinkedHashSet<>(List.of(
            "faq.hero.title", "faq.hero.desc", "faq.empty",
            "faq.breadcrumb.about", "faq.seo.title", "faq.seo.description"));

    private final FaqService faqService;
    private final SettingService settingService;
    private final AuditLogService auditLogService;
    private final RebuildService rebuildService;

    public FaqController(FaqService faqService,
                         SettingService settingService,
                         AuditLogService auditLogService,
                         RebuildService rebuildService) {
        this.faqService = faqService;
        this.settingService = settingService;
        this.auditLogService = auditLogService;
        this.rebuildService = rebuildService;
    }

    @GetMapping("/page-content")
    public Map<String, String> getPageContent() {
        Map<String, String> all = settingService.getAll();
        Map<String, String> result = new LinkedHashMap<>();
        for (String key : FAQ_PAGE_KEYS) {
            String value = all.get(key);
            if (value != null) {
                result.put(key, value);
            }
        }
        return result;
    }

    @PutMapping("/page-content")
    @PreAuthorize("hasAuthority('faq.page.edit')")
    public Map<String, String> savePageContent(@RequestBody Map<String, String> body,
                                               HttpServletRequest request) {
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!FAQ_PAGE_KEYS.contains(key)) {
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
            if (("faq.hero.title".equals(key) || "faq.seo.title".equals(key)
                    || "faq.breadcrumb.about".equals(key)) && normalized.length() > 200) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字段内容过长：" + key);
            }
            if (normalized.length() > 2000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "字段内容过长：" + key);
            }
            if (!Objects.equals(before.get(key), normalized)) {
                changed.add(key);
            }
            settingService.save(key, normalized);
        });
        String action = changed.isEmpty() ? "更新FAQ页配置（无变化）" : "更新FAQ页配置";
        String detail = changed.isEmpty()
                ? "FAQ页配置保存，内容无变化"
                : "FAQ页配置修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(username(), action, "page-content:faq", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) {
            rebuildService.enqueue("SETTING", "更新FAQ页配置", username());
        }
        return getPageContent();
    }

    private static String preview(List<String> keys) {
        String joined = String.join(", ", keys.subList(0, Math.min(3, keys.size())));
        return keys.size() > 3 ? joined + " 等" : joined;
    }

    private static String username() {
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

    @GetMapping("/categories")
    public List<FaqCategory> categories() {
        return faqService.listCategories();
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqCategory createCategory(@RequestBody FaqCategory category, HttpServletRequest request) {
        FaqCategory saved = faqService.createCategory(category);
        request.setAttribute("audit.detail", "创建FAQ类别 " + saved.getName());
        return saved;
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqCategory updateCategory(@PathVariable Long id, @RequestBody FaqCategory category,
                                      HttpServletRequest request) {
        FaqCategory saved = faqService.updateCategory(id, category);
        request.setAttribute("audit.detail", "更新FAQ类别 " + saved.getName());
        return saved;
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public void deleteCategory(@PathVariable Long id, HttpServletRequest request) {
        FaqCategory existing = faqService.listCategories().stream()
                .filter(item -> item.getId().equals(id)).findFirst().orElse(null);
        faqService.deleteCategory(id);
        request.setAttribute("audit.detail", "删除FAQ类别 " + (existing != null ? existing.getName() : id));
    }

    @GetMapping("/items")
    public List<FaqItem> items(@RequestParam(required = false) Long categoryId) {
        return faqService.listItems(categoryId);
    }

    @PostMapping("/items")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqItem createItem(@RequestBody FaqItem item, HttpServletRequest request) {
        FaqItem saved = faqService.createItem(item);
        request.setAttribute("audit.detail", "创建FAQ问答 " + saved.getQuestion());
        return saved;
    }

    @PutMapping("/items/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public FaqItem updateItem(@PathVariable Long id, @RequestBody FaqItem item, HttpServletRequest request) {
        FaqItem saved = faqService.updateItem(id, item);
        request.setAttribute("audit.detail", "更新FAQ问答 " + saved.getQuestion());
        return saved;
    }

    @DeleteMapping("/items/{id}")
    @PreAuthorize("hasAuthority('faq.manage')")
    public void deleteItem(@PathVariable Long id, HttpServletRequest request) {
        FaqItem existing = faqService.listItems(null).stream()
                .filter(item -> item.getId().equals(id)).findFirst().orElse(null);
        faqService.deleteItem(id);
        request.setAttribute("audit.detail", "删除FAQ问答 " + (existing != null ? existing.getQuestion() : id));
    }
}
