package com.yqmetals.controller;

import com.yqmetals.dto.RoleDetail;
import com.yqmetals.dto.RoleRequest;
import com.yqmetals.entity.DataModule;
import com.yqmetals.entity.Permission;
import com.yqmetals.entity.Role;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.security.JwtAuthenticationFilter;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.RoleService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/roles")
@PreAuthorize("hasAuthority('role.view')")
public class RoleController {

    private final RoleService roleService;
    private final AuditLogService auditLogService;

    public RoleController(RoleService roleService, AuditLogService auditLogService) {
        this.roleService = roleService;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public List<RoleDetail> list() {
        return roleService.listDetails();
    }

    @GetMapping("/permissions")
    public List<Permission> permissions() {
        return roleService.listActivePermissions();
    }

    /** 已注册的数据模块（角色页矩阵数据源）。 */
    @GetMapping("/modules")
    public List<DataModule> modules() {
        return roleService.listDataModules();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> detail(@PathVariable("id") Long id) {
        try {
            return ResponseEntity.ok(roleService.detail(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping
    @PreAuthorize("hasAuthority('role.manage')")
    public ResponseEntity<?> create(@RequestBody RoleRequest request, HttpServletRequest httpRequest) {
        try {
            Role role = roleService.createRole(request);
            record(httpRequest, "创建角色", role.getId(),
                    "创建角色「" + role.getRoleName() + "」(" + role.getRoleCode() + ")");
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", role.getId());
            result.put("roleCode", role.getRoleCode());
            result.put("roleName", role.getRoleName());
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('role.manage')")
    public ResponseEntity<?> update(@PathVariable("id") Long id, @RequestBody RoleRequest request,
                                    HttpServletRequest httpRequest) {
        try {
            Role role = roleService.updateRole(id, request);
            record(httpRequest, "更新角色", id,
                    "更新角色「" + role.getRoleName() + "」(" + role.getRoleCode() + ")的权限或数据范围");
            return ResponseEntity.ok(roleService.detail(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('role.manage')")
    public ResponseEntity<?> delete(@PathVariable("id") Long id, HttpServletRequest httpRequest) {
        try {
            Role role = roleService.getById(id);
            roleService.deleteRole(id);
            record(httpRequest, "删除角色", id,
                    "删除角色「" + (role != null ? role.getRoleName() : String.valueOf(id)) + "」");
            return ResponseEntity.ok(Map.of("message", "已删除"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    private void record(HttpServletRequest request, String action, Long roleId, String detail) {
        try {
            String username = JwtAuthenticationFilter.currentUsername();
            auditLogService.record(username, action, "role:" + roleId, detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), true);
        } catch (Exception ignored) {
            // 审计日志失败不影响业务。
        }
    }
}
