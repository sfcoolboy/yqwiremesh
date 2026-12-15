package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.dto.DocumentCreateRequest;
import com.yqmetals.dto.DocumentDetail;
import com.yqmetals.dto.DocumentImageRef;
import com.yqmetals.entity.DocumentImage;
import com.yqmetals.entity.DocumentLibrary;
import com.yqmetals.mapper.DocumentImageMapper;
import com.yqmetals.mapper.DocumentLibraryMapper;
import com.yqmetals.mapper.DocumentSequenceMapper;
import com.yqmetals.service.DocumentLibraryService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
public class DocumentLibraryServiceImpl extends ServiceImpl<DocumentLibraryMapper, DocumentLibrary>
        implements DocumentLibraryService {

    private static final long MAX_MARKDOWN_SIZE = 5L * 1024 * 1024;

    @Value("${app.upload.dir:./uploads}")
    private String uploadDir;

    private final DocumentImageMapper documentImageMapper;
    private final DocumentSequenceMapper documentSequenceMapper;

    public DocumentLibraryServiceImpl(DocumentImageMapper documentImageMapper,
                                      DocumentSequenceMapper documentSequenceMapper) {
        this.documentImageMapper = documentImageMapper;
        this.documentSequenceMapper = documentSequenceMapper;
    }

    @Override
    public IPage<DocumentLibrary> pageList(String keyword, int page, int size) {
        Page<DocumentLibrary> p = new Page<>(Math.max(1, page), Math.min(100, Math.max(1, size)));
        LambdaQueryWrapper<DocumentLibrary> query = new LambdaQueryWrapper<>();
        if (keyword != null && !keyword.trim().isEmpty()) {
            query.like(DocumentLibrary::getFileName, keyword.trim());
        }
        query.orderByDesc(DocumentLibrary::getCreateTime).orderByDesc(DocumentLibrary::getId);
        return page(p, query);
    }

    @Override
    @Transactional
    public DocumentLibrary createDocument(DocumentCreateRequest request) throws IOException {
        if (request == null) {
            throw new IllegalArgumentException("请求内容为空");
        }
        String fileName = request.getFileName() == null ? "" : request.getFileName().trim();
        if (fileName.isEmpty() || fileName.length() > 255
                || fileName.contains("/") || fileName.contains("\\") || fileName.contains("..")) {
            throw new IllegalArgumentException("文件名不合法");
        }
        if (!fileName.toLowerCase().endsWith(".md")) {
            throw new IllegalArgumentException("仅支持 Markdown（.md）文件");
        }
        String content = request.getContent();
        if (content == null || content.trim().isEmpty()) {
            throw new IllegalArgumentException("Markdown 内容为空");
        }
        if (content.getBytes(StandardCharsets.UTF_8).length > MAX_MARKDOWN_SIZE) {
            throw new IllegalArgumentException("Markdown 文件过大，请控制在5MB以内");
        }

        List<DocumentImage> images = new ArrayList<>();
        if (request.getImages() != null) {
            for (DocumentImageRef ref : request.getImages()) {
                if (ref == null) continue;
                String url = normalizeUploadUrl(ref.getUrl());
                if (url == null) continue;
                String originalPath = ref.getOriginalPath() == null ? "" : ref.getOriginalPath().trim();
                if (!originalPath.isEmpty()) {
                    content = rewriteImageLinks(content, originalPath, url);
                }
                DocumentImage image = new DocumentImage();
                image.setFilename(url.substring(url.lastIndexOf('/') + 1));
                image.setOriginalPath(originalPath);
                images.add(image);
            }
        }

        Path base = uploadsBase();
        String uuid = UUID.randomUUID().toString();
        Path docDir = base.resolve("docs").resolve(uuid).normalize();
        if (!docDir.startsWith(base)) {
            throw new IOException("文档路径不合法");
        }
        Files.createDirectories(docDir);
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        Path markdown = docDir.resolve("source.md");
        Files.write(markdown, bytes);

        try {
            DocumentLibrary document = new DocumentLibrary();
            document.setFileName(fileName);
            document.setStoredPath("docs/" + uuid + "/source.md");
            document.setFileSize((long) bytes.length);
            document.setSeqNo(nextSequenceNo());
            save(document);

            for (DocumentImage image : images) {
                image.setDocId(document.getId());
                documentImageMapper.insert(image);
            }
            return document;
        } catch (RuntimeException e) {
            deleteRecursively(docDir);
            throw e;
        }
    }

    @Override
    public DocumentDetail getDetail(Long id) throws IOException {
        DocumentLibrary document = getById(id);
        if (document == null) {
            throw new IllegalArgumentException("资料不存在");
        }
        return new DocumentDetail(document, readContent(document));
    }

    @Override
    public String readContent(DocumentLibrary document) throws IOException {
        Path base = uploadsBase();
        Path target = base.resolve(document.getStoredPath()).normalize();
        if (!target.startsWith(base) || !Files.isRegularFile(target)) {
            throw new IOException("资料文件不存在");
        }
        return Files.readString(target, StandardCharsets.UTF_8);
    }

    @Override
    @Transactional
    public void deleteDocument(Long id) throws IOException {
        DocumentLibrary document = getById(id);
        if (document == null) {
            throw new IllegalArgumentException("资料不存在");
        }
        // 需求20：只删资料本身与图片引用登记；图片文件保留在图片库，仅变为未使用。
        documentImageMapper.delete(new LambdaQueryWrapper<DocumentImage>().eq(DocumentImage::getDocId, id));
        removeById(id);

        Path base = uploadsBase();
        Path docDir = base.resolve(document.getStoredPath()).normalize().getParent();
        if (docDir != null && docDir.startsWith(base)) {
            deleteRecursively(docDir);
        }
    }

    @Override
    public List<DocumentLibrary> listAll() {
        return list(new LambdaQueryWrapper<DocumentLibrary>()
                .orderByDesc(DocumentLibrary::getCreateTime)
                .orderByDesc(DocumentLibrary::getId));
    }

    @Override
    public Set<String> listDocImageFilenames() {
        Set<String> filenames = new HashSet<>();
        for (DocumentImage image : documentImageMapper.selectList(null)) {
            if (image.getFilename() != null) {
                filenames.add(image.getFilename());
            }
        }
        return filenames;
    }

    @Override
    public void removeImageRecord(String filename) {
        if (filename == null || filename.isBlank()) return;
        documentImageMapper.delete(new LambdaQueryWrapper<DocumentImage>()
                .eq(DocumentImage::getFilename, filename));
    }

    /**
     * 只改写 Markdown 图片链接与 HTML img src 中的相对路径，避免误替换正文中的同名文本。
     */
    private String rewriteImageLinks(String content, String originalPath, String url) {
        String normalized = originalPath.replace('\\', '/');
        if (normalized.startsWith("./")) {
            normalized = normalized.substring(2);
        }
        String quoted = Pattern.quote(normalized);
        String safeUrl = Matcher.quoteReplacement(url);
        String result = content.replaceAll(
                "(?i)(\\]\\(\\s*)(?:\\./)?" + quoted + "(\\s*\\))",
                "$1" + safeUrl + "$2");
        return result.replaceAll(
                "(?i)(src\\s*=\\s*[\"'])(?:\\./)?" + quoted + "([\"'])",
                "$1" + safeUrl + "$2");
    }

    private String normalizeUploadUrl(String url) {
        if (url == null) return null;
        String trimmed = url.trim();
        if (!trimmed.startsWith("/uploads/")) return null;
        String filename = trimmed.substring("/uploads/".length());
        if (filename.isEmpty() || filename.contains("/") || filename.contains("\\") || filename.contains("..")) {
            return null;
        }
        return "/uploads/" + filename;
    }

    private Path uploadsBase() {
        return Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    /** 取号必须在 createDocument 的事务内调用：计数表行锁串行化并发上传。 */
    private int nextSequenceNo() {
        if (documentSequenceMapper.increment() != 1) {
            throw new IllegalStateException("资料序号计数器未初始化");
        }
        Integer current = documentSequenceMapper.current();
        if (current == null) {
            throw new IllegalStateException("资料序号计数器未初始化");
        }
        return current;
    }

    private void deleteRecursively(Path dir) throws IOException {
        if (dir == null || !Files.exists(dir)) return;
        try (Stream<Path> paths = Files.walk(dir)) {
            List<Path> all = paths.sorted(Comparator.reverseOrder()).toList();
            for (Path path : all) {
                Files.deleteIfExists(path);
            }
        }
    }
}
