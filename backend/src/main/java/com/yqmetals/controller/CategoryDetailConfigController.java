package com.yqmetals.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yqmetals.entity.Category;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.RebuildService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 产品详情模块按分类配置：工艺流程、包装运输、安装问答。
 */
@RestController
@RequestMapping("/api/admin/categories")
public class CategoryDetailConfigController {

    private final CategoryService categoryService;
    private final RebuildService rebuildService;
    private final ObjectMapper objectMapper;

    public CategoryDetailConfigController(CategoryService categoryService,
                                          RebuildService rebuildService,
                                          ObjectMapper objectMapper) {
        this.categoryService = categoryService;
        this.rebuildService = rebuildService;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/{id}/detail-config")
    @PreAuthorize("hasAuthority('category.detailConfig')")
    public ResponseEntity<?> getConfig(@PathVariable Long id) {
        Category category = categoryService.getById(id);
        if (category == null) {
            return ResponseEntity.notFound().build();
        }
        Map<String, Object> result = new HashMap<>();
        result.put("categoryId", category.getId());
        result.put("categoryName", category.getNameEn());
        result.put("processSteps", parseList(category.getProcessSteps()));
        result.put("packingItems", parseList(category.getPackingItems()));
        result.put("installationFaqs", parseList(category.getInstallationFaqs()));
        result.put("processEnabled", category.getProcessEnabled() == null || category.getProcessEnabled());
        result.put("packingEnabled", category.getPackingEnabled() == null || category.getPackingEnabled());
        result.put("installationEnabled", category.getInstallationEnabled() == null || category.getInstallationEnabled());
        return ResponseEntity.ok(result);
    }

    @PutMapping("/{id}/detail-config")
    @PreAuthorize("hasAuthority('category.detailConfig')")
    public ResponseEntity<?> saveConfig(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Category category = categoryService.getById(id);
        if (category == null) {
            return ResponseEntity.notFound().build();
        }
        List<Map<String, Object>> processSteps;
        List<Map<String, Object>> packingItems;
        List<Map<String, Object>> faqs;
        try {
            processSteps = readItems(body.get("processSteps"));
            packingItems = readItems(body.get("packingItems"));
            faqs = readItems(body.get("installationFaqs"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }

        String error = validateMediaItems(processSteps, "工艺流程", 6);
        if (error == null) error = validateMediaItems(packingItems, "包装运输", 6);
        if (error == null) error = validateFaqs(faqs);
        if (error == null) error = validateEnabled(body, "processEnabled", "工艺流程显示开关");
        if (error == null) error = validateEnabled(body, "packingEnabled", "包装运输显示开关");
        if (error == null) error = validateEnabled(body, "installationEnabled", "安装问答显示开关");
        if (error != null) {
            return ResponseEntity.badRequest().body(Map.of("error", error));
        }

        boolean processEnabled = readEnabled(body, "processEnabled");
        boolean packingEnabled = readEnabled(body, "packingEnabled");
        boolean installationEnabled = readEnabled(body, "installationEnabled");
        try {
            category.setProcessSteps(objectMapper.writeValueAsString(processSteps));
            category.setPackingItems(objectMapper.writeValueAsString(packingItems));
            category.setInstallationFaqs(objectMapper.writeValueAsString(faqs));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "配置内容不合法"));
        }
        category.setProcessEnabled(processEnabled);
        category.setPackingEnabled(packingEnabled);
        category.setInstallationEnabled(installationEnabled);
        categoryService.updateById(category);
        rebuildService.enqueue("CATEGORY", "更新产品详情配置 " + category.getNameEn(), null);

        Map<String, Object> result = new HashMap<>();
        result.put("message", "已保存");
        result.put("processSteps", processSteps);
        result.put("packingItems", packingItems);
        result.put("installationFaqs", faqs);
        result.put("processEnabled", processEnabled);
        result.put("packingEnabled", packingEnabled);
        result.put("installationEnabled", installationEnabled);
        return ResponseEntity.ok(result);
    }

    private String validateEnabled(Map<String, Object> body, String key, String label) {
        if (!body.containsKey(key)) return null;
        Object value = body.get(key);
        if (!(value instanceof Boolean)) {
            return label + "必须为 true 或 false";
        }
        return null;
    }

    private boolean readEnabled(Map<String, Object> body, String key) {
        if (!body.containsKey(key)) return true;
        Object value = body.get(key);
        return value instanceof Boolean && (Boolean) value;
    }

    private List<Map<String, Object>> readItems(Object raw) {
        List<Map<String, Object>> result = new ArrayList<>();
        if (raw == null) return result;
        if (!(raw instanceof List<?> list)) {
            throw new IllegalArgumentException("配置格式不合法");
        }
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> map)) {
                throw new IllegalArgumentException("配置项格式不合法");
            }
            Map<String, Object> clean = new HashMap<>();
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                clean.put(String.valueOf(entry.getKey()), entry.getValue());
            }
            result.add(clean);
        }
        return result;
    }

    private String validateMediaItems(List<Map<String, Object>> items, String label, int max) {
        if (items.size() > max) {
            return label + "最多 " + max + " 项";
        }
        for (Map<String, Object> item : items) {
            String imageUrl = text(item.get("imageUrl"));
            String title = text(item.get("title"));
            String description = text(item.get("description"));
            if (imageUrl.isBlank() || !imageUrl.startsWith("/uploads/") || imageUrl.contains("..")) {
                return label + "每一项都必须上传图片";
            }
            if (title.isBlank()) {
                return label + "标题不能为空";
            }
            if (title.length() > 200) {
                return label + "标题不能超过 200 字";
            }
            if (description.length() > 1000) {
                return label + "说明不能超过 1000 字";
            }
        }
        return null;
    }

    private String validateFaqs(List<Map<String, Object>> items) {
        if (items.size() > 10) {
            return "安装问答最多 10 条";
        }
        for (Map<String, Object> item : items) {
            String question = text(item.get("question"));
            String answer = text(item.get("answer"));
            if (question.isBlank()) {
                return "安装问答的问题不能为空";
            }
            if (question.length() > 500) {
                return "安装问答的问题不能超过 500 字";
            }
            if (answer.isBlank()) {
                return "安装问答的答案不能为空";
            }
            if (answer.length() > 5000) {
                return "安装问答的答案不能超过 5000 字";
            }
        }
        return null;
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private List<Map<String, Object>> parseList(String raw) {
        if (raw == null || raw.isBlank()) return new ArrayList<>();
        try {
            return readItems(objectMapper.readValue(raw, List.class));
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }
}
