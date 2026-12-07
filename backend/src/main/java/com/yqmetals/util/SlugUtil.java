package com.yqmetals.util;

import java.util.Locale;
import java.util.Set;

/**
 * 生成语义化 URL 使用的 slug：小写、去特殊字符、连字符化，并提供去重能力。
 */
public final class SlugUtil {

    private SlugUtil() {
    }

    /**
     * 将任意文本转为 slug 形式：小写，非字母数字的连续字符替换为单个连字符，去除首尾连字符。
     */
    public static String slugify(String input) {
        if (input == null) {
            return "";
        }
        String s = input.trim().toLowerCase(Locale.ROOT);
        s = s.replaceAll("[^a-z0-9]+", "-");
        s = s.replaceAll("^-+|-+$", "");
        return s;
    }

    /**
     * 基于 used 集合生成不冲突的 slug，重名时追加 -2、-3 等后缀。
     */
    public static String uniqueSlug(String input, Set<String> used) {
        String base = slugify(input);
        if (base.isEmpty()) {
            base = "item";
        }
        String candidate = base;
        int i = 2;
        while (used.contains(candidate)) {
            candidate = base + "-" + i;
            i++;
        }
        return candidate;
    }
}
