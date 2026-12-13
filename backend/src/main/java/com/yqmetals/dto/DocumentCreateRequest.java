package com.yqmetals.dto;

import lombok.Data;

import java.util.List;

@Data
public class DocumentCreateRequest {
    private String fileName;
    private String content;
    private List<DocumentImageRef> images;
}
