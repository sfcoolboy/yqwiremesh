package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.NavGroup;
import com.yqmetals.entity.NavMenu;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.mapper.NavGroupMapper;
import com.yqmetals.mapper.NavMenuMapper;
import com.yqmetals.service.NavGroupService;
import com.yqmetals.util.SlugUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@Service
public class NavGroupServiceImpl extends ServiceImpl<NavGroupMapper, NavGroup> implements NavGroupService {

    private static final Set<String> RESERVED_SLUGS = Set.of(
            "products", "news", "about", "factory", "admin", "api", "uploads",
            "sitemap", "sitemap.xml", "robots.txt", "llms.txt", "redirect", "index"
    );

    private final CategoryMapper categoryMapper;
    private final NavMenuMapper navMenuMapper;

    public NavGroupServiceImpl(CategoryMapper categoryMapper, NavMenuMapper navMenuMapper) {
        this.categoryMapper = categoryMapper;
        this.navMenuMapper = navMenuMapper;
    }

    @Override
    public List<NavGroup> listActive() {
        return list(new LambdaQueryWrapper<NavGroup>()
                .eq(NavGroup::getDeleted, false)
                .eq(NavGroup::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(NavGroup::getSort)
                .orderByAsc(NavGroup::getId));
    }

    @Override
    public List<NavGroup> listAll() {
        return list(new LambdaQueryWrapper<NavGroup>()
                .eq(NavGroup::getDeleted, false)
                .orderByAsc(NavGroup::getSort)
                .orderByAsc(NavGroup::getId));
    }

    @Override
    public NavGroup getActiveBySlug(String slug) {
        if (slug == null || slug.isBlank()) return null;
        return getOne(new LambdaQueryWrapper<NavGroup>()
                .eq(NavGroup::getSlug, slug)
                .eq(NavGroup::getDeleted, false)
                .eq(NavGroup::getStatus, ContentStatus.PUBLISHED), false);
    }

    @Override
    public boolean save(NavGroup group) {
        normalize(group);
        group.setSlug(generateSlug(group.getName(), group.getSlug(), null));
        return super.save(group);
    }

    @Override
    public boolean updateById(NavGroup group) {
        NavGroup existing = group.getId() == null ? null : getById(group.getId());
        if (existing == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation group not found");
        }
        normalize(group);
        if (group.getSlug() == null || group.getSlug().isBlank()) {
            group.setSlug(existing.getSlug());
        } else {
            group.setSlug(generateSlug(group.getName(), group.getSlug(), group.getId()));
        }
        return super.updateById(group);
    }

    public void deleteGroup(Long id) {
        NavGroup existing = getById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation group not found");
        }
        long categories = categoryMapper.selectCount(new LambdaQueryWrapper<Category>()
                .eq(Category::getNavGroupId, id)
                .eq(Category::getDeleted, false));
        if (categories > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete a group that still has categories");
        }
        long menus = navMenuMapper.selectCount(new LambdaQueryWrapper<NavMenu>()
                .eq(NavMenu::getGroupId, id)
                .eq(NavMenu::getDeleted, false));
        if (menus > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete a group used by navigation");
        }
        String archived = existing.getSlug() + "-deleted-" + id;
        if (archived.length() > 120) archived = archived.substring(archived.length() - 120);
        baseMapper.update(null, new LambdaUpdateWrapper<NavGroup>()
                .eq(NavGroup::getId, id)
                .set(NavGroup::getSlug, archived));
        removeById(id);
    }

    private void normalize(NavGroup group) {
        if (group.getName() == null || group.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Group name is required");
        }
        group.setName(group.getName().trim());
        group.setDescription(trimToNull(group.getDescription()));
        group.setPanelNote(trimToNull(group.getPanelNote()));
        group.setImageUrl(trimToNull(group.getImageUrl()));
        group.setSeoTitle(trimToNull(group.getSeoTitle()));
        group.setSeoDescription(trimToNull(group.getSeoDescription()));
        group.setStatus(ContentStatus.normalize(group.getStatus()));
        if (group.getSort() == null) group.setSort(0);
        if (group.getDeleted() == null) group.setDeleted(false);
    }

    private String generateSlug(String name, String rawSlug, Long excludeId) {
        String base = SlugUtil.slugify(rawSlug == null || rawSlug.isBlank() ? name : rawSlug);
        if (base.isEmpty()) base = "group";
        if (RESERVED_SLUGS.contains(base)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Slug is reserved: " + base);
        }
        String candidate = base;
        int i = 2;
        while (slugExists(candidate, excludeId)) {
            candidate = base + "-" + i;
            i++;
        }
        return candidate;
    }

    private boolean slugExists(String slug, Long excludeId) {
        LambdaQueryWrapper<NavGroup> wrapper = new LambdaQueryWrapper<NavGroup>()
                .eq(NavGroup::getSlug, slug)
                .eq(NavGroup::getDeleted, false);
        if (excludeId != null) wrapper.ne(NavGroup::getId, excludeId);
        return count(wrapper) > 0;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String text = value.trim();
        return text.isEmpty() ? null : text;
    }
}
