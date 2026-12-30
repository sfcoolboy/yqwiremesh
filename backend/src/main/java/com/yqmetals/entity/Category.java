package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;
import java.time.LocalDateTime;
import java.util.List;

@Data
@TableName("category")
public class Category {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long parentId;
    private Long navGroupId;
    private String type;
    private String nameEn;
    private String slug;
    private Integer sort;
    private String description;
    private String specs;
    private String contentSections;
    private String imageUrl;
    private String processSteps;
    private String packingItems;
    private String installationFaqs;
    private Boolean processEnabled;
    private Boolean packingEnabled;
    private Boolean installationEnabled;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
    private Boolean deleted;
    private String status;
    private LocalDateTime publishedAt;
    @TableField(exist = false)
    private List<Category> children;
}
