package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.VisitLog;
import com.yqmetals.mapper.VisitLogMapper;
import com.yqmetals.service.VisitLogService;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class VisitLogServiceImpl extends ServiceImpl<VisitLogMapper, VisitLog> implements VisitLogService {

    /** 统一按北京时间入库，与项目其他时间口径一致。 */
    private static final ZoneId BEIJING_ZONE = ZoneId.of("Asia/Shanghai");

    private static final List<String> DEVICES = List.of("mobile", "desktop", "other");

    @Override
    public void log(VisitLog visitLog) {
        if (visitLog.getVisitedAt() == null) {
            visitLog.setVisitedAt(LocalDateTime.now(BEIJING_ZONE));
        }
        visitLog.setDeviceType(normalizeDevice(visitLog.getDeviceType()));
        visitLog.setReferrer(normalizeReferrer(visitLog.getReferrer()));
        save(visitLog);
    }

    @Override
    public Map<String, Object> getReferrerStats(int days) {
        int window = Math.max(1, Math.min(days, 365));
        LocalDateTime end = LocalDateTime.now(BEIJING_ZONE);
        LocalDateTime start = end.minusDays(window);
        List<Map<String, Object>> rows = baseMapper.aggregateByReferrer(start, end);

        Map<String, Map<String, Object>> bySource = new LinkedHashMap<>();
        List<Map<String, Object>> referrers = new ArrayList<>();
        int totalPv = 0;

        for (Map<String, Object> row : rows) {
            String referrer = str(row.get("referrer"));
            int pv = toInt(row.get("pv"));
            int uv = toInt(row.get("uv"));
            totalPv += pv;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("referrer", referrer);
            item.put("source", classifyReferrer(referrer));
            item.put("pv", pv);
            item.put("uv", uv);
            referrers.add(item);

            String sourceName = String.valueOf(item.get("source"));
            Map<String, Object> source = bySource.computeIfAbsent(sourceName, key -> {
                Map<String, Object> created = new LinkedHashMap<>();
                created.put("source", key);
                created.put("pv", 0);
                created.put("uv", 0);
                created.put("referrers", 0);
                return created;
            });
            source.put("pv", (Integer) source.get("pv") + pv);
            source.put("uv", (Integer) source.get("uv") + uv);
            source.put("referrers", (Integer) source.get("referrers") + 1);
        }

        List<Map<String, Object>> sources = new ArrayList<>(bySource.values());
        sources.sort((a, b) -> Integer.compare((Integer) b.get("pv"), (Integer) a.get("pv")));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("days", window);
        result.put("totalPv", totalPv);
        result.put("totalUv", baseMapper.countDistinctUv(start, end));
        result.put("sources", sources);
        result.put("referrers", referrers);
        return result;
    }

    private String normalizeReferrer(String referrer) {
        if (referrer == null) return null;
        String trimmed = referrer.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > 500 ? trimmed.substring(0, 500) : trimmed;
    }

    private String classifyReferrer(String referrer) {
        if (referrer == null || referrer.isBlank()) return "Direct / Unknown";
        String host;
        try {
            host = URI.create(referrer.trim()).getHost();
        } catch (IllegalArgumentException e) {
            return "Other";
        }
        if (host == null) return "Other";
        host = host.toLowerCase(Locale.ROOT);
        if (host.contains("chatgpt.com") || host.contains("chat.openai.com") || host.contains("openai.com")) {
            return "ChatGPT";
        }
        if (host.contains("perplexity.ai")) return "Perplexity";
        if (host.contains("gemini.google.com") || host.contains("bard.google.com")) return "Gemini";
        if (host.contains("claude.ai")) return "Claude";
        if (host.contains("copilot.microsoft.com") || host.contains("bing.com")) return "Copilot / Bing";
        if (host.contains("google.")) return "Google";
        if (host.contains("duckduckgo.com")) return "DuckDuckGo";
        if (host.contains("yahoo.com")) return "Yahoo";
        return host;
    }

    @Override
    public Map<String, Object> getVisitStats(String period, Integer year, Integer month) {
        boolean daily = "daily".equalsIgnoreCase(period);
        LocalDate today = LocalDate.now(BEIJING_ZONE);

        LocalDateTime start;
        LocalDateTime end;
        List<String> labels = new ArrayList<>();

        if (daily) {
            int y = year != null ? year : today.getYear();
            int m = month != null ? month : today.getMonthValue();
            YearMonth ym = YearMonth.of(y, m);
            start = ym.atDay(1).atStartOfDay();
            end = ym.plusMonths(1).atDay(1).atStartOfDay();
            for (int d = 1; d <= ym.lengthOfMonth(); d++) {
                labels.add(String.format("%04d-%02d-%02d", y, m, d));
            }
        } else {
            int y = year != null ? year : today.getYear();
            start = LocalDate.of(y, 1, 1).atStartOfDay();
            end = LocalDate.of(y + 1, 1, 1).atStartOfDay();
            for (int m = 1; m <= 12; m++) {
                labels.add(String.format("%04d-%02d", y, m));
            }
        }

        List<Map<String, Object>> rows = daily
                ? baseMapper.aggregateByDayAndDevice(start, end)
                : baseMapper.aggregateByMonthAndDevice(start, end);

        // 按 标签 -> 设备 -> [uv, pv] 归集
        Map<String, Map<String, int[]>> byLabel = new HashMap<>();
        for (Map<String, Object> row : rows) {
            String label = String.valueOf(row.get("day") != null ? row.get("day") : row.get("month"));
            String device = normalizeDevice(str(row.get("deviceType")));
            int[] arr = byLabel
                    .computeIfAbsent(label, k -> new HashMap<>())
                    .computeIfAbsent(device, k -> new int[2]);
            arr[0] += toInt(row.get("uv"));
            arr[1] += toInt(row.get("pv"));
        }

        Map<String, int[]> byDevice = new LinkedHashMap<>();
        for (String dev : DEVICES) {
            byDevice.put(dev, new int[2]);
        }

        List<Map<String, Object>> series = new ArrayList<>();
        int totalUv = 0;
        int totalPv = 0;
        for (String label : labels) {
            Map<String, int[]> deviceMap = byLabel.getOrDefault(label, Map.of());
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("label", label);
            int dayUv = 0;
            int dayPv = 0;
            for (String dev : DEVICES) {
                int[] arr = deviceMap.getOrDefault(dev, new int[2]);
                item.put(dev, arr[0]);
                item.put(dev + "Pv", arr[1]);
                dayUv += arr[0];
                dayPv += arr[1];
                byDevice.get(dev)[0] += arr[0];
                byDevice.get(dev)[1] += arr[1];
            }
            item.put("uv", dayUv);
            item.put("pv", dayPv);
            totalUv += dayUv;
            totalPv += dayPv;
            series.add(item);
        }

        Map<String, Object> byDeviceOut = new LinkedHashMap<>();
        for (String dev : DEVICES) {
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("uv", byDevice.get(dev)[0]);
            d.put("pv", byDevice.get(dev)[1]);
            byDeviceOut.put(dev, d);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("period", daily ? "daily" : "monthly");
        result.put("year", year != null ? year : today.getYear());
        if (daily) {
            result.put("month", month != null ? month : today.getMonthValue());
        }
        // 按当前统计粒度分别去重后累加：按天=每天 UV 相加，按月=每月 UV 相加。
        result.put("totalUv", totalUv);
        result.put("totalPv", totalPv);
        result.put("byDevice", byDeviceOut);
        result.put("series", series);
        return result;
    }

    private String normalizeDevice(String device) {
        return "mobile".equals(device) || "desktop".equals(device) ? device : "other";
    }

    private String str(Object o) {
        return o == null ? null : o.toString();
    }

    private int toInt(Object o) {
        if (o == null) return 0;
        if (o instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(o.toString());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
