package com.yqmetals.controller;

import com.yqmetals.entity.Inquiry;
import com.yqmetals.entity.Role;
import com.yqmetals.entity.User;
import com.yqmetals.security.AuditLogInterceptor;
import com.yqmetals.service.AuditLogService;
import com.yqmetals.service.EmailService;
import com.yqmetals.service.InquiryService;
import com.yqmetals.service.RoleService;
import com.yqmetals.service.UserService;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.time.format.DateTimeFormatter;

@RestController
@RequestMapping("/api/inquiries")
public class InquiryController {

    private static final String MODULE_INQUIRY = "inquiry";

    private final InquiryService inquiryService;
    private final UserService userService;
    private final RoleService roleService;
    private final EmailService emailService;
    private final AuditLogService auditLogService;

    public InquiryController(InquiryService inquiryService, UserService userService, RoleService roleService,
                             EmailService emailService, AuditLogService auditLogService) {
        this.inquiryService = inquiryService;
        this.userService = userService;
        this.roleService = roleService;
        this.emailService = emailService;
        this.auditLogService = auditLogService;
    }

    @PostMapping("/public/submit")
    public ResponseEntity<?> submit(@Valid @RequestBody SubmitRequest req, HttpServletRequest request) {
        Inquiry inquiry = new Inquiry();
        inquiry.setName(req.name());
        inquiry.setCompany(req.company());
        inquiry.setCountry(req.country());
        inquiry.setEmail(req.email());
        inquiry.setPhone(req.phone());
        inquiry.setWhatsapp(req.whatsapp());
        inquiry.setWechat(req.wechat());
        inquiry.setCategoryId(req.categoryId());
        inquiry.setInterestedProduct(normalizeOptional(req.interestedProduct()));
        inquiry.setMessage(req.message());
        inquiry.setSource(req.source());
        inquiry.setIp(AuditLogInterceptor.clientIp(request));
        inquiry.setStatus(com.yqmetals.common.enums.InquiryStatus.NEW);
        inquiryService.save(inquiry);
        emailService.sendInquiryNotification("新询单通知 - " + inquiry.getName(), buildInquiryEmailBody(inquiry));
        return ResponseEntity.ok(Map.of("id", inquiry.getId(), "message", "Inquiry submitted"));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('inquiry.view')")
    public IPage<Inquiry> getAll(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String status,
            Authentication auth) {
        Long currentUserId = currentUserId(auth);
        String scope = currentDataScope(currentUserId);
        if ("NONE".equals(scope)) {
            return new Page<>(page, size);
        }
        Long assigneeFilter = "ALL".equals(scope) ? null : currentUserId;
        return inquiryService.queryPage(page, size, keyword, country, status, assigneeFilter);
    }

    @GetMapping("/countries")
    @PreAuthorize("hasAuthority('inquiry.view')")
    public List<String> countries() {
        return inquiryService.listCountries();
    }

    @GetMapping("/mine")
    @PreAuthorize("hasAuthority('inquiry.view')")
    public List<Inquiry> getMyInquiries(Authentication auth) {
        Long currentUserId = currentUserId(auth);
        if (currentUserId == null) {
            return List.of();
        }
        return inquiryService.findByAssigneeId(currentUserId);
    }

    @GetMapping("/assignable-users")
    @PreAuthorize("hasAuthority('inquiry.assign')")
    public List<Map<String, Object>> assignableUsers() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (User user : userService.findAllActive()) {
            if (!Boolean.TRUE.equals(user.getActive())) continue;
            Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
            if (role == null) continue;
            if (!Boolean.TRUE.equals(
                    roleService.findModuleCapability(role.getId(), MODULE_INQUIRY).getAssignable())) continue;
            if (user.getWorkEmail() == null || user.getWorkEmail().isBlank()) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", user.getId());
            item.put("username", user.getUsername());
            item.put("displayName", user.getDisplayName());
            item.put("role", role.getRoleCode());
            item.put("roleName", role.getRoleName());
            result.add(item);
        }
        return result;
    }

