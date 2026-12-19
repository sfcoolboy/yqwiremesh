package com.yqmetals.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.yqmetals.dto.DocumentCreateRequest;
import com.yqmetals.dto.DocumentDetail;
import com.yqmetals.dto.DocumentDownloadImage;
import com.yqmetals.dto.DocumentDownloadPackage;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.DocumentLibraryService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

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

    @GetMapping("/{id}/download")
    @PreAuthorize("hasAuthority('docs.download')")
    public ResponseEntity<?> download(@PathVariable("id") Long id,
                                      jakarta.servlet.http.HttpServletResponse response) {
        try {
            DocumentDownloadPackage pkg = documentLibraryService.prepareDownload(id);
            if (!pkg.getMissingImages().isEmpty()) {
                return ResponseEntity.status(409).body(Map.of(
                        "error", missingMessage(pkg.getMissingImages()),
                        "missingImages", pkg.getMissingImages()));
            }
            HttpHeaders headers = new HttpHeaders();
            headers.setCacheControl("no-store");
            headers.add("X-Content-Type-Options", "nosniff");

            if (pkg.getImages().isEmpty()) {
                headers.setContentType(new MediaType("text", "markdown", StandardCharsets.UTF_8));
                headers.add(HttpHeaders.CONTENT_DISPOSITION, contentDisposition(pkg.getFileName(), false));
                return new ResponseEntity<>(pkg.getMarkdownContent().getBytes(StandardCharsets.UTF_8),
                        headers, HttpStatus.OK);
            }

            response.setStatus(HttpStatus.OK.value());
            response.setContentType("application/zip");
            response.setHeader(HttpHeaders.CONTENT_DISPOSITION, contentDisposition(pkg.getFileName(), true));
            response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
            response.setHeader("X-Content-Type-Options", "nosniff");
            byte[] markdownBytes = pkg.getMarkdownContent().getBytes(StandardCharsets.UTF_8);
            try (ZipOutputStream zip =
                         new ZipOutputStream(new BufferedOutputStream(response.getOutputStream()), StandardCharsets.UTF_8)) {
                zip.putNextEntry(new ZipEntry(pkg.getFileName()));
                zip.write(markdownBytes);
                zip.closeEntry();
                for (DocumentDownloadImage image : pkg.getImages()) {
                    zip.putNextEntry(new ZipEntry(image.getEntryPath()));
                    Files.copy(Paths.get(image.getSourcePath()), zip);
                    zip.closeEntry();
                }
            }
            return null;
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "下载资料失败：" + e.getMessage()));
        }
    }

    private static String missingMessage(List<String> missingImages) {
        int total = missingImages.size();
        List<String> shown = total > 5 ? missingImages.subList(0, 5) : missingImages;
        String joined = String.join("、", shown);
        return total > 5
                ? "以下图片缺失，无法下载：" + joined + " 等 " + total + " 个文件"
                : "以下图片缺失，无法下载：" + joined;
    }

    private static String contentDisposition(String fileName, boolean zipped) {
        String outputName = fileName == null ? "document.md" : fileName;
        if (zipped) {
            String baseName = outputName.toLowerCase().endsWith(".md")
                    ? outputName.substring(0, outputName.length() - 3)
                    : outputName;
            outputName = baseName + ".zip";
        }
        String ascii = outputName.replaceAll("[\\r\\n\"]", "_").replaceAll("[^\\x20-\\x7E]", "_");
        return "attachment; filename=\"" + ascii + "\"; filename*=UTF-8''" + rfc5987Encode(outputName);
    }

    private static String rfc5987Encode(String value) {
        StringBuilder result = new StringBuilder();
        for (byte raw : value.getBytes(StandardCharsets.UTF_8)) {
            int current = raw & 0xFF;
            boolean safe = (current >= 'A' && current <= 'Z')
                    || (current >= 'a' && current <= 'z')
                    || (current >= '0' && current <= '9')
                    || current == '-' || current == '.' || current == '_' || current == '~';
            if (safe) {
                result.append((char) current);
            } else {
                result.append('%').append(String.format("%02X", current));
            }
        }
        return result.toString();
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
