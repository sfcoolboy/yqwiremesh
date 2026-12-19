package com.yqmetals.dto;

public class DocumentDownloadImage {

    private final String entryPath;
    private final String sourcePath;
    private final String storedFilename;

    public DocumentDownloadImage(String entryPath, String sourcePath, String storedFilename) {
        this.entryPath = entryPath;
        this.sourcePath = sourcePath;
        this.storedFilename = storedFilename;
    }

    public String getEntryPath() {
        return entryPath;
    }

    public String getSourcePath() {
        return sourcePath;
    }

    public String getStoredFilename() {
        return storedFilename;
    }
}
