package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.yqmetals.dto.NavCategoryItem;
import com.yqmetals.dto.NavGroupDetail;
import com.yqmetals.dto.NavGroupView;
import com.yqmetals.dto.NavMenuView;
import com.yqmetals.dto.NavProductItem;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.NavGroup;
import com.yqmetals.entity.NavMenu;
import com.yqmetals.entity.Product;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.mapper.NavGroupMapper;
import com.yqmetals.mapper.NavMenuMapper;
import com.yqmetals.service.NavMenuService;
import com.yqmetals.service.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class NavMenuServiceImpl implements NavMenuService {

    private final NavMenuMapper navMenuMapper;
    private final NavGroupMapper navGroupMapper;
    private final CategoryMapper categoryMapper;
    private final ProductService productService;

    public NavMenuServiceImpl(NavMenuMapper navMenuMapper, NavGroupMapper navGroupMapper,
                              CategoryMapper categoryMapper, ProductService productService) {
        this.navMenuMapper = navMenuMapper;
        this.navGroupMapper = navGroupMapper;
        this.categoryMapper = categoryMapper;
        this.productService = productService;
    }

    @Override
    public List<NavMenu> listAdminTree() {
        List<NavMenu> all = navMenuMapper.selectList(new LambdaQueryWrapper<NavMenu>()
                .eq(NavMenu::getDeleted, false)
                .orderByAsc(NavMenu::getSort)
                .orderByAsc(NavMenu::getId));
        Map<Long, NavGroup> groups = new HashMap<>();
        for (NavGroup group : navGroupMapper.selectList(
                new LambdaQueryWrapper<NavGroup>().eq(NavGroup::getDeleted, false))) {
            groups.put(group.getId(), group);
        }
        for (NavMenu menu : all) {
            NavGroup group = menu.getGroupId() == null ? null : groups.get(menu.getGroupId());
            if (group != null) {
                menu.setGroupName(group.getName());
                menu.setGroupSlug(group.getSlug());
            }
        }
        List<NavMenu> roots = new ArrayList<>();
        Map<Long, NavMenu> byId = new HashMap<>();
        for (NavMenu menu : all) {
            if (menu.getParentId() == null) roots.add(menu);
            byId.put(menu.getId(), menu);
        }
        for (NavMenu menu : all) {
            if (menu.getParentId() != null) {
                NavMenu parent = byId.get(menu.getParentId());
                if (parent != null) {
                    if (parent.getChildren() == null) parent.setChildren(new ArrayList<>());
                    parent.getChildren().add(menu);
                }
            }
        }
        return roots;
    }

    @Override
    public List<NavMenuView> publicTree() {
        List<NavMenu> all = navMenuMapper.selectList(new LambdaQueryWrapper<NavMenu>()
                .eq(NavMenu::getDeleted, false)
                .eq(NavMenu::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(NavMenu::getSort)
                .orderByAsc(NavMenu::getId));
        List<NavMenu> roots = new ArrayList<>();
        Map<Long, List<NavMenu>> children = new HashMap<>();
        for (NavMenu menu : all) {
            if (menu.getParentId() == null) roots.add(menu);
            else children.computeIfAbsent(menu.getParentId(), key -> new ArrayList<>()).add(menu);
        }
        List<NavMenuView> result = new ArrayList<>();
        for (NavMenu menu : roots) {
            NavMenuView view = new NavMenuView();
            view.setId(menu.getId());
            view.setLabel(menu.getLabel());
            view.setItemType(menu.getItemType());
            view.setIcon(menu.getIcon());
            if ("GROUP".equals(menu.getItemType())) {
                NavGroup group = menu.getGroupId() == null ? null : navGroupMapper.selectById(menu.getGroupId());
                if (group == null || Boolean.TRUE.equals(group.getDeleted())
                        || !ContentStatus.PUBLISHED.equals(ContentStatus.normalize(group.getStatus()))) {
                    continue;
                }
                view.setPath("/" + group.getSlug());
                view.setGroupSlug(group.getSlug());
                view.setPanelNote(hasText(menu.getPanelNote()) ? menu.getPanelNote() : group.getPanelNote());
                view.setCategories(categoriesForGroup(group.getId()));
            } else {
                view.setPath(menu.getLinkUrl());
                view.setPanelNote(menu.getPanelNote());
                List<NavMenuView> childViews = new ArrayList<>();
                for (NavMenu child : children.getOrDefault(menu.getId(), List.of())) {
                    NavMenuView childView = new NavMenuView();
                    childView.setId(child.getId());
                    childView.setLabel(child.getLabel());
                    childView.setItemType(child.getItemType());
                    childView.setPath(child.getLinkUrl());
                    childView.setIcon(child.getIcon());
                    childViews.add(childView);
                }
                view.setChildren(childViews);
            }
            result.add(view);
        }
        return result;
    }

    @Override
    public NavGroupDetail groupDetail(String slug) {
        NavGroup group = navGroupMapper.selectOne(new LambdaQueryWrapper<NavGroup>()
                .eq(NavGroup::getSlug, slug)
                .eq(NavGroup::getDeleted, false)
                .eq(NavGroup::getStatus, ContentStatus.PUBLISHED), false);
        if (group == null) return null;
        NavGroupDetail detail = new NavGroupDetail();
        detail.setGroup(toView(group));
        detail.setCategories(categoriesForGroup(group.getId()));
        return detail;
    }

    @Transactional
    public NavMenu create(NavMenu menu) {
        normalize(menu, null);
        menu.setId(null);
        menu.setDeleted(false);
        navMenuMapper.insert(menu);
        return menu;
    }

    @Transactional
    public NavMenu update(Long id, NavMenu menu) {
        NavMenu existing = navMenuMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation item not found");
        }
        normalize(menu, existing);
        menu.setId(id);
        navMenuMapper.updateById(menu);
        return menu;
    }

    @Transactional
    public void deleteMenu(Long id) {
        NavMenu existing = navMenuMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Navigation item not found");
        }
        Long childCount = navMenuMapper.selectCount(new LambdaQueryWrapper<NavMenu>()
                .eq(NavMenu::getParentId, id)
                .eq(NavMenu::getDeleted, false));
        if (childCount > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Delete child items first");
        }
        navMenuMapper.deleteById(id);
    }

    private void normalize(NavMenu menu, NavMenu existing) {
        if (menu.getLabel() == null || menu.getLabel().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Navigation label is required");
        }
        menu.setLabel(menu.getLabel().trim());
        String type = menu.getItemType() == null ? "LINK" : menu.getItemType().trim().toUpperCase();
        if (!"GROUP".equals(type) && !"LINK".equals(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid navigation type");
        }
        menu.setItemType(type);
        if (menu.getParentId() != null) {
            NavMenu parent = navMenuMapper.selectById(menu.getParentId());
            if (parent == null || Boolean.TRUE.equals(parent.getDeleted()) || parent.getParentId() != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parent navigation item is invalid");
            }
            if (!"LINK".equals(type)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Child navigation items must be links");
            }
        }
        if ("GROUP".equals(type)) {
            NavGroup group = menu.getGroupId() == null ? null : navGroupMapper.selectById(menu.getGroupId());
            if (group == null || Boolean.TRUE.equals(group.getDeleted())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Navigation group is required");
            }
            menu.setLinkUrl(null);
        } else {
            String url = menu.getLinkUrl() == null ? "" : menu.getLinkUrl().trim();
            if (url.isEmpty() || (!url.startsWith("/") && !url.startsWith("http://") && !url.startsWith("https://"))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid link URL is required");
            }
            menu.setLinkUrl(url);
            menu.setGroupId(null);
        }
        menu.setIcon(trimToNull(menu.getIcon()));
        menu.setPanelNote(trimToNull(menu.getPanelNote()));
        menu.setStatus(ContentStatus.normalize(menu.getStatus()));
        if (menu.getSort() == null) menu.setSort(0);
        if (menu.getDeleted() == null) menu.setDeleted(existing != null && Boolean.TRUE.equals(existing.getDeleted()));
    }

    private List<NavCategoryItem> categoriesForGroup(Long groupId) {
        List<Category> categories = categoryMapper.selectList(new LambdaQueryWrapper<Category>()
                .eq(Category::getNavGroupId, groupId)
                .eq(Category::getType, "PRODUCT")
                .eq(Category::getDeleted, false)
                .eq(Category::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(Category::getSort)
                .orderByAsc(Category::getId));
        List<NavCategoryItem> result = new ArrayList<>();
        for (Category category : categories) {
            NavCategoryItem item = new NavCategoryItem();
            item.setId(category.getId());
            item.setName(category.getNameEn());
            item.setSlug(category.getSlug());
            List<Product> products = productService.findByCategoryId(category.getId());
            List<NavProductItem> productItems = new ArrayList<>();
            for (Product product : products) {
                NavProductItem p = new NavProductItem();
                p.setId(product.getId());
                p.setName(product.getName());
                p.setSlug(product.getSlug());
                p.setCategorySlug(product.getCategorySlug());
                p.setImageUrl(product.getImageUrl());
                productItems.add(p);
            }
            item.setProducts(productItems);
            result.add(item);
        }
        return result;
    }

    private NavGroupView toView(NavGroup group) {
        NavGroupView view = new NavGroupView();
        view.setId(group.getId());
        view.setName(group.getName());
        view.setSlug(group.getSlug());
        view.setDescription(group.getDescription());
        view.setPanelNote(group.getPanelNote());
        view.setImageUrl(group.getImageUrl());
        view.setSeoTitle(group.getSeoTitle());
        view.setSeoDescription(group.getSeoDescription());
        return view;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String text = value.trim();
        return text.isEmpty() ? null : text;
    }
}
