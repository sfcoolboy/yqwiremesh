package com.yqmetals.dto;

import java.util.ArrayList;
import java.util.List;

public class DocumentDownloadPackage {

    private final Long documentId;
    private final String fileName;
    private final Integer seqNo;
    private String markdownContent;
    private final List<DocumentDownloadImage> images = new ArrayList<>();
    private final List<String> missingImages = new ArrayList<>();

    public DocumentDownloadPackage(Long documentId, String fileName, Integer seqNo, String markdownContent) {
        this.documentId = documentId;
        this.fileName = fileName;
        this.seqNo = seqNo;
        this.markdownContent = markdownContent;
    }

    public Long getDocumentId() {
        return documentId;
    }

    public String getFileName() {
        return fileName;
    }

    public Integer getSeqNo() {
        return seqNo;
    }

    public String getMarkdownContent() {
        return markdownContent;
    }

    public void setMarkdownContent(String markdownContent) {
        this.markdownContent = markdownContent;
    }

    public List<DocumentDownloadImage> getImages() {
        return images;
    }

    public List<String> getMissingImages() {
        return missingImages;
    }
}
