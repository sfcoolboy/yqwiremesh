package com.yqmetals.entity;

/** 内容发布状态。历史数据迁移后均为 PUBLISHED。 */
public final class ContentStatus {
    public static final String DRAFT = "DRAFT";
    public static final String PUBLISHED = "PUBLISHED";

    private ContentStatus() {
    }

    public static String normalize(String status) {
        return DRAFT.equalsIgnoreCase(status) ? DRAFT : PUBLISHED;
    }
}
