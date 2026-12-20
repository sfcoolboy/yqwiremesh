package com.yqmetals.controller;

import com.yqmetals.dto.NavGroupDetail;
import com.yqmetals.dto.NavMenuView;
import com.yqmetals.service.NavGroupService;
import com.yqmetals.service.NavMenuService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/public")
public class PublicNavigationController {

    private final NavMenuService navMenuService;
    private final NavGroupService navGroupService;

    public PublicNavigationController(NavMenuService navMenuService, NavGroupService navGroupService) {
        this.navMenuService = navMenuService;
        this.navGroupService = navGroupService;
    }

    @GetMapping("/navigation")
    public List<NavMenuView> navigation() {
        return navMenuService.publicTree();
    }

    @GetMapping("/nav-groups/{slug}")
    public NavGroupDetail group(@PathVariable String slug) {
        return navMenuService.groupDetail(slug);
    }

    @GetMapping("/nav-groups")
    public List<com.yqmetals.entity.NavGroup> groups() {
        return navGroupService.listActive();
    }
}
