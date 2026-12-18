package com.yqmetals.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yqmetals.entity.RebuildTask;
import com.yqmetals.mapper.RebuildTaskMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 内容重建队列：合并短时间内的多次内容变更，固定当前线上 SHA 触发 GitHub Actions，
 * 并轮询构建/部署结果。所有外部调用失败都不能影响业务保存本身。
 */
@Service
public class RebuildService {

    private static final Logger log = LoggerFactory.getLogger(RebuildService.class);

    public static final String PENDING = "PENDING";
    public static final String BUILDING = "BUILDING";
    public static final String BUILD_SUCCESS = "BUILD_SUCCESS";
    public static final String DEPLOYING = "DEPLOYING";
    public static final String SUCCESS = "SUCCESS";
    public static final String FAILED = "FAILED";

    private final RebuildTaskMapper taskMapper;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${app.rebuild.enabled:false}")
    private boolean enabled;

    @Value("${app.rebuild.github-repo:}")
    private String githubRepo;

    @Value("${app.rebuild.github-token:}")
    private String githubToken;

    @Value("${app.rebuild.debounce-seconds:120}")
    private long debounceSeconds;

    @Value("${app.rebuild.max-delay-seconds:300}")
    private long maxDelaySeconds;

    @Value("${app.rebuild.min-interval-seconds:300}")
    private long minIntervalSeconds;

    @Value("${app.rebuild.deployed-sha-file:/var/lib/yqmetals/deploy-state/deployed_sha}")
    private String deployedShaFile;

    @Value("${app.rebuild.deploy-state-file:/var/lib/yqmetals/deploy-state/last-deploy.json}")
    private String deployStateFile;

    public RebuildService(RebuildTaskMapper taskMapper, ObjectMapper objectMapper) {
        this.taskMapper = taskMapper;
        this.objectMapper = objectMapper;
    }

