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
}
