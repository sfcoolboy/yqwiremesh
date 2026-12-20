package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
@TableName("nav_menu")
public class NavMenu {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long parentId;
    private String label;
    private String itemType;
    private Long groupId;
    private String linkUrl;
    private String icon;
    private String panelNote;
    private Integer sort;
    private String status;
    private Boolean deleted;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
    @TableField(exist = false)
    private String groupName;
    @TableField(exist = false)
    private String groupSlug;
    @TableField(exist = false)
    private List<NavMenu> children;
}
