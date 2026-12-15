package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.dto.RoleDetail;
import com.yqmetals.dto.RoleRequest;
import com.yqmetals.entity.Permission;
import com.yqmetals.entity.Role;
import com.yqmetals.entity.RoleDataScope;
import com.yqmetals.entity.RolePermission;
import com.yqmetals.entity.User;
import com.yqmetals.mapper.PermissionMapper;
import com.yqmetals.mapper.RoleDataScopeMapper;
import com.yqmetals.mapper.RoleMapper;
import com.yqmetals.mapper.RolePermissionMapper;
import com.yqmetals.mapper.UserMapper;
import com.yqmetals.service.RoleService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class RoleServiceImpl extends ServiceImpl<RoleMapper, Role> implements RoleService {

    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z][A-Z0-9_]{1,49}$");
    private static final Set<String> SCOPE_CODES =
            Set.of("ALL", "ASSIGNED", "OWN", "OWN_OR_ASSIGNED", "NONE");
    private static final Set<String> SCOPE_MODULES = Set.of("inquiry");
    private static final List<String> PROTECTED_PERMISSIONS = List.of("role.view", "role.manage");

    private final RoleDataScopeMapper roleDataScopeMapper;
    private final RolePermissionMapper rolePermissionMapper;
    private final PermissionMapper permissionMapper;
    private final UserMapper userMapper;

    public RoleServiceImpl(RoleDataScopeMapper roleDataScopeMapper,
                           RolePermissionMapper rolePermissionMapper,
                           PermissionMapper permissionMapper,
                           UserMapper userMapper) {
        this.roleDataScopeMapper = roleDataScopeMapper;
        this.rolePermissionMapper = rolePermissionMapper;
        this.permissionMapper = permissionMapper;
        this.userMapper = userMapper;
    }

    @Override
    public Optional<Role> findByCode(String roleCode) {
        if (roleCode == null || roleCode.isBlank()) return Optional.empty();
        return getOneOpt(new LambdaQueryWrapper<Role>()
                .eq(Role::getRoleCode, roleCode.trim().toUpperCase())
                .eq(Role::getActive, true));
    }

    @Override
    public List<Role> findAllActive() {
        return list(new LambdaQueryWrapper<Role>()
                .eq(Role::getActive, true)
                .orderByAsc(Role::getSort)
                .orderByAsc(Role::getId));
    }

    @Override
    public List<Role> findAll() {
        return list(new LambdaQueryWrapper<Role>()
                .orderByAsc(Role::getSort)
                .orderByAsc(Role::getId));
    }

    @Override
    public List<Role> findAssignableRoles() {
        return list(new LambdaQueryWrapper<Role>()
                .eq(Role::getActive, true)
                .eq(Role::getAssignable, true)
                .orderByAsc(Role::getSort)
                .orderByAsc(Role::getId));
    }

    @Override
    public List<String> findPermissionCodes(Long roleId) {
        if (roleId == null) return List.of();
        return baseMapper.findPermissionCodes(roleId);
    }

    @Override
    public Map<String, String> findDataScopes(Long roleId) {
        Map<String, String> scopes = new LinkedHashMap<>();
        if (roleId == null) return scopes;
        List<RoleDataScope> rows = roleDataScopeMapper.selectList(
                new LambdaQueryWrapper<RoleDataScope>()
                        .eq(RoleDataScope::getRoleId, roleId)
                        .orderByAsc(RoleDataScope::getModuleCode));
        for (RoleDataScope row : rows) {
            scopes.put(row.getModuleCode(), row.getScopeCode());
        }
        return scopes;
    }

    @Override
    public List<Permission> listActivePermissions() {
        return permissionMapper.selectList(new LambdaQueryWrapper<Permission>()
                .eq(Permission::getActive, true)
                .orderByAsc(Permission::getSort)
                .orderByAsc(Permission::getId));
    }

    @Override
    public List<RoleDetail> listDetails() {
        List<RoleDetail> details = new ArrayList<>();
        for (Role role : findAll()) {
            details.add(buildDetail(role));
        }
        return details;
    }

    @Override
    public RoleDetail detail(Long roleId) {
        Role role = getById(roleId);
        if (role == null) {
            throw new IllegalArgumentException("角色不存在");
        }
        return buildDetail(role);
    }

    private RoleDetail buildDetail(Role role) {
        RoleDetail detail = new RoleDetail();
        detail.setId(role.getId());
        detail.setRoleCode(role.getRoleCode());
        detail.setRoleName(role.getRoleName());
        detail.setDescription(role.getDescription());
        detail.setSystemRole(role.getSystemRole());
        detail.setAssignable(role.getAssignable());
        detail.setRequireWorkEmail(role.getRequireWorkEmail());
        detail.setActive(role.getActive());
        detail.setSort(role.getSort());
        detail.setPermissions(new ArrayList<>(findPermissionCodes(role.getId())));
        detail.setDataScopes(findDataScopes(role.getId()));
        detail.setUserCount(countUsers(role.getId()));
        return detail;
    }

    @Override
    @Transactional
    public Role createRole(RoleRequest request) {
        Role source = null;
        if (request.getCloneFromRoleId() != null) {
            source = getById(request.getCloneFromRoleId());
            if (source == null) {
                throw new IllegalArgumentException("克隆来源角色不存在");
            }
        }
        String name = trim(request.getRoleName());
        if (name == null) {
            throw new IllegalArgumentException("角色名称不能为空");
        }
        String code = trim(request.getRoleCode());
        if (code == null) {
            code = source != null ? nextCloneCode(source.getRoleCode()) : nextCustomCode(name);
        }
        code = code.toUpperCase();
        if (!CODE_PATTERN.matcher(code).matches()) {
            throw new IllegalArgumentException("角色编码只能包含大写字母、数字和下划线，且以字母开头");
        }
        if (getOneOpt(new LambdaQueryWrapper<Role>().eq(Role::getRoleCode, code)).isPresent()) {
            throw new IllegalArgumentException("角色编码已存在");
        }

        Role role = new Role();
        role.setRoleCode(code);
        role.setRoleName(name);
        role.setDescription(trim(request.getDescription()));
        role.setSystemRole(false);
        role.setAssignable(Boolean.TRUE.equals(request.getAssignable()));
        role.setRequireWorkEmail(Boolean.TRUE.equals(request.getRequireWorkEmail()));
        role.setActive(request.getActive() == null || request.getActive());
        role.setSort(request.getSort() != null ? request.getSort() : nextSort());
        save(role);

        Set<String> permissions = new LinkedHashSet<>();
        if (request.getPermissions() != null && !request.getPermissions().isEmpty()) {
            permissions.addAll(request.getPermissions());
        } else if (source != null) {
            permissions.addAll(findPermissionCodes(source.getId()));
        }
        savePermissions(role.getId(), permissions);

        Map<String, String> scopes = new LinkedHashMap<>();
        if (request.getDataScopes() != null && !request.getDataScopes().isEmpty()) {
            scopes.putAll(request.getDataScopes());
        } else if (source != null) {
            scopes.putAll(findDataScopes(source.getId()));
        }
        saveDataScopes(role.getId(), scopes);
        return role;
    }

    private String nextCloneCode(String sourceCode) {
        for (int i = 1; i < 100; i++) {
            String candidate = sourceCode + "_COPY" + (i == 1 ? "" : i);
            if (getOneOpt(new LambdaQueryWrapper<Role>().eq(Role::getRoleCode, candidate)).isEmpty()) {
                return candidate;
            }
        }
        throw new IllegalArgumentException("无法生成角色编码，请手动填写");
    }

    private String nextCustomCode(String name) {
        String base = "ROLE_" + System.currentTimeMillis();
        if (!CODE_PATTERN.matcher(base).matches()) {
            throw new IllegalArgumentException("请手动填写角色编码");
        }
        return base;
    }

    private int nextSort() {
        return findAll().stream()
                .map(Role::getSort)
                .filter(s -> s != null)
                .max(Integer::compareTo)
                .orElse(0) + 1;
    }

    @Override
    @Transactional
    public Role updateRole(Long roleId, RoleRequest request) {
        Role role = getById(roleId);
        if (role == null) {
            throw new IllegalArgumentException("角色不存在");
        }
        String name = trim(request.getRoleName());
        if (name == null) {
            throw new IllegalArgumentException("角色名称不能为空");
        }
        Set<String> permissions;
        if (request.getPermissions() != null) {
            permissions = new LinkedHashSet<>(request.getPermissions());
        } else {
            permissions = new LinkedHashSet<>(findPermissionCodes(roleId));
        }
        validatePermissions(permissions);

        if ("SUPER_ADMIN".equals(role.getRoleCode())) {
            if (request.getActive() != null && !request.getActive()) {
                throw new IllegalArgumentException("超级管理员角色不允许停用");
            }
            if (!permissions.containsAll(PROTECTED_PERMISSIONS)) {
                throw new IllegalArgumentException("超级管理员必须保留角色权限管理权限");
            }
        }

        role.setRoleName(name);
        role.setDescription(trim(request.getDescription()));
        if (request.getAssignable() != null) {
            role.setAssignable(request.getAssignable());
        }
        if (request.getRequireWorkEmail() != null) {
            role.setRequireWorkEmail(request.getRequireWorkEmail());
        }
        if (request.getActive() != null) {
            role.setActive(request.getActive());
        }
        if (request.getSort() != null) {
            role.setSort(request.getSort());
        }
        if (!Boolean.TRUE.equals(role.getSystemRole())) {
            role.setSystemRole(false);
        }
        updateById(role);

        if (request.getPermissions() != null) {
            savePermissions(roleId, permissions);
        }
        if (request.getDataScopes() != null) {
            saveDataScopes(roleId, request.getDataScopes());
        }
        return role;
    }

    @Override
    @Transactional
    public void deleteRole(Long roleId) {
        Role role = getById(roleId);
        if (role == null) {
            throw new IllegalArgumentException("角色不存在");
        }
        if (Boolean.TRUE.equals(role.getSystemRole())) {
            throw new IllegalArgumentException("系统角色不允许删除");
        }
        if (countUsers(roleId) > 0) {
            throw new IllegalArgumentException("该角色下仍有用户，请先迁移用户后再删除");
        }
        rolePermissionMapper.delete(new LambdaQueryWrapper<RolePermission>()
                .eq(RolePermission::getRoleId, roleId));
        roleDataScopeMapper.delete(new LambdaQueryWrapper<RoleDataScope>()
                .eq(RoleDataScope::getRoleId, roleId));
        removeById(roleId);
    }

    private void validatePermissions(Set<String> permissions) {
        if (permissions.isEmpty()) return;
        List<Permission> active = listActivePermissions();
        Set<String> valid = new LinkedHashSet<>();
        for (Permission p : active) {
            valid.add(p.getPermissionCode());
        }
        for (String code : permissions) {
            if (!valid.contains(code)) {
                throw new IllegalArgumentException("权限不存在或已停用：" + code);
            }
        }
    }

    private void savePermissions(Long roleId, Set<String> codes) {
        validatePermissions(codes);
        Map<String, Long> idByCode = new LinkedHashMap<>();
        for (Permission p : listActivePermissions()) {
            idByCode.put(p.getPermissionCode(), p.getId());
        }
        rolePermissionMapper.delete(new LambdaQueryWrapper<RolePermission>()
                .eq(RolePermission::getRoleId, roleId));
        for (String code : codes) {
            Long permissionId = idByCode.get(code);
            if (permissionId == null) continue;
            RolePermission rp = new RolePermission();
            rp.setRoleId(roleId);
            rp.setPermissionId(permissionId);
            rolePermissionMapper.insert(rp);
        }
    }

    private void saveDataScopes(Long roleId, Map<String, String> scopes) {
        roleDataScopeMapper.delete(new LambdaQueryWrapper<RoleDataScope>()
                .eq(RoleDataScope::getRoleId, roleId));
        if (scopes == null) return;
        for (Map.Entry<String, String> entry : scopes.entrySet()) {
            String module = entry.getKey();
            String scope = entry.getValue();
            if (module == null || scope == null || scope.isBlank()) continue;
            if (!SCOPE_MODULES.contains(module)) continue;
            String code = scope.trim().toUpperCase();
            if (!SCOPE_CODES.contains(code)) {
                throw new IllegalArgumentException("数据范围不合法：" + scope);
            }
            RoleDataScope row = new RoleDataScope();
            row.setRoleId(roleId);
            row.setModuleCode(module);
            row.setScopeCode(code);
            roleDataScopeMapper.insert(row);
        }
    }

    @Override
    public Role getEffectiveRole(Long roleId, String fallbackRoleCode) {
        if (roleId != null) {
            Role role = getById(roleId);
            if (role != null && Boolean.TRUE.equals(role.getActive())) {
                return role;
            }
        }
        if (fallbackRoleCode != null && !fallbackRoleCode.isBlank()) {
            return findByCode(fallbackRoleCode).orElse(null);
        }
        return null;
    }

    @Override
    public long countUsers(Long roleId) {
        if (roleId == null) return 0L;
        return userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getRoleId, roleId)
                .eq(User::getDeleted, false));
    }

    @Override
    public long countUsersByCode(String roleCode) {
        if (roleCode == null) return 0L;
        return userMapper.selectCount(new LambdaQueryWrapper<User>()
                .eq(User::getRole, roleCode)
                .eq(User::getDeleted, false));
    }

    private String trim(String value) {
        if (value == null) return null;
        String v = value.trim();
        return v.isEmpty() ? null : v;
    }
}
