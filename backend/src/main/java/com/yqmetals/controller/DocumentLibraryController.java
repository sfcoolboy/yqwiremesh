package com.yqmetals.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.yqmetals.dto.DocumentCreateRequest;
import com.yqmetals.dto.DocumentDetail;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.DocumentLibraryService;
import jakarta.servlet.http.HttpServletRequest;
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
    private final AuditLogService auditLogService;

    public DocumentLibraryController(DocumentLibraryService documentLibraryService,
                                     AuditLogService auditLogService) {
        this.documentLibraryService = documentLibraryService;
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public IPage<DocumentLibrary> list(@RequestParam(value = "page", defaultValue = "1") int page,
                                       @RequestParam(value = "size", defaultValue = "20") int size,
                                       @RequestParam(value = "keyword", required = false) String keyword) {
        return documentLibraryService.pageList(keyword, page, size);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('docs.create')")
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
    @PreAuthorize("hasAuthority('docs.delete')")
    public ResponseEntity<?> delete(@PathVariable("id") Long id, HttpServletRequest request) {
        DocumentLibrary document = documentLibraryService.getById(id);
        String label = "删除资料 No." + formatSeqNo(document == null ? null : document.getSeqNo())
                + (document == null || document.getFileName() == null ? "" : "「" + document.getFileName() + "」");
        try {
            documentLibraryService.deleteDocument(id);
            recordAudit(request, id, label, true);
            return ResponseEntity.ok(Map.of("message", "已删除"));
        } catch (IllegalArgumentException e) {
            recordAudit(request, id, label + "（失败）：" + e.getMessage(), false);
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            recordAudit(request, id, label + "（失败）：" + e.getMessage(), false);
            return ResponseEntity.internalServerError().body(Map.of("error", "删除资料失败：" + e.getMessage()));
        }
    }

    private void recordAudit(HttpServletRequest request, Long id, String detail, boolean success) {
        try {
            auditLogService.record(getUsername(), "删除资料", "doc:" + id, detail,
                    AuditLogInterceptor.clientIp(request), request.getHeader("User-Agent"), success);
        } catch (Exception ignored) {
            // 审计失败不影响业务结果
        }
    }

    private String getUsername() {
        try {
            org.springframework.security.core.Authentication auth =
                    org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
                return auth.getName();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private static String formatSeqNo(Integer seqNo) {
        return seqNo == null ? "---" : String.format("%03d", seqNo);
    }
}
