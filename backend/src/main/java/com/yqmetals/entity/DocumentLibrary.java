package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 资料库文档：保存用户上传的 Markdown 文件名与落盘路径，正文以文件形式存放在 uploads/docs 下。
 */
@Data
@TableName("document_library")
public class DocumentLibrary {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String fileName;
    private String storedPath;
    private Long fileSize;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
    /** 永久序号：上传时分配，删除不回收、不重排，展示为 No.001。 */
    private Integer seqNo;
}
