package com.yqmetals.dto;

import com.yqmetals.entity.DocumentLibrary;
import lombok.Data;

@Data
public class DocumentDetail {
    private DocumentLibrary document;
    private String content;

    public DocumentDetail(DocumentLibrary document, String content) {
        this.document = document;
        this.content = content;
    }
}
