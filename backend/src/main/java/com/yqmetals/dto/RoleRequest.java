package com.yqmetals.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
public class RoleRequest {
    private String roleCode;
    private String roleName;
    private String description;
    private Boolean assignable;
    private Boolean requireWorkEmail;
    private Boolean active;
    private Integer sort;
    /** 克隆来源角色 ID，创建时可选。 */
    private Long cloneFromRoleId;
    private List<String> permissions = new ArrayList<>();
    private Map<String, String> dataScopes = new LinkedHashMap<>();
    /** 按模块的负责人能力；null 表示更新时不改动。 */
    private List<ModuleCapability> moduleCapabilities;
}
