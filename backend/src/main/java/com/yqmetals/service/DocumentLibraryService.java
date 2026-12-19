package com.yqmetals.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.dto.DocumentCreateRequest;
import com.yqmetals.dto.DocumentDetail;
import com.yqmetals.dto.DocumentDownloadPackage;
import com.yqmetals.entity.DocumentLibrary;

import java.io.IOException;
import java.util.List;
import java.util.Set;

public interface DocumentLibraryService extends IService<DocumentLibrary> {

    IPage<DocumentLibrary> pageList(String keyword, int page, int size);

    DocumentLibrary createDocument(DocumentCreateRequest request) throws IOException;

    DocumentDetail getDetail(Long id) throws IOException;

    DocumentDownloadPackage prepareDownload(Long id) throws IOException;

    void deleteDocument(Long id) throws IOException;

    String readContent(DocumentLibrary document) throws IOException;

    List<DocumentLibrary> listAll();

    Set<String> listDocImageFilenames();

    void removeImageRecord(String filename);
}
