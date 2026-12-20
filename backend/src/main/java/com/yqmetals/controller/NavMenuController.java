package com.yqmetals.controller;

import com.yqmetals.entity.NavMenu;
import com.yqmetals.service.NavMenuService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/navigation")
@PreAuthorize("hasAuthority('navigation.view')")
public class NavMenuController {

    private final NavMenuService navMenuService;

    public NavMenuController(NavMenuService navMenuService) {
        this.navMenuService = navMenuService;
    }

    @GetMapping
    public List<NavMenu> list() {
        return navMenuService.listAdminTree();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('navigation.manage')")
    public NavMenu create(@RequestBody NavMenu menu, HttpServletRequest request) {
        NavMenu saved = navMenuService.create(menu);
        request.setAttribute("audit.detail", "创建导航项 " + saved.getLabel());
        return saved;
    }

    @PreAuthorize("hasAuthority('navigation.manage')")
    @PutMapping("/{id}")
    public NavMenu update(@PathVariable Long id, @RequestBody NavMenu menu, HttpServletRequest request) {
        NavMenu saved = navMenuService.update(id, menu);
        request.setAttribute("audit.detail", "更新导航项 " + saved.getLabel());
        return saved;
    }

    @PreAuthorize("hasAuthority('navigation.manage')")
    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        navMenuService.deleteMenu(id);
        request.setAttribute("audit.detail", "删除导航项 " + id);
    }
}
