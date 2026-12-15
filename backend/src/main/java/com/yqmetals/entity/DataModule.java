package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/** 数据权限模块注册表：驱动角色页矩阵与“负责人能力”裁剪。 */
@Data
@TableName("sys_data_module")
public class DataModule {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String moduleCode;
    private String moduleName;
    /** 该模块支持的数据范围码，逗号分隔，如 ALL,ASSIGNED,NONE。 */
    private String scopeOptions;
    /** 是否支持“可作为该模块负责人”。 */
    private Boolean supportAssignee;
    private Integer sort;
    private Boolean active;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
}
