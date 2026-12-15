package com.yqmetals.dto;

import lombok.Data;

/** 角色在某模块上的负责人能力。 */
@Data
public class ModuleCapability {
    private String moduleCode;
    private Boolean assignable;
    private Boolean requireWorkEmail;
}
