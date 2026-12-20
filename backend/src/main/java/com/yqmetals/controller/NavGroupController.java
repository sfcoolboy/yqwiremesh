package com.yqmetals.controller;

import com.yqmetals.entity.NavGroup;
import com.yqmetals.service.NavGroupService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/nav-groups")
@PreAuthorize("hasAuthority('navigation.view')")
public class NavGroupController {

    private final NavGroupService navGroupService;

    public NavGroupController(NavGroupService navGroupService) {
        this.navGroupService = navGroupService;
    }

    @GetMapping
    public List<NavGroup> list() {
        return navGroupService.listAll();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('navigation.manage')")
    public NavGroup create(@RequestBody NavGroup group, HttpServletRequest request) {
        navGroupService.save(group);
        request.setAttribute("audit.detail", "创建导航分组 " + group.getName());
        return group;
    }

    @PreAuthorize("hasAuthority('navigation.manage')")
    @PutMapping("/{id}")
    public NavGroup update(@PathVariable Long id, @RequestBody NavGroup group, HttpServletRequest request) {
        group.setId(id);
        navGroupService.updateById(group);
        request.setAttribute("audit.detail", "更新导航分组 " + group.getName());
        return group;
    }

    @PreAuthorize("hasAuthority('navigation.manage')")
    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id, HttpServletRequest request) {
        NavGroup existing = navGroupService.getById(id);
        navGroupService.deleteGroup(id);
        request.setAttribute("audit.detail", "删除导航分组 " + (existing != null ? existing.getName() : id));
    }
}
