package com.yqmetals.service;

import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.entity.WatermarkModule;

import java.awt.image.BufferedImage;
import java.util.List;

public interface WatermarkService {
    BufferedImage applyWatermark(BufferedImage src, WatermarkConfig config);
    WatermarkConfig getEffectiveConfig(String moduleCode);
    List<WatermarkModule> listModules();
    WatermarkConfig getGlobalConfig();
    WatermarkConfig getModuleConfig(String moduleCode);
    void saveGlobalConfig(WatermarkConfig config);
    void saveModuleConfig(String moduleCode, WatermarkConfig config);
    /** 立即切换某个模块的水印开关（无配置时用全局默认参数生成一份）。 */
    void setModuleEnabled(String moduleCode, boolean enabled);
    /** 一键开启/关闭全部模块水印。 */
    void setAllModulesEnabled(boolean enabled);
}
