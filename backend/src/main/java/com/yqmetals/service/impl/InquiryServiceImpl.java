package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.yqmetals.common.enums.InquiryStatus;
import com.yqmetals.entity.Inquiry;
import com.yqmetals.mapper.InquiryMapper;
import com.yqmetals.service.InquiryService;
import org.springframework.stereotype.Service;

import java.time.YearMonth;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

@Service
public class InquiryServiceImpl extends ServiceImpl<InquiryMapper, Inquiry> implements InquiryService {

    @Override
    public List<Inquiry> findByAssigneeId(Long assigneeId) {
        return list(new LambdaQueryWrapper<Inquiry>()
                .eq(Inquiry::getAssignedTo, assigneeId)
                .eq(Inquiry::getDeleted, false)
                .orderByDesc(Inquiry::getCreateTime));
    }

    @Override
    public List<Inquiry> findAllActive() {
        return list(new LambdaQueryWrapper<Inquiry>()
                .eq(Inquiry::getDeleted, false)
                .orderByDesc(Inquiry::getCreateTime));
    }

    @Override
    public IPage<Inquiry> queryPage(int page, int size, String keyword, String country, String status,
                                    Long assigneeIdFilter) {
        LambdaQueryWrapper<Inquiry> wrapper = new LambdaQueryWrapper<Inquiry>()
                .eq(Inquiry::getDeleted, false);
        if (assigneeIdFilter != null) {
            wrapper.eq(Inquiry::getAssignedTo, assigneeIdFilter);
        }
        if (keyword != null && !keyword.isBlank()) {
            String kw = keyword.trim();
            wrapper.and(w -> w.like(Inquiry::getName, kw)
                    .or().like(Inquiry::getCompany, kw)
                    .or().like(Inquiry::getInterestedProduct, kw)
                    .or().like(Inquiry::getMessage, kw));
        }
        if (country != null && !country.isBlank()) {
            wrapper.eq(Inquiry::getCountry, country.trim());
        }
        if (status != null && !status.isBlank()) {
            wrapper.eq(Inquiry::getStatus, status.trim());
        }
        wrapper.orderByDesc(Inquiry::getCreateTime);
        return page(new Page<>(page, size), wrapper);
    }

    @Override
    public List<String> listCountries() {
        return list(new LambdaQueryWrapper<Inquiry>()
                        .eq(Inquiry::getDeleted, false)
                        .select(Inquiry::getCountry)
                        .isNotNull(Inquiry::getCountry)
                        .ne(Inquiry::getCountry, ""))
                .stream()
                .map(Inquiry::getCountry)
                .distinct()
                .sorted()
                .collect(Collectors.toList());
    }

