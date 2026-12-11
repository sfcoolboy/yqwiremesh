package com.yqmetals.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Google Search Console 关键词查询服务。
 * 凭证走环境变量（GOOGLE_GSC_CLIENT_ID / GOOGLE_GSC_CLIENT_SECRET /
 * GOOGLE_GSC_REFRESH_TOKEN / GOOGLE_GSC_PROPERTY_URL）。
 * 凭证缺失或拉取失败时优雅降级，绝不阻塞看板。
 */
@Service
public class GoogleSearchConsoleService {

    private static final Logger log = LoggerFactory.getLogger(GoogleSearchConsoleService.class);

    private static final String TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String GSC_SEARCH_URL =
            "https://www.googleapis.com/webmasters/v3/sites/";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(java.time.Duration.ofSeconds(10))
            .build();

    @Value("${google.gsc.client-id:}")
    private String clientId;
    @Value("${google.gsc.client-secret:}")
    private String clientSecret;
    @Value("${google.gsc.refresh-token:}")
    private String refreshToken;
    @Value("${google.gsc.property-url:}")
    private String propertyUrl;

    public Map<String, Object> getQueries(int limit) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (!configured()) {
            result.put("configured", false);
            result.put("queries", List.of());
            return result;
        }
        result.put("configured", true);
        try {
            String accessToken = refreshAccessToken();
            List<Map<String, Object>> queries = fetchQueries(accessToken, limit);
            result.put("queries", queries);
        } catch (Exception e) {
            log.warn("GSC query fetch failed: {}", e.getMessage());
            result.put("queries", List.of());
            result.put("error", e.getMessage() == null ? "拉取失败" : e.getMessage());
        }
        return result;
    }

    private boolean configured() {
        return notBlank(clientId) && notBlank(clientSecret)
                && notBlank(refreshToken) && notBlank(propertyUrl);
    }

    private String refreshAccessToken() throws Exception {
        String form = "client_id=" + enc(clientId)
                + "&client_secret=" + enc(clientSecret)
                + "&refresh_token=" + enc(refreshToken)
                + "&grant_type=refresh_token";
        HttpRequest request = HttpRequest.newBuilder(URI.create(TOKEN_URL))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("刷新令牌失败 HTTP " + response.statusCode());
        }
        JsonNode json = objectMapper.readTree(response.body());
        String token = json.path("access_token").asText(null);
        if (token == null || token.isBlank()) {
            throw new IllegalStateException("刷新令牌未返回 access_token");
        }
        return token;
    }

    private List<Map<String, Object>> fetchQueries(String accessToken, int limit) throws Exception {
        LocalDate end = LocalDate.now();
        LocalDate start = end.minusDays(28);
        String sitePath = URLEncoder.encode(propertyUrl, StandardCharsets.UTF_8);
        String body = "{\"startDate\":\"" + start.format(DateTimeFormatter.ISO_LOCAL_DATE)
                + "\",\"endDate\":\"" + end.format(DateTimeFormatter.ISO_LOCAL_DATE)
                + "\",\"dimensions\":[\"query\"],\"rowLimit\":" + limit + ",\"type\":\"web\"}";

        HttpRequest request = HttpRequest.newBuilder(URI.create(GSC_SEARCH_URL + sitePath + "/searchAnalytics/query"))
                .header("Authorization", "Bearer " + accessToken)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("GSC 查询失败 HTTP " + response.statusCode() + "：" + response.body());
        }
        JsonNode json = objectMapper.readTree(response.body());
        List<Map<String, Object>> queries = new ArrayList<>();
        for (JsonNode row : json.path("rows")) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("query", row.path("keys").path(0).asText(""));
            item.put("clicks", row.path("clicks").asLong(0));
            item.put("impressions", row.path("impressions").asLong(0));
            long impressions = row.path("impressions").asLong(0);
            long clicks = row.path("clicks").asLong(0);
            item.put("ctr", impressions > 0
                    ? Math.round(clicks * 10000.0 / impressions) / 100.0 : 0.0);
            item.put("position", Math.round(row.path("position").asDouble(0) * 10.0) / 10.0);
            queries.add(item);
        }
        queries.sort(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("clicks")).reversed());
        return queries;
    }

    private boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }

    private String enc(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
