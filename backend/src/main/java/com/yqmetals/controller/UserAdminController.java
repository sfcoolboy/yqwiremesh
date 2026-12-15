package com.yqmetals.controller;

import com.yqmetals.dto.RoleOption;
import com.yqmetals.entity.Role;
import com.yqmetals.entity.User;
import com.yqmetals.security.JwtAuthenticationFilter;
import com.yqmetals.service.RoleService;
import com.yqmetals.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasAuthority('user.view')")
public class UserAdminController {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final String SUPER_ADMIN = "SUPER_ADMIN";

    private final UserService userService;
    private final RoleService roleService;

    public UserAdminController(UserService userService, RoleService roleService) {
        this.userService = userService;
        this.roleService = roleService;
    }

    @GetMapping
    public List<User> list() {
        List<User> users = userService.findAllActive();
        List<User> result = new ArrayList<>();
        for (User user : users) {
            result.add(enrich(user));
        }
        return result;
    }

    @GetMapping("/role-options")
    public List<RoleOption> roleOptions() {
        List<RoleOption> options = new ArrayList<>();
        for (Role role : roleService.findAllActive()) {
            RoleOption option = new RoleOption();
            option.setId(role.getId());
            option.setRoleCode(role.getRoleCode());
            option.setRoleName(role.getRoleName());
            option.setRequireWorkEmail(
                    roleService.findModuleCapability(role.getId(), "inquiry").getRequireWorkEmail());
            options.add(option);
        }
        return options;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('user.manage')")
    public ResponseEntity<?> create(@Valid @RequestBody CreateUserReq req) {
        Role role = resolveRole(req.roleId(), req.role());
        if (role == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "用户角色无效"));
        }
        String workEmail = normalize(req.workEmail());
        String validationError = validateWorkEmail(role, workEmail);
        if (validationError != null) {
            return ResponseEntity.badRequest().body(Map.of("error", validationError));
        }
        User user = userService.register(req.username(), req.password(), req.displayName(),
                normalize(req.employeeNumber()), workEmail, role.getRoleCode(), role.getId(), req.active());
        return ResponseEntity.ok(Map.of("id", user.getId(), "username", user.getUsername()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('user.manage')")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody User u) {
        User existing = userService.getById(id);
        if (existing == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "用户不存在"));
        }

        Role existingRole = roleService.getEffectiveRole(existing.getRoleId(), existing.getRole());
        Role targetRole = existingRole;
        if (u.getRoleId() != null || (u.getRole() != null && !u.getRole().isBlank())) {
            targetRole = resolveRole(u.getRoleId(), u.getRole());
            if (targetRole == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "用户角色无效"));
            }
        }

        boolean roleChanged = existingRole == null
                || !existingRole.getId().equals(targetRole.getId());
        if (roleChanged && existingRole != null && SUPER_ADMIN.equals(existingRole.getRoleCode())
                && !SUPER_ADMIN.equals(targetRole.getRoleCode())
                && roleService.countUsersByCode(SUPER_ADMIN) <= 1) {
            return ResponseEntity.badRequest().body(Map.of("error", "必须保留至少一个超级管理员"));
        }

        String effectiveWorkEmail = u.getWorkEmail() != null ? normalize(u.getWorkEmail()) : existing.getWorkEmail();
        String validationError = validateWorkEmail(targetRole, effectiveWorkEmail);
        if (validationError != null) {
            return ResponseEntity.badRequest().body(Map.of("error", validationError));
        }

        u.setId(id);
        if (u.getWorkEmail() != null) {
            u.setWorkEmail(normalize(u.getWorkEmail()));
        }
        if (targetRole != null) {
            u.setRoleId(targetRole.getId());
            u.setRole(targetRole.getRoleCode());
        }
        userService.updateUser(u);

        boolean deactivated = Boolean.FALSE.equals(u.getActive()) && Boolean.TRUE.equals(existing.getActive());
        if (roleChanged || deactivated || (u.getPassword() != null && !u.getPassword().isBlank())) {
            userService.bumpTokenVersion(id);
        }
        return ResponseEntity.ok(enrich(userService.getById(id)));
    }

    @PutMapping("/{id}/password")
    @PreAuthorize("hasAuthority('user.manage')")
    public ResponseEntity<?> resetPassword(@PathVariable("id") Long id, @RequestBody Map<String, String> body) {
        String password = body.get("password");
        if (password == null || password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Password must be at least 6 characters"));
        }
        userService.resetPassword(id, password);
        return ResponseEntity.ok(Map.of("message", "Password reset"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('user.manage')")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        User target = userService.getById(id);
        if (target == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "用户不存在"));
        }
        Role role = roleService.getEffectiveRole(target.getRoleId(), target.getRole());
        if (role != null && SUPER_ADMIN.equals(role.getRoleCode())
                && roleService.countUsersByCode(SUPER_ADMIN) <= 1) {
            return ResponseEntity.badRequest().body(Map.of("error", "必须保留至少一个超级管理员"));
        }
        if (target.getUsername() != null && target.getUsername().equals(JwtAuthenticationFilter.currentUsername())) {
            return ResponseEntity.badRequest().body(Map.of("error", "不能删除当前登录账号"));
        }
        userService.deletePhysically(id);
        return ResponseEntity.ok(Map.of("message", "已删除"));
    }

    private Role resolveRole(Long roleId, String roleCode) {
        Role role;
        if (roleId != null) {
            role = roleService.getById(roleId);
        } else if (roleCode != null && !roleCode.isBlank()) {
            role = roleService.findByCode(roleCode).orElse(null);
        } else {
            return null;
        }
        if (role == null || !Boolean.TRUE.equals(role.getActive())) {
            return null;
        }
        return role;
    }

    private User enrich(User user) {
        if (user == null) return null;
        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
        if (role != null) {
            user.setRole(role.getRoleCode());
            user.setRoleId(role.getId());
            user.setRoleName(role.getRoleName());
            user.setRoleAssignable(
                    roleService.findModuleCapability(role.getId(), "inquiry").getAssignable());
            user.setRoleRequireWorkEmail(
                    roleService.findModuleCapability(role.getId(), "inquiry").getRequireWorkEmail());
        }
        return user;
    }

    private String validateWorkEmail(Role role, String workEmail) {
        if (roleService.isWorkEmailRequired(role.getId()) && (workEmail == null || workEmail.isBlank())) {
            return "该角色必须填写工作邮箱";
        }
        if (workEmail != null && !workEmail.isBlank() && !EMAIL_PATTERN.matcher(workEmail).matches()) {
            return "工作邮箱格式不正确";
        }
        return null;
    }

    private String normalize(String value) {
        return value == null ? null : value.trim();
    }

    public record CreateUserReq(
            @NotBlank String username,
            @NotBlank String password,
            @NotBlank String displayName,
            String employeeNumber,
            String workEmail,
            String role,
            Long roleId,
            Boolean active
    ) {}
}
