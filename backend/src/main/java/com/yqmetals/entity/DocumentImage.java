package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 资料库图片登记：记录从资料库上传、并被某份文档引用的图片，用于"所有图片"资料库页签与删除保护。
 */
@Data
@TableName("document_image")
public class DocumentImage {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long docId;
    private String filename;
    private String originalPath;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
}
