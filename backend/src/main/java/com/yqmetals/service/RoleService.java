package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.dto.ModuleCapability;
import com.yqmetals.dto.RoleDetail;
import com.yqmetals.dto.RoleRequest;
import com.yqmetals.entity.DataModule;
import com.yqmetals.entity.Permission;
import com.yqmetals.entity.Role;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface RoleService extends IService<Role> {

    Optional<Role> findByCode(String roleCode);

    List<Role> findAllActive();

    List<Role> findAll();

    /** 已注册且启用的数据模块（角色页矩阵数据源）。 */
    List<DataModule> listDataModules();

    /** 指定模块下可作为负责人的角色。 */
    List<Role> findAssignableRoles(String moduleCode);

    /** 角色的按模块负责人能力；未配置的模块返回 assignable=false。 */
    ModuleCapability findModuleCapability(Long roleId, String moduleCode);

    List<ModuleCapability> findModuleCapabilities(Long roleId);

    /** 角色是否必须填写工作邮箱（按询单模块负责人能力判断）。 */
    boolean isWorkEmailRequired(Long roleId);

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
