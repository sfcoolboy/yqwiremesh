package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/** 角色 × 模块的负责人能力：谁能作为该模块负责人、是否必须填工作邮箱。 */
@Data
@TableName("sys_role_module_capability")
public class RoleModuleCapability {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long roleId;
    private String moduleCode;
    private Boolean assignable;
    private Boolean requireWorkEmail;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
}
