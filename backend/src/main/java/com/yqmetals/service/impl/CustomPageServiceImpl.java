package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.yqmetals.entity.ContentStatus;
import com.yqmetals.entity.CustomPage;
import com.yqmetals.entity.NavMenu;
import com.yqmetals.mapper.CustomPageMapper;
import com.yqmetals.mapper.NavMenuMapper;
import com.yqmetals.service.CustomPageService;
import com.yqmetals.util.SlugUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@Service
public class CustomPageServiceImpl implements CustomPageService {

    private static final Set<String> RESERVED_SLUGS = Set.of(
            "faq", "about", "news", "factory", "products", "admin", "api", "uploads",
            "sitemap", "sitemap.xml", "robots.txt", "llms.txt", "redirect", "index"
    );

    private final CustomPageMapper pageMapper;
    private final NavMenuMapper navMenuMapper;

    public CustomPageServiceImpl(CustomPageMapper pageMapper, NavMenuMapper navMenuMapper) {
        this.pageMapper = pageMapper;
        this.navMenuMapper = navMenuMapper;
    }

    @Override
    public List<CustomPage> publicList() {
        return pageMapper.selectList(new LambdaQueryWrapper<CustomPage>()
                .eq(CustomPage::getDeleted, false)
                .eq(CustomPage::getStatus, ContentStatus.PUBLISHED)
                .orderByAsc(CustomPage::getSort)
                .orderByAsc(CustomPage::getId));
    }

    @Override
    public CustomPage publicBySlug(String slug) {
        if (slug == null || slug.isBlank()) return null;
        return pageMapper.selectOne(new LambdaQueryWrapper<CustomPage>()
                .eq(CustomPage::getSlug, slug)
                .eq(CustomPage::getDeleted, false)
                .eq(CustomPage::getStatus, ContentStatus.PUBLISHED), false);
    }

    @Override
    public List<CustomPage> adminList() {
        return pageMapper.selectList(new LambdaQueryWrapper<CustomPage>()
                .eq(CustomPage::getDeleted, false)
                .orderByAsc(CustomPage::getSort)
                .orderByAsc(CustomPage::getId));
    }

    @Override
    @Transactional
    public CustomPage create(CustomPage page) {
        normalize(page);
        page.setId(null);
        page.setDeleted(false);
        page.setSlug(generateSlug(page.getTitle(), page.getSlug(), null));
        pageMapper.insert(page);
        syncNav(page, null);
        return page;
    }

