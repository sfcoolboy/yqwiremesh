package com.yqmetals.controller;

import com.yqmetals.entity.Category;
import com.yqmetals.entity.FactoryImage;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.CategoryService;
import com.yqmetals.service.FactoryImageService;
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
 * 需求52：Company Environment（/factory）页配置：
 * 首图复用 factory_image(page-hero,page=factory)，页面图用 factory_image(type=factory-env,category_id=工厂页类目)。
 */
@RestController
public class CompanyPageController {

    private static final String DEFAULT_HERO = "/images/about/about-banner.jpg";
    private static final String CATEGORY_TYPE_FACTORY = "FACTORY";
    private static final String IMAGE_TYPE_FACTORY_ENV = "factory-env";
    private static final String HERO_TYPE = "page-hero";
    private static final String HERO_PAGE = "factory";
    private static final Set<String> CONFIG_KEYS = new LinkedHashSet<>(List.of(
            "company.page.title", "company.page.breadcrumb.about", "company.page.empty",
            "seo.factory.title", "seo.factory.description"));

    private final SettingService settingService;
    private final FactoryImageService factoryImageService;
    private final CategoryService categoryService;
    private final AuditLogService auditLogService;
    private final RebuildService rebuildService;

    public CompanyPageController(SettingService settingService,
                                 FactoryImageService factoryImageService,
                                 CategoryService categoryService,
                                 AuditLogService auditLogService,
                                 RebuildService rebuildService) {
        this.settingService = settingService;
        this.factoryImageService = factoryImageService;
        this.categoryService = categoryService;
        this.auditLogService = auditLogService;
        this.rebuildService = rebuildService;
    }