    /** 内容变更后调用。同一时间只保留一条 PENDING，后续变更合并进去。 */
    public void enqueue(String triggerType, String reason, String username) {
        if (!enabled) {
            return;
        }
        try {
            LocalDateTime now = LocalDateTime.now();
            RebuildTask pending = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                    .eq(RebuildTask::getStatus, PENDING)
                    .orderByAsc(RebuildTask::getId)
                    .last("LIMIT 1"));
            if (pending != null) {
                pending.setTriggerType(triggerType);
                pending.setReason(truncate(reason, 500));
                pending.setLastChangeAt(now);
                taskMapper.updateById(pending);
                log.info("[rebuild] merged into task={} type={} reason={}", pending.getId(), triggerType, reason);
                return;
            }
            RebuildTask task = new RebuildTask();
            task.setTriggerType(triggerType);
            task.setReason(truncate(reason, 500));
            task.setStatus(PENDING);
            task.setCreatedBy(username == null || username.isBlank() ? "system" : username);
            task.setCreatedAt(now);
            task.setLastChangeAt(now);
            taskMapper.insert(task);
            log.info("[rebuild] enqueued task={} type={} reason={}", task.getId(), triggerType, reason);
        } catch (Exception e) {
            log.error("[rebuild] enqueue failed type={} reason={}", triggerType, reason, e);
        }
    }

    public RebuildTask latest() {
        return taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .orderByDesc(RebuildTask::getId)
                .last("LIMIT 1"));
    }

    public RebuildTask triggerManual(String reason) {
        enqueue("MANUAL", reason == null || reason.isBlank() ? "手动触发内容重建" : reason, currentUsername());
        return latest();
    }

    @Scheduled(fixedDelay = 30000)
    public void tick() {
        if (!enabled) {
            return;
        }
        try {
            pollRunningTasks();
            startPendingTask();
        } catch (Exception e) {
            log.error("[rebuild] scheduler tick failed", e);
        }
    }

    private void startPendingTask() {
        RebuildTask running = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .in(RebuildTask::getStatus, BUILDING, BUILD_SUCCESS, DEPLOYING)
                .last("LIMIT 1"));
        if (running != null) {
            return;
        }
        RebuildTask pending = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .eq(RebuildTask::getStatus, PENDING)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (pending == null) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        boolean debounceElapsed = pending.getLastChangeAt() == null
                || Duration.between(pending.getLastChangeAt(), now).getSeconds() >= debounceSeconds;
        boolean maxDelayElapsed = pending.getCreatedAt() != null
                && Duration.between(pending.getCreatedAt(), now).getSeconds() >= maxDelaySeconds;
        if (!debounceElapsed && !maxDelayElapsed) {
            return;
        }

        RebuildTask lastStarted = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .isNotNull(RebuildTask::getStartedAt)
                .orderByDesc(RebuildTask::getStartedAt)
                .last("LIMIT 1"));
        if (lastStarted != null && lastStarted.getStartedAt() != null
                && Duration.between(lastStarted.getStartedAt(), now).getSeconds() < minIntervalSeconds) {
            return;
        }

        pending.setStatus(BUILDING);
        pending.setStartedAt(now);
        pending.setErrorMessage(null);
        taskMapper.updateById(pending);

        try {
            String sha = readDeployedSha();
            if (sha == null || sha.isBlank()) {
                fail(pending, "未找到当前线上版本 deployed_sha，已阻止重建，避免把未发布代码带上线");
                return;
            }
            pending.setDeployedSha(sha);
            taskMapper.updateById(pending);
            dispatch(pending);
            log.info("[rebuild] dispatched task={} sha={}", pending.getId(), sha);
        } catch (Exception e) {
            fail(pending, "触发 GitHub 构建失败：" + e.getMessage());
        }
    }

    private void dispatch(RebuildTask task) throws Exception {
        if (githubRepo == null || githubRepo.isBlank() || githubToken == null || githubToken.isBlank()) {
            throw new IllegalStateException("GitHub 仓库或 Token 未配置");
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sha", task.getDeployedSha());
        payload.put("taskId", String.valueOf(task.getId()));
        payload.put("reason", task.getReason());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("event_type", "content-rebuild");
        body.put("client_payload", payload);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://api.github.com/repos/" + githubRepo + "/dispatches"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + githubToken)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 204) {
            throw new IllegalStateException("GitHub returned " + response.statusCode() + ": " + truncate(response.body(), 300));
        }
    }

    private void pollRunningTasks() {
        expireStaleTasks();
        pollBuildStarted();
        pollBuildFinished();
        pollDeployFinished();
    }

    private void expireStaleTasks() {
        LocalDateTime now = LocalDateTime.now();
        RebuildTask building = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .eq(RebuildTask::getStatus, BUILDING)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (building != null && building.getStartedAt() != null
                && Duration.between(building.getStartedAt(), now).toMinutes() > 45) {
            fail(building, "构建超时（超过 45 分钟）");
        }
        RebuildTask deployed = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .in(RebuildTask::getStatus, BUILD_SUCCESS, DEPLOYING)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (deployed != null && deployed.getStartedAt() != null
                && Duration.between(deployed.getStartedAt(), now).toMinutes() > 60) {
            fail(deployed, "等待服务器部署超时（超过 60 分钟）");
        }
    }

    /** 触发后 GitHub 不返回 run id，用 run-name 中的 taskId 匹配。 */
    private void pollBuildStarted() {
        RebuildTask task = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .eq(RebuildTask::getStatus, BUILDING)
                .isNull(RebuildTask::getGithubRunId)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (task == null) {
            return;
        }
        JsonNode runs = githubGet("/actions/runs?event=repository_dispatch&per_page=30");
        JsonNode list = runs.path("workflow_runs");
        String marker = "content-rebuild-" + task.getId();
        for (JsonNode run : list) {
            if (run.path("display_title").asText("").contains(marker)) {
                task.setGithubRunId(run.path("id").asText());
                taskMapper.updateById(task);
                log.info("[rebuild] task={} matched run={}", task.getId(), task.getGithubRunId());
                return;
            }
        }
    }

    private void pollBuildFinished() {
        RebuildTask task = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .eq(RebuildTask::getStatus, BUILDING)
                .isNotNull(RebuildTask::getGithubRunId)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (task == null) {
            return;
        }
        JsonNode run = githubGet("/actions/runs/" + task.getGithubRunId());
        if (!"completed".equals(run.path("status").asText())) {
            return;
        }
        if ("success".equals(run.path("conclusion").asText())) {
            task.setStatus(BUILD_SUCCESS);
            taskMapper.updateById(task);
            log.info("[rebuild] task={} build success", task.getId());
        } else {
            fail(task, "GitHub 构建失败：" + run.path("conclusion").asText("unknown"));
        }
    }

    private void pollDeployFinished() {
        RebuildTask task = taskMapper.selectOne(new LambdaQueryWrapper<RebuildTask>()
                .in(RebuildTask::getStatus, BUILD_SUCCESS, DEPLOYING)
                .orderByAsc(RebuildTask::getId)
                .last("LIMIT 1"));
        if (task == null) {
            return;
        }
        try {
            Path path = Path.of(deployStateFile);
            if (!Files.exists(path)) {
                return;
            }
            JsonNode state = objectMapper.readTree(Files.readString(path));
            if (!String.valueOf(task.getId()).equals(state.path("taskId").asText())) {
                return;
            }
            String status = state.path("status").asText("");
            if ("SUCCESS".equals(status)) {
                task.setStatus(SUCCESS);
                task.setFinishedAt(LocalDateTime.now());
                taskMapper.updateById(task);
                log.info("[rebuild] task={} deployed successfully", task.getId());
            } else if ("FAILED".equals(status)) {
                fail(task, "服务器部署失败：" + state.path("error").asText("unknown"));
            } else {
                task.setStatus(DEPLOYING);
                taskMapper.updateById(task);
            }
        } catch (Exception e) {
            log.warn("[rebuild] read deploy state failed: {}", e.getMessage());
        }
    }

    private JsonNode githubGet(String path) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.github.com/repos/" + githubRepo + path))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + githubToken)
                    .header("Accept", "application/vnd.github+json")
                    .header("X-GitHub-Api-Version", "2022-11-28")
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 400) {
                throw new IllegalStateException("GitHub returned " + response.statusCode());
            }
            return objectMapper.readTree(response.body());
        } catch (Exception e) {
            log.warn("[rebuild] GitHub GET {} failed: {}", path, e.getMessage());
            return objectMapper.createObjectNode();
        }
    }

    private void fail(RebuildTask task, String message) {
        task.setStatus(FAILED);
        task.setFinishedAt(LocalDateTime.now());
        task.setErrorMessage(truncate(message, 1000));
        taskMapper.updateById(task);
        log.error("[rebuild] task={} failed: {}", task.getId(), message);
    }

    private String readDeployedSha() {
        try {
            Path path = Path.of(deployedShaFile);
            if (!Files.exists(path)) {
                return null;
            }
            return Files.readString(path).trim();
        } catch (Exception e) {
            log.warn("[rebuild] read deployed sha failed: {}", e.getMessage());
            return null;
        }
    }

    private String currentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())
                ? auth.getName() : "system";
    }

    private String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max);
    }
}
