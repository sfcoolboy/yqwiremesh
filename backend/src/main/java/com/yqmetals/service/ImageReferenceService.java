package com.yqmetals.service;

import java.util.List;
import java.util.Map;

/**
 * 图片引用统计服务：统一收集全站图片的"被引用"关系，供图片管理与资料库删除共用，
 * 保证两处对"图片是否被引用"的判断标准一致。
 */
public interface ImageReferenceService {

    /**
     * 收集全站图片引用关系。
     *
     * @return key 为图片文件名，value 为引用来源列表（含 category 与 label）
     */
    Map<String, List<Map<String, String>>> collectReferences();

    /**
     * 判断指定图片文件名是否仍被任何存活记录引用。
     */
    boolean isReferenced(String filename);
}