    @Override
    @Transactional
    public CustomPage update(Long id, CustomPage page) {
        CustomPage existing = pageMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Page not found");
        }
        if (page.getTitle() == null || page.getTitle().isBlank()) page.setTitle(existing.getTitle());
        if (page.getContentHtml() == null) page.setContentHtml(existing.getContentHtml());
        if (page.getSummary() == null) page.setSummary(existing.getSummary());
        if (page.getSeoTitle() == null) page.setSeoTitle(existing.getSeoTitle());
        if (page.getSeoDescription() == null) page.setSeoDescription(existing.getSeoDescription());
        if (page.getIcon() == null) page.setIcon(existing.getIcon());
        if (page.getSort() == null) page.setSort(existing.getSort());
        if (page.getShowInAboutNav() == null) page.setShowInAboutNav(existing.getShowInAboutNav());
        if (page.getStatus() == null) page.setStatus(existing.getStatus());
        if (page.getSlug() == null || page.getSlug().isBlank()) page.setSlug(existing.getSlug());
        normalize(page);
        page.setId(id);
        page.setSlug(generateSlug(page.getTitle(), page.getSlug(), id));
        pageMapper.updateById(page);
        syncNav(page, existing.getSlug());
        return page;
    }

    @Override
    @Transactional
    public void deletePage(Long id) {
        CustomPage existing = pageMapper.selectById(id);
        if (existing == null || Boolean.TRUE.equals(existing.getDeleted())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Page not found");
        }
        if (existing.getNavMenuId() != null) {
            navMenuMapper.deleteById(existing.getNavMenuId());
        }
        String archived = existing.getSlug() + "-deleted-" + id;
        if (archived.length() > 120) archived = archived.substring(archived.length() - 120);
        pageMapper.update(null, new LambdaUpdateWrapper<CustomPage>()
                .eq(CustomPage::getId, id)
                .set(CustomPage::getSlug, archived)
                .set(CustomPage::getNavMenuId, null));
        pageMapper.deleteById(id);
    }

    private void syncNav(CustomPage page, String oldSlug) {
        NavMenu parent = navMenuMapper.selectOne(new LambdaQueryWrapper<NavMenu>()
                .isNull(NavMenu::getParentId)
                .eq(NavMenu::getLabel, "About Us")
                .eq(NavMenu::getDeleted, false), false);
        if (parent == null) return;

        NavMenu nav = page.getNavMenuId() == null ? null : navMenuMapper.selectById(page.getNavMenuId());
        if (nav == null && oldSlug != null) {
            nav = navMenuMapper.selectOne(new LambdaQueryWrapper<NavMenu>()
                    .eq(NavMenu::getParentId, parent.getId())
                    .eq(NavMenu::getLinkUrl, "/about/" + oldSlug)
                    .eq(NavMenu::getDeleted, false), false);
        }
        if (nav == null) {
            nav = navMenuMapper.selectOne(new LambdaQueryWrapper<NavMenu>()
                    .eq(NavMenu::getParentId, parent.getId())
                    .eq(NavMenu::getLinkUrl, "/about/" + page.getSlug())
                    .eq(NavMenu::getDeleted, false), false);
        }

        String status = ContentStatus.PUBLISHED.equals(page.getStatus())
                && !Boolean.FALSE.equals(page.getShowInAboutNav())
                ? ContentStatus.PUBLISHED : ContentStatus.DRAFT;

        if (nav == null) {
            if (!ContentStatus.PUBLISHED.equals(status)) return;
            nav = new NavMenu();
            nav.setParentId(parent.getId());
            nav.setLabel(page.getTitle());
            nav.setItemType("LINK");
            nav.setLinkUrl("/about/" + page.getSlug());
            nav.setIcon(page.getIcon() == null || page.getIcon().isBlank() ? "page" : page.getIcon());
            nav.setSort(page.getSort());
            nav.setStatus(status);
            nav.setDeleted(false);
            navMenuMapper.insert(nav);
            page.setNavMenuId(nav.getId());
            pageMapper.updateById(page);
            return;
        }

        nav.setLabel(page.getTitle());
        nav.setLinkUrl("/about/" + page.getSlug());
        nav.setIcon(page.getIcon() == null || page.getIcon().isBlank() ? "page" : page.getIcon());
        nav.setSort(page.getSort());
        nav.setStatus(status);
        navMenuMapper.updateById(nav);
        if (page.getNavMenuId() == null) {
            page.setNavMenuId(nav.getId());
            pageMapper.updateById(page);
        }
    }

    private void normalize(CustomPage page) {
        if (page.getTitle() == null || page.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page title is required");
        }
        page.setTitle(page.getTitle().trim());
        page.setSummary(trimToNull(page.getSummary()));
        page.setContentHtml(trimToNull(page.getContentHtml()));
        page.setSeoTitle(trimToNull(page.getSeoTitle()));
        page.setSeoDescription(trimToNull(page.getSeoDescription()));
        page.setIcon(trimToNull(page.getIcon()));
        page.setStatus(ContentStatus.normalize(page.getStatus()));
        if (page.getSort() == null) page.setSort(0);
        if (page.getShowInAboutNav() == null) page.setShowInAboutNav(true);
    }

    private String generateSlug(String title, String rawSlug, Long excludeId) {
        String base = SlugUtil.slugify(rawSlug == null || rawSlug.isBlank() ? title : rawSlug);
        if (base.isEmpty()) base = "page";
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
        LambdaQueryWrapper<CustomPage> wrapper = new LambdaQueryWrapper<CustomPage>()
                .eq(CustomPage::getSlug, slug)
                .eq(CustomPage::getDeleted, false);
        if (excludeId != null) wrapper.ne(CustomPage::getId, excludeId);
        return pageMapper.selectCount(wrapper) > 0;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String text = value.trim();
        return text.isEmpty() ? null : text;
    }
}
