package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDateTime;

@Data
@TableName("sys_user")
public class User {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String username;
    /** 只允许反序列化（编辑时可选改密码），永不回传到前端。 */
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    private String password;
    private String displayName;
    private String employeeNumber;
    private String workEmail;
    /** 兼容字段：保留角色码，便于历史数据与旧 token 回退。 */
    private String role;
    private Long roleId;
    @JsonIgnore
    private Integer tokenVersion;
    private Boolean active;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
    private Boolean deleted;

    /** 非持久化字段：列表/详情展示用的角色名与角色属性。 */
    @TableField(exist = false)
    private String roleName;
    @TableField(exist = false)
    private Boolean roleAssignable;
    @TableField(exist = false)
    private Boolean roleRequireWorkEmail;
}
