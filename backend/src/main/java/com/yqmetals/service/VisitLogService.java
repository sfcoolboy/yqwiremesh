package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.entity.VisitLog;

import java.util.Map;

public interface VisitLogService extends IService<VisitLog> {

    /** 记录一次前台页面访问。 */
    void log(VisitLog visitLog);

    /**
     * 流量统计。
     *
     * @param period daily=按天（需 year+month 指定某月） / monthly=按月（需 year 指定某年）
     * @param year   年份，缺省取当前年
     * @param month  月份，仅 daily 使用，缺省取当前月
     * @return 含 totalUv/totalPv/byDevice/series 的统计结构
     */
    Map<String, Object> getVisitStats(String period, Integer year, Integer month);

    /**
     * 按 referrer 聚合最近 N 天来源，并归类 AI 平台。
     *
     * @param days 统计窗口天数，服务端限制在 1~365
     * @return 含 sources/referrers/totalPv 的结构
     */
    Map<String, Object> getReferrerStats(int days);
}
