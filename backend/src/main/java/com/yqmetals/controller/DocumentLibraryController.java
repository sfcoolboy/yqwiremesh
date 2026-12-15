package com.yqmetals.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.yqmetals.dto.DocumentCreateRequest;
import com.yqmetals.dto.DocumentDetail;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.service.DocumentLibraryService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/docs")
@PreAuthorize("hasAuthority('docs.view')")
public class DocumentLibraryController {

    private final DocumentLibraryService documentLibraryService;

    public DocumentLibraryController(DocumentLibraryService documentLibraryService) {
        this.documentLibraryService = documentLibraryService;
    }

    @GetMapping
    public IPage<DocumentLibrary> list(@RequestParam(value = "page", defaultValue = "1") int page,
                                       @RequestParam(value = "size", defaultValue = "20") int size,
                                       @RequestParam(value = "keyword", required = false) String keyword) {
        return documentLibraryService.pageList(keyword, page, size);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody DocumentCreateRequest request) {
        try {
            DocumentLibrary document = documentLibraryService.createDocument(request);
            return ResponseEntity.ok(document);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "保存资料失败：" + e.getMessage()));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> detail(@PathVariable("id") Long id) {
        try {
            DocumentDetail detail = documentLibraryService.getDetail(id);
            return ResponseEntity.ok(detail);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "读取资料失败：" + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('docs.manage')")
    public ResponseEntity<?> delete(@PathVariable("id") Long id) {
        try {
            documentLibraryService.deleteDocument(id);
            return ResponseEntity.ok(Map.of("message", "已删除"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "删除资料失败：" + e.getMessage()));
        }
    }
}