    @GetMapping("/api/company-page")
    public Map<String, Object> publicPage() {
        List<FactoryImage> all = factoryImageService.findAll();
        FactoryImage hero = findHero(all);
        String heroImage = hero != null && hero.getImageUrl() != null && !hero.getImageUrl().isBlank()
                ? hero.getImageUrl().trim() : DEFAULT_HERO;
        List<Category> categories = categoryService.findByType(CATEGORY_TYPE_FACTORY);
        List<Map<String, Object>> categoryList = new ArrayList<>();
        for (Category category : categories) {
            List<Map<String, Object>> images = new ArrayList<>();
            for (FactoryImage image : all) {
                if (!IMAGE_TYPE_FACTORY_ENV.equals(image.getType())) continue;
                if (!Objects.equals(category.getId(), image.getCategoryId())) continue;
                if (Boolean.FALSE.equals(image.getEnabled())) continue;
                if (image.getImageUrl() == null || image.getImageUrl().isBlank()) continue;
                images.add(imageView(image));
            }
            if (images.isEmpty()) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", category.getId());
            item.put("nameEn", category.getNameEn());
            item.put("slug", category.getSlug());
            item.put("sort", category.getSort());
            item.put("images", images);
            categoryList.add(item);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("heroImage", heroImage);
        result.put("categories", categoryList);
        return result;
    }

    @GetMapping("/api/admin/page-content/company")
    @PreAuthorize("hasAuthority('settings.view')")
    public Map<String, String> getConfig() {
        Map<String, String> all = settingService.getAll();
        Map<String, String> result = new LinkedHashMap<>();
        for (String key : CONFIG_KEYS) {
            String value = all.get(key);
            if (value != null) result.put(key, value);
        }
        return result;
    }

    @PutMapping("/api/admin/page-content/company")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, String> saveConfig(@RequestBody Map<String, String> body,
                                          HttpServletRequest request) {
        List<String> unknown = new ArrayList<>();
        for (String key : body.keySet()) {
            if (!CONFIG_KEYS.contains(key)) unknown.add(key);
        }
        if (!unknown.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "不允许修改的字段：" + String.join("、", unknown));
        }
        Map<String, String> before = settingService.getAll();
        List<String> changed = new ArrayList<>();
        body.forEach((key, value) -> {
            String normalized = value == null ? "" : value.trim();
            int max = switch (key) {
                case "company.page.title", "company.page.breadcrumb.about", "seo.factory.title" -> 200;
                case "company.page.empty" -> 500;
                default -> 2000;
            };
            if (normalized.length() > max) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "字段内容过长：" + key + "（最多 " + max + " 字符）");
            }
            if (!Objects.equals(before.get(key), normalized)) changed.add(key);
            settingService.save(key, normalized);
        });
        String action = changed.isEmpty() ? "更新Company页配置（无变化）" : "更新Company页配置";
        String detail = changed.isEmpty() ? "Company页配置保存，内容无变化"
                : "Company页配置修改 " + changed.size() + " 项：" + preview(changed);
        try {
            auditLogService.record(username(), action, "page-content:company", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        if (!changed.isEmpty()) rebuildService.enqueue("SETTING", "更新Company页配置", username());
        return getConfig();
    }

    @GetMapping("/api/admin/company-page")
    @PreAuthorize("hasAuthority('settings.view')")
    public Map<String, Object> adminPage() {
        List<FactoryImage> all = factoryImageService.findAll();
        FactoryImage hero = findHero(all);
        List<Category> categories = categoryService.findByTypeForAdmin(CATEGORY_TYPE_FACTORY);
        List<Map<String, Object>> categoryList = new ArrayList<>();
        for (Category category : categories) {
            List<Map<String, Object>> images = new ArrayList<>();
            for (FactoryImage image : all) {
                if (!IMAGE_TYPE_FACTORY_ENV.equals(image.getType())) continue;
                if (!Objects.equals(category.getId(), image.getCategoryId())) continue;
                images.add(imageView(image));
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", category.getId());
            item.put("nameEn", category.getNameEn());
            item.put("slug", category.getSlug());
            item.put("sort", category.getSort());
            item.put("status", category.getStatus());
            item.put("images", images);
            categoryList.add(item);
        }
        Map<String, Object> heroView = new LinkedHashMap<>();
        heroView.put("id", hero != null ? hero.getId() : null);
        heroView.put("imageUrl", hero != null && hero.getImageUrl() != null ? hero.getImageUrl() : "");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("config", getConfig());
        result.put("hero", heroView);
        result.put("categories", categoryList);
        return result;
    }

    @PutMapping("/api/admin/company-page/hero")
    @PreAuthorize("hasAuthority('settings.edit')")
    public Map<String, Object> saveHero(@RequestBody Map<String, Object> body,
                                        HttpServletRequest request) {
        String imageUrl = stringValue(body.get("imageUrl")).trim();
        if (!imageUrl.isEmpty()) validateImageUrl(imageUrl);
        List<FactoryImage> all = factoryImageService.findAll();
        FactoryImage hero = findHero(all);
        if (hero == null) {
            hero = new FactoryImage();
            hero.setType(HERO_TYPE);
            hero.setPage(HERO_PAGE);
            hero.setImageUrl(imageUrl);
            hero.setSort(0);
            hero.setEnabled(!imageUrl.isEmpty());
            hero.setDeleted(false);
            hero.setShowOnFactory(false);
            hero.setShowOnHome(false);
            factoryImageService.save(hero);
        } else {
            hero.setImageUrl(imageUrl);
            hero.setEnabled(!imageUrl.isEmpty());
            hero.setDeleted(false);
            factoryImageService.updateById(hero);
        }
        String action = imageUrl.isEmpty() ? "更新Company页首图：恢复默认" : "更新Company页首图";
        String detail = imageUrl.isEmpty() ? "清空首图，前台回退默认图" : "首图：" + imageUrl;
        try {
            auditLogService.record(username(), action, "company-page:hero", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        rebuildService.enqueue("IMAGE", "更新Company页首图", username());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", hero.getId());
        result.put("imageUrl", hero.getImageUrl() == null ? "" : hero.getImageUrl());
        return result;
    }

    @PostMapping("/api/admin/company-page/images")
    @PreAuthorize("hasAuthority('settings.edit')")
    public FactoryImage createImage(@RequestBody Map<String, Object> body,
                                    HttpServletRequest request) {
        Long categoryId = longValue(body.get("categoryId"));
        validateFactoryCategory(categoryId);
        String imageUrl = stringValue(body.get("imageUrl")).trim();
        validateImageUrl(imageUrl);
        String caption = stringValue(body.get("caption")).trim();
        validateCaption(caption);
        int sort = sortValue(body.get("sort"));
        FactoryImage image = new FactoryImage();
        image.setCategoryId(categoryId);
        image.setImageUrl(imageUrl);
        image.setCaption(caption);
        image.setSort(sort);
        image.setType(IMAGE_TYPE_FACTORY_ENV);
        image.setPage(null);
        image.setEnabled(true);
        image.setDeleted(false);
        image.setShowOnFactory(false);
        image.setShowOnHome(false);
        factoryImageService.save(image);
        try {
            auditLogService.record(username(), "更新Company页配置：新增页面图", "company-page:image:" + image.getId(),
                    "类目 " + categoryId + " 图片：" + imageUrl,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        rebuildService.enqueue("IMAGE", "更新Company页配置：新增页面图", username());
        return image;
    }

    @PutMapping("/api/admin/company-page/images/{id}")
    @PreAuthorize("hasAuthority('settings.edit')")
    public FactoryImage updateImage(@PathVariable("id") Long id, @RequestBody Map<String, Object> body,
                                    HttpServletRequest request) {
        FactoryImage image = factoryImageService.getById(id);
        if (image == null || Boolean.TRUE.equals(image.getDeleted()) || !IMAGE_TYPE_FACTORY_ENV.equals(image.getType())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "图片不存在");
        }
        Long categoryId = longValue(body.get("categoryId"));
        validateFactoryCategory(categoryId);
        String imageUrl = stringValue(body.get("imageUrl")).trim();
        validateImageUrl(imageUrl);
        String caption = stringValue(body.get("caption")).trim();
        validateCaption(caption);
        int sort = sortValue(body.get("sort"));
        image.setCategoryId(categoryId);
        image.setImageUrl(imageUrl);
        image.setCaption(caption);
        image.setSort(sort);
        image.setType(IMAGE_TYPE_FACTORY_ENV);
        image.setDeleted(false);
        factoryImageService.updateById(image);
        try {
            auditLogService.record(username(), "更新Company页配置：更新页面图", "company-page:image:" + id,
                    "类目 " + categoryId + " 图片：" + imageUrl,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        rebuildService.enqueue("IMAGE", "更新Company页配置：更新页面图", username());
        return image;
    }

    @DeleteMapping("/api/admin/company-page/images/{id}")
    @PreAuthorize("hasAuthority('settings.edit')")
    public void deleteImage(@PathVariable("id") Long id, HttpServletRequest request) {
        FactoryImage image = factoryImageService.getById(id);
        if (image == null || Boolean.TRUE.equals(image.getDeleted()) || !IMAGE_TYPE_FACTORY_ENV.equals(image.getType())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "图片不存在");
        }
        factoryImageService.removeById(id);
        try {
            auditLogService.record(username(), "更新Company页配置：删除页面图", "company-page:image:" + id,
                    "删除页面图：" + (image.getImageUrl() != null ? image.getImageUrl() : ""),
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
        }
        rebuildService.enqueue("IMAGE", "更新Company页配置：删除页面图", username());
    }

    private FactoryImage findHero(List<FactoryImage> all) {
        for (FactoryImage image : all) {
            if (HERO_TYPE.equals(image.getType()) && HERO_PAGE.equals(image.getPage())) {
                return image;
            }
        }
        return null;
    }

    private Map<String, Object> imageView(FactoryImage image) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", image.getId());
        item.put("categoryId", image.getCategoryId());
        item.put("imageUrl", image.getImageUrl());
        item.put("caption", image.getCaption() == null ? "" : image.getCaption());
        item.put("sort", image.getSort());
        return item;
    }

    private void validateFactoryCategory(Long categoryId) {
        if (categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择所属类目");
        }
        Category category = categoryService.getById(categoryId);
        if (category == null || Boolean.TRUE.equals(category.getDeleted())
                || !CATEGORY_TYPE_FACTORY.equals(category.getType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "所属类目不是工厂页类目");
        }
    }

    private void validateImageUrl(String imageUrl) {
        if (imageUrl == null || imageUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请上传或选择图片");
        }
        if (imageUrl.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片地址过长");
        }
        if (!(imageUrl.startsWith("/uploads/") || imageUrl.startsWith("/images/"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片地址必须是站内上传图片或站内图片");
        }
    }

    private void validateCaption(String caption) {
        if (caption.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片说明不能超过 200 个字符");
        }
    }

    private int sortValue(Object raw) {
        if (raw == null || String.valueOf(raw).isBlank()) return 0;
        long value;
        try {
            value = raw instanceof Number ? ((Number) raw).longValue() : Long.parseLong(String.valueOf(raw).trim());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "排序必须是非负整数");
        }
        if (value < 0 || value > Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "排序必须是非负整数");
        }
        return (int) value;
    }

    private Long longValue(Object raw) {
        if (raw == null) return null;
        try {
            if (raw instanceof Number) return ((Number) raw).longValue();
            String text = String.valueOf(raw).trim();
            if (text.isEmpty()) return null;
            return Long.parseLong(text);
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "类目 ID 格式无效");
        }
    }

    private String stringValue(Object raw) {
        return raw == null ? "" : String.valueOf(raw);
    }

    private String preview(List<String> keys) {
        String joined = String.join(", ", keys.subList(0, Math.min(3, keys.size())));
        return keys.size() > 3 ? joined + " 等" : joined;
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
