package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("custom_page")
public class CustomPage {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String title;
    private String slug;
    private String icon;
    private String summary;
    private String contentHtml;
    private String seoTitle;
    private String seoDescription;
    private Integer sort;
    private Boolean showInAboutNav;
    private String status;
    private Boolean deleted;
    private Long navMenuId;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
}
