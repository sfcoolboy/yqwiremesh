package com.yqmetals.controller;

import com.yqmetals.entity.Role;
import com.yqmetals.entity.User;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.security.JwtUtils;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.RoleService;
import com.yqmetals.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserService userService;
    private final RoleService roleService;
    private final JwtUtils jwtUtils;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public AuthController(UserService userService, RoleService roleService, JwtUtils jwtUtils,
                          PasswordEncoder passwordEncoder, AuditLogService auditLogService) {
        this.userService = userService;
        this.roleService = roleService;
        this.jwtUtils = jwtUtils;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req, HttpServletRequest request) {
        User user = userService.findByUsername(req.username())
                .filter(u -> Boolean.TRUE.equals(u.getActive()) && !Boolean.TRUE.equals(u.getDeleted()))
                .orElse(null);
        if (user == null) {
            recordLogin(req.username(), "登录失败：用户名不存在或已停用", request, false);
            return ResponseEntity.status(401).body(Map.of("error", "Invalid credentials"));
        }
        boolean matches = passwordEncoder.matches(req.password(), user.getPassword());
        if (!matches) {
            recordLogin(req.username(), "登录失败：密码错误", request, false);
            return ResponseEntity.status(401).body(Map.of("error", "Invalid credentials"));
        }
        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
        if (role == null) {
            recordLogin(user.getUsername(), "登录失败：账号未配置有效角色", request, false);
            return ResponseEntity.status(401).body(Map.of("error", "账号未配置有效角色，请联系管理员"));
        }
        String token = jwtUtils.generateToken(user.getUsername(), role.getRoleCode(),
                user.getId(), user.getTokenVersion());
        recordLogin(user.getUsername(), "登录成功", request, true);
        return ResponseEntity.ok(Map.of(
                "token", token,
                "user", buildUserPayload(user, role)
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(401).body(Map.of("error", "未登录"));
        }
        User user = userService.findByUsername(authentication.getName()).orElse(null);
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("error", "用户不存在"));
        }
        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
        if (role == null) {
            return ResponseEntity.status(401).body(Map.of("error", "账号未配置有效角色"));
        }
        return ResponseEntity.ok(buildUserPayload(user, role));
    }

    private Map<String, Object> buildUserPayload(User user, Role role) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", user.getId());
        payload.put("username", user.getUsername());
        payload.put("displayName", user.getDisplayName());
        payload.put("role", role.getRoleCode());
        payload.put("roleId", role.getId());
        payload.put("roleName", role.getRoleName());
        payload.put("permissions", roleService.findPermissionCodes(role.getId()));
        payload.put("dataScopes", roleService.findDataScopes(role.getId()));
        payload.put("superAdmin", "SUPER_ADMIN".equals(role.getRoleCode()));
        return payload;
    }

    private void recordLogin(String username, String detail, HttpServletRequest request, boolean success) {
        try {
            auditLogService.record(username, "登录", "admin-login", detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), success);
        } catch (Exception ignored) {
            // Never block login because of audit logging.
        }
    }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
}