    @PutMapping("/{id}/assign")
    @PreAuthorize("hasAuthority('inquiry.assign')")
    public ResponseEntity<?> assign(@PathVariable Long id, @RequestBody Map<String, Long> body,
                                    HttpServletRequest request, Authentication auth) {
        Long assigneeId = body.get("assigneeId");
        Inquiry before = inquiryService.getById(id);
        if (before == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "询单不存在"));
        }
        if (assigneeId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "请选择业务员"));
        }
        User assignee = userService.getById(assigneeId);
        Role assigneeRole = assignee == null
                ? null
                : roleService.getEffectiveRole(assignee.getRoleId(), assignee.getRole());
        if (assignee == null || assigneeRole == null
                || !Boolean.TRUE.equals(assignee.getActive())
                || !Boolean.TRUE.equals(
                        roleService.findModuleCapability(assigneeRole.getId(), MODULE_INQUIRY).getAssignable())) {
            return ResponseEntity.badRequest().body(Map.of("error", "所选业务员不存在或已停用"));
        }
        String workEmail = assignee.getWorkEmail() == null ? "" : assignee.getWorkEmail().trim();
        if (workEmail.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "所选业务员未配置工作邮箱"));
        }
        Long previousAssignee = before.getAssignedTo();

        inquiryService.assign(id, assigneeId);

        String action = previousAssignee == null ? "分配询单" : "重新分配询单";
        String detail;
        if (previousAssignee == null) {
            detail = "分配给 " + displayName(assigneeId);
        } else {
            detail = "从 " + displayName(previousAssignee) + " 重新分配给 " + displayName(assigneeId);
        }
        try {
            auditLogService.record(
                    auth != null ? auth.getName() : null,
                    action,
                    "/api/inquiries/" + id + "/assign",
                    detail,
                    AuditLogInterceptor.clientIp(request),
                    request.getHeader("User-Agent"),
                    true);
        } catch (Exception ignored) {
            // Never block assignment because of audit logging.
        }

        String emailSubject = (previousAssignee == null ? "新询单分配通知 - " : "询单重新分配通知 - ")
                + before.getName();
        boolean emailSent = emailService.sendEmail(workEmail, emailSubject, buildInquiryEmailBody(before));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "Assigned");
        result.put("emailSent", emailSent);
        if (!emailSent) {
            result.put("emailWarning", "请检查 SMTP 密码/授权码和业务员工作邮箱");
        }
        return ResponseEntity.ok(result);
    }

    @GetMapping("/stats")
    @PreAuthorize("hasAnyAuthority('inquiry.view','dashboard.inquiry','dashboard.overview')")
    public Map<String, Object> stats(
            @RequestParam(value = "year", required = false) Integer year,
            Authentication auth) {
        return inquiryService.getYearlyStats(year, scopedAssignee(auth), currentUserId(auth));
    }

    @GetMapping("/stats/source")
    @PreAuthorize("hasAuthority('inquiry.view')")
    public Map<String, Object> sourceStats(Authentication auth) {
        return inquiryService.getSourceStats(scopedAssignee(auth));
    }

    @GetMapping("/stats/current-month")
    @PreAuthorize("hasAnyAuthority('inquiry.view','dashboard.inquiry')")
    public Map<String, Object> currentMonthStats(
            @RequestParam(value = "year", required = false) Integer year,
            @RequestParam(value = "month", required = false) Integer month,
            Authentication auth) {
        return inquiryService.getMonthlyDailyStats(year, month, scopedAssignee(auth));
    }

    @GetMapping("/stats/years")
    @PreAuthorize("hasAnyAuthority('inquiry.view','dashboard.inquiry','dashboard.overview')")
    public List<Integer> availableYears(Authentication auth) {
        return inquiryService.getAvailableYears(scopedAssignee(auth));
    }

    private Long scopedAssignee(Authentication auth) {
        Long userId = currentUserId(auth);
        String scope = currentDataScope(userId);
        if ("ALL".equals(scope)) return null;
        if ("NONE".equals(scope) || userId == null) return Long.MIN_VALUE;
        return userId;
    }

    private Long currentUserId(Authentication auth) {
        if (auth == null || auth.getName() == null) return null;
        return userService.findByUsername(auth.getName()).map(User::getId).orElse(null);
    }

    private String currentDataScope(Long userId) {
        if (userId == null) return "NONE";
        User user = userService.getById(userId);
        if (user == null) return "NONE";
        Role role = roleService.getEffectiveRole(user.getRoleId(), user.getRole());
        if (role == null) return "NONE";
        return roleService.findDataScopes(role.getId())
                .getOrDefault(MODULE_INQUIRY, "NONE");
    }

    private String buildInquiryEmailBody(Inquiry inquiry) {
        return "询单编号：" + value(inquiry.getId())
                + "\n询单日期：" + formatInquiryDate(inquiry)
                + "\n客户姓名：" + value(inquiry.getName())
                + "\n客户所在公司：" + value(inquiry.getCompany())
                + "\n客户邮箱：" + value(inquiry.getEmail())
                + "\n客户电话：" + value(inquiry.getPhone())
                + "\nWhatsApp：" + value(inquiry.getWhatsapp())
                + "\nWeChat：" + value(inquiry.getWechat())
                + "\n客户所在国家/地区：" + value(inquiry.getCountry())
                + "\n客户感兴趣产品：" + value(inquiry.getInterestedProduct())
                + "\n询单内容：" + value(inquiry.getMessage());
    }

    private String formatInquiryDate(Inquiry inquiry) {
        return inquiry.getCreateTime() == null
                ? "—"
                : inquiry.getCreateTime().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"));
    }

    private String value(Object value) {
        return value == null || value.toString().isBlank() ? "—" : value.toString();
    }

    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > 200 ? trimmed.substring(0, 200) : trimmed;
    }

    private String displayName(Long userId) {
        if (userId == null) {
            return "未分配";
        }
        User user = userService.getById(userId);
        if (user == null) {
            return "用户#" + userId;
        }
        return user.getDisplayName() != null && !user.getDisplayName().isBlank()
                ? user.getDisplayName()
                : user.getUsername();
    }

    public record SubmitRequest(
            @NotBlank String name,
            String company,
            String country,
            @NotBlank @Email String email,
            String phone,
            String whatsapp,
            String wechat,
            Long categoryId,
            String interestedProduct,
            @NotBlank String message,
            String source
    ) {}
}


