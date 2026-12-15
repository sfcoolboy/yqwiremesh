package com.yqmetals.dto;

import lombok.Data;

/** 用户管理角色下拉项：工作邮箱要求来自该角色在询单模块上的负责人能力。 */
@Data
public class RoleOption {
    private Long id;
    private String roleCode;
    private String roleName;
    private Boolean requireWorkEmail;
}
