package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.yqmetals.entity.Inquiry;
import java.util.List;
import java.util.Map;

public interface InquiryService extends IService<Inquiry> {
    List<Inquiry> findByAssigneeId(Long assigneeId);
    List<Inquiry> findAllActive();
    IPage<Inquiry> queryPage(int page, int size, String keyword, String country, String status,
                             Long assigneeIdFilter);
    List<String> listCountries();
    Map<String, Object> getSourceStats(Long assigneeId);
    void assign(Long inquiryId, Long assigneeId);
    Map<String, Object> getYearlyStats(Integer year, Long scopedAssigneeId, Long currentUserId);
    Map<String, Object> getMonthlyDailyStats(Integer year, Integer month, Long assigneeId);
    List<Integer> getAvailableYears(Long assigneeId);
}
