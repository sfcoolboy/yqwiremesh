package com.yqmetals.dto;

import lombok.Data;

/**
 * 资料库图片引用：originalPath 为 Markdown 中的相对路径，url 为图片上传接口返回的站内地址。
 */
@Data
public class DocumentImageRef {
    private String originalPath;
    private String url;
}