    @Override
    public Map<String, Object> getSourceStats(Long assigneeId) {
        LambdaQueryWrapper<Inquiry> wrapper = new LambdaQueryWrapper<Inquiry>()
                .eq(Inquiry::getDeleted, false)
                .select(Inquiry::getSource);
        if (assigneeId != null) {
            wrapper.eq(Inquiry::getAssignedTo, assigneeId);
        }
        List<Inquiry> all = list(wrapper);
        int mobile = 0;
        int desktop = 0;
        int other = 0;
        for (Inquiry q : all) {
            String source = q.getSource();
            if ("mobile".equals(source)) {
                mobile++;
            } else if ("desktop".equals(source)) {
                desktop++;
            } else {
                other++;
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("mobile", mobile);
        result.put("desktop", desktop);
        result.put("other", other);
        return result;
    }

    @Override
    public void assign(Long inquiryId, Long assigneeId) {
        Inquiry inquiry = getById(inquiryId);
        if (inquiry != null) {
            inquiry.setAssignedTo(assigneeId);
            inquiry.setStatus(InquiryStatus.ASSIGNED);
            updateById(inquiry);
        }
    }

    @Override
    public Map<String, Object> getYearlyStats(Integer year, Long scopedAssigneeId, Long currentUserId) {
        int targetYear = year != null ? year : LocalDate.now().getYear();
        List<Inquiry> scopedList = scopedAssigneeId == null
                ? findAllActive()
                : (scopedAssigneeId == Long.MIN_VALUE ? List.of() : findByAssigneeId(scopedAssigneeId));

        Map<String, Integer> monthly = new LinkedHashMap<>();
        for (int m = 1; m <= 12; m++) {
            monthly.put(targetYear + "-" + String.format("%02d", m), 0);
        }

        int total = 0;
        int mine = 0;
        for (Inquiry q : scopedList) {
            if (q.getCreateTime() == null) {
                continue;
            }
            int qy = q.getCreateTime().toLocalDate().getYear();
            if (qy == targetYear) {
                String key = qy + "-" + String.format("%02d", q.getCreateTime().toLocalDate().getMonthValue());
                monthly.merge(key, 1, Integer::sum);
                total++;
                if (currentUserId != null && currentUserId.equals(q.getAssignedTo())) {
                    mine++;
                }
            }
        }

        int previousYearTotal = 0;
        for (Inquiry q : scopedList) {
            if (q.getCreateTime() != null && q.getCreateTime().toLocalDate().getYear() == targetYear - 1) {
                previousYearTotal++;
            }
        }

        double monthlyAverage = Math.round(total * 100.0 / 12) / 100.0;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", targetYear);
        result.put("monthly", monthly);
        result.put("total", total);
        result.put("mine", mine);
        result.put("previousYearTotal", previousYearTotal);
        result.put("monthlyAverage", monthlyAverage);
        return result;
    }

    @Override
    public Map<String, Object> getMonthlyDailyStats(Integer year, Integer month, Long assigneeId) {
        LocalDate today = LocalDate.now();
        YearMonth current = (year != null && month != null)
                ? YearMonth.of(year, month)
                : YearMonth.from(today);
        YearMonth previous = current.minusMonths(1);
        int daysInMonth = current.lengthOfMonth();

        int[] daily = new int[daysInMonth];
        int currentTotal = 0;
        int previousTotal = 0;

        List<Inquiry> sourceList = assigneeId == null ? findAllActive() : findByAssigneeId(assigneeId);
        for (Inquiry q : sourceList) {
            if (q.getCreateTime() == null) {
                continue;
            }
            LocalDate created = q.getCreateTime().toLocalDate();
            YearMonth ym = YearMonth.from(created);
            if (ym.equals(current)) {
                daily[created.getDayOfMonth() - 1]++;
                currentTotal++;
            } else if (ym.equals(previous)) {
                previousTotal++;
            }
        }

        Double changePercent = null;
        if (previousTotal > 0) {
            changePercent = Math.round((currentTotal - previousTotal) * 1000.0 / previousTotal) / 10.0;
        } else if (currentTotal == 0) {
            changePercent = 0.0;
        }

        boolean isCurrentMonth = current.equals(YearMonth.from(today));
        int elapsedDays = isCurrentMonth ? today.getDayOfMonth() : daysInMonth;
        double dailyAverage = elapsedDays > 0
                ? Math.round(currentTotal * 100.0 / elapsedDays) / 100.0
                : 0.0;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", current.getYear());
        result.put("month", current.getMonthValue());
        result.put("daysInMonth", daysInMonth);
        result.put("daily", daily);
        result.put("total", currentTotal);
        result.put("previousTotal", previousTotal);
        result.put("changePercent", changePercent);
        result.put("elapsedDays", elapsedDays);
        result.put("dailyAverage", dailyAverage);
        return result;
    }

    @Override
    public List<Integer> getAvailableYears(Long assigneeId) {
        Set<Integer> years = new TreeSet<>(Comparator.reverseOrder());
        years.add(LocalDate.now().getYear());
        List<Inquiry> sourceList = assigneeId == null ? findAllActive() : findByAssigneeId(assigneeId);
        for (Inquiry q : sourceList) {
            if (q.getCreateTime() != null) {
                years.add(q.getCreateTime().getYear());
            }
        }
        return new ArrayList<>(years);
    }
}
