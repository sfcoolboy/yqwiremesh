package com.yqmetals.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.yqmetals.entity.AuditLog;
import com.yqmetals.entity.Role;
import com.yqmetals.entity.User;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.RoleService;
import com.yqmetals.service.UserService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/audit-logs")
@PreAuthorize("hasAuthority('audit.view')")
public class AuditLogController {

    private final AuditLogService auditLogService;
    private final UserService userService;
    private final RoleService roleService;

    public AuditLogController(AuditLogService auditLogService,
                              UserService userService,
                              RoleService roleService) {
        this.auditLogService = auditLogService;
        this.userService = userService;
        this.roleService = roleService;
    }

    @GetMapping
    public IPage<AuditLog> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String action,
            Authentication authentication) {
        String scope = currentAuditScope(authentication);
        if ("NONE".equals(scope)) {
            return new Page<>(page, size);
        }
        String effectiveUsername = username;
        if (!"ALL".equals(scope)) {
            // 仅本人：忽略前端传入的用户名，强制只能看当前登录人。
            effectiveUsername = authentication == null ? null : authentication.getName();
        }
        return auditLogService.queryPage(page, size, effectiveUsername, action);
    }

    private String currentAuditScope(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return "NONE";
        }
        User user = userService.findByUsername(authentication.getName()).orElse(null);
        if (user == null) {
            return "NONE";
        }
        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
        if (role == null) {
            return "NONE";
        }
        return roleService.findDataScopes(role.getId()).getOrDefault("audit", "SELF");
    }
}
