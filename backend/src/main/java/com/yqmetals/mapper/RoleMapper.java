package com.yqmetals.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.yqmetals.entity.Role;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface RoleMapper extends BaseMapper<Role> {

    @Select("SELECT p.permission_code FROM sys_role_permission rp " +
            "JOIN sys_permission p ON p.id = rp.permission_id " +
            "WHERE rp.role_id = #{roleId} AND p.active = 1")
    List<String> findPermissionCodes(@Param("roleId") Long roleId);
}
