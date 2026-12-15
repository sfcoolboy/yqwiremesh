package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.dto.RoleDetail;
import com.yqmetals.dto.RoleRequest;
import com.yqmetals.entity.Permission;
import com.yqmetals.entity.Role;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface RoleService extends IService<Role> {

    Optional<Role> findByCode(String roleCode);

    List<Role> findAllActive();

    List<Role> findAll();

    List<Role> findAssignableRoles();

    List<String> findPermissionCodes(Long roleId);

    Map<String, String> findDataScopes(Long roleId);

    List<Permission> listActivePermissions();

    List<RoleDetail> listDetails();

    RoleDetail detail(Long roleId);

    Role createRole(RoleRequest request);

    Role updateRole(Long roleId, RoleRequest request);

    void deleteRole(Long roleId);

    /** 优先按 role_id 取角色；旧 token/旧数据没有 role_id 时回退到角色码。 */
    Role getEffectiveRole(Long roleId, String fallbackRoleCode);

    long countUsers(Long roleId);

    long countUsersByCode(String roleCode);
}
