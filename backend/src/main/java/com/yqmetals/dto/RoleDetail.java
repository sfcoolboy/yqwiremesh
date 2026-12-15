package com.yqmetals.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
public class RoleDetail {
    private Long id;
    private String roleCode;
    private String roleName;
    private String description;
    private Boolean systemRole;
    private Boolean assignable;
    private Boolean requireWorkEmail;
    private Boolean active;
    private Integer sort;
    private List<String> permissions = new ArrayList<>();
    private Map<String, String> dataScopes = new LinkedHashMap<>();
    /** 按模块的负责人能力（当前仅询单模块注册）。 */
    private List<ModuleCapability> moduleCapabilities = new ArrayList<>();
    private Long userCount = 0L;
}
