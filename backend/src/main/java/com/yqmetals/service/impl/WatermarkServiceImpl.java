package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.yqmetals.entity.WatermarkConfig;
import com.yqmetals.entity.WatermarkModule;
import com.yqmetals.mapper.WatermarkConfigMapper;
import com.yqmetals.mapper.WatermarkModuleMapper;
import com.yqmetals.service.WatermarkService;
import org.springframework.stereotype.Service;

import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.math.BigDecimal;
import java.util.List;

@Service
public class WatermarkServiceImpl implements WatermarkService {

    private final WatermarkModuleMapper moduleMapper;
    private final WatermarkConfigMapper configMapper;

    public WatermarkServiceImpl(WatermarkModuleMapper moduleMapper, WatermarkConfigMapper configMapper) {
        this.moduleMapper = moduleMapper;
        this.configMapper = configMapper;
    }

    @Override
    public BufferedImage applyWatermark(BufferedImage src, WatermarkConfig config) {
        if (config == null || !Boolean.TRUE.equals(config.getEnabled())) {
            return src;
        }
        String text = config.getText();
        if (text == null || text.isBlank()) {
            return src;
        }
        int w = src.getWidth();
        int h = src.getHeight();
        BufferedImage dst = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = dst.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.drawImage(src, 0, 0, null);

            double fontScale = config.getFontScale() != null ? config.getFontScale().doubleValue() : 0.05;
            int fontSize = Math.max(12, (int) Math.round(w * fontScale));

            float alpha = clamp(config.getOpacity() != null ? config.getOpacity().floatValue() : 0.25f, 0f, 1f);
            Color fill = parseColor(config.getColor());

            int angle = config.getAngle() != null ? config.getAngle() : 0;
            int spacing = config.getSpacing() != null ? config.getSpacing() : 3;
            String mode = config.getMode() != null ? config.getMode() : "tile";

            // 先在不透明的独立图层上画好文字，再整体按 opacity 合成一次，保证显示的透明度与设置值一致。
            BufferedImage overlay = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
            Graphics2D og = overlay.createGraphics();
            try {
                og.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                og.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
                og.setFont(new Font("SansSerif", Font.BOLD, fontSize));
                og.setColor(fill);
                if ("center".equalsIgnoreCase(mode)) {
                    drawCenter(og, text, w, h, angle);
                } else if ("top-left".equalsIgnoreCase(mode)) {
                    drawTopLeft(og, text, w, h);
                } else {
                    drawTile(og, text, w, h, angle, spacing, fontSize);
                }
            } finally {
                og.dispose();
            }
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
            g.drawImage(overlay, 0, 0, null);
        } finally {
            g.dispose();
        }
        return dst;
    }

    private void drawCenter(Graphics2D g, String text, int w, int h, int angle) {
        FontMetrics fm = g.getFontMetrics();
        int textWidth = fm.stringWidth(text);
        int textHeight = fm.getHeight();
        g.rotate(Math.toRadians(angle), w / 2.0, h / 2.0);
        int x = (w - textWidth) / 2;
        int y = (h - textHeight) / 2 + fm.getAscent();
        g.drawString(text, x, y);
    }

    /** 左上角单条水印：水平、不旋转，边距约图片宽度的 4%，贴近竞品品牌 Logo 位置。 */
    private void drawTopLeft(Graphics2D g, String text, int w, int h) {
        FontMetrics fm = g.getFontMetrics();
        int margin = Math.max(8, (int) Math.round(w * 0.04));
        int x = margin;
        int y = margin + fm.getAscent();
        g.drawString(text, x, y);
    }

    private void drawTile(Graphics2D g, String text, int w, int h, int angle, int spacing, int fontSize) {
        FontMetrics fm = g.getFontMetrics();
        int textWidth = fm.stringWidth(text);
        int textHeight = fm.getHeight();
        int stepX = Math.max(1, textWidth + spacing * fontSize);
        int stepY = Math.max(1, textHeight + spacing * fontSize);
        g.rotate(Math.toRadians(angle), w / 2.0, h / 2.0);
        double radius = Math.sqrt((double) w * w + (double) h * h) / 2.0 + stepX + stepY;
        int offsetX = (stepX - textWidth) / 2;
        int offsetY = (stepY - textHeight) / 2;
        for (int y = -(int) radius; y < radius; y += stepY) {
            for (int x = -(int) radius; x < radius; x += stepX) {
                g.drawString(text, x + offsetX, y + offsetY + fm.getAscent());
            }
        }
    }

    @Override
    public List<WatermarkModule> listModules() {
        return moduleMapper.selectList(new LambdaQueryWrapper<WatermarkModule>()
                .orderByAsc(WatermarkModule::getSortOrder));
    }

    @Override
    public WatermarkConfig getGlobalConfig() {
        return configMapper.selectOne(new LambdaQueryWrapper<WatermarkConfig>()
                .isNull(WatermarkConfig::getModuleCode)
                .last("limit 1"));
    }

    @Override
    public WatermarkConfig getModuleConfig(String moduleCode) {
        if (moduleCode == null || moduleCode.isBlank()) {
            return null;
        }
        return configMapper.selectOne(new LambdaQueryWrapper<WatermarkConfig>()
                .eq(WatermarkConfig::getModuleCode, moduleCode)
                .last("limit 1"));
    }

    @Override
    public WatermarkConfig getEffectiveConfig(String moduleCode) {
        if (moduleCode == null || moduleCode.isBlank()) {
            // 全局配置仅作为新模块的默认参数模板，绝不直接作用于"无模块归属"的文件。
            // 否则没有 .meta 的历史图（如资料库图片）会被重生成误判为"要加水印"。
            return null;
        }
        if (moduleCode != null && !moduleCode.isBlank()) {
            WatermarkModule module = moduleMapper.selectOne(new LambdaQueryWrapper<WatermarkModule>()
                    .eq(WatermarkModule::getModuleCode, moduleCode)
                    .last("limit 1"));
            if (module != null) {
                // 模块开关关闭 = 该模块不加水印，不再回退全局
                if (!Boolean.TRUE.equals(module.getWatermarkEnabled())) {
                    return null;
                }
                WatermarkConfig c = getModuleConfig(moduleCode);
                if (c != null) {
                    return c;
                }
            } else {
                WatermarkConfig c = getModuleConfig(moduleCode);
                if (c != null) {
                    return c;
                }
            }
        }
        WatermarkConfig global = getGlobalConfig();
        if (global != null && !Boolean.TRUE.equals(global.getEnabled())) {
            return null;
        }
        return global;
    }

    @Override
    public void saveGlobalConfig(WatermarkConfig config) {
        config.setModuleCode(null);
        upsert(config);
    }

    @Override
    public void setModuleEnabled(String moduleCode, boolean enabled) {
        WatermarkModule module = moduleMapper.selectOne(new LambdaQueryWrapper<WatermarkModule>()
                .eq(WatermarkModule::getModuleCode, moduleCode)
                .last("limit 1"));
        if (module != null && !Boolean.valueOf(enabled).equals(module.getWatermarkEnabled())) {
            module.setWatermarkEnabled(enabled);
            moduleMapper.updateById(module);
        }
        WatermarkConfig config = getModuleConfig(moduleCode);
        if (config == null) {
            // 首次开启：用全局默认参数生成模块配置，避免"开关打开但没有可用的水印参数"
            WatermarkConfig created = defaultModuleConfig(moduleCode);
            created.setModuleCode(moduleCode);
            created.setEnabled(enabled);
            configMapper.insert(created);
        } else if (!Boolean.valueOf(enabled).equals(config.getEnabled())) {
            config.setEnabled(enabled);
            configMapper.updateById(config);
        }
    }

    private WatermarkConfig defaultModuleConfig(String moduleCode) {
        WatermarkConfig config = new WatermarkConfig();
        config.setModuleCode(moduleCode);
        if ("product".equals(moduleCode)) {
            config.setText("YQ Wire Mesh");
            config.setColor("#00A2E9");
            config.setOpacity(BigDecimal.valueOf(1));
            config.setFontScale(BigDecimal.valueOf(0.05));
            config.setMode("top-left");
            config.setAngle(0);
            config.setSpacing(3);
            return config;
        }
        WatermarkConfig global = getGlobalConfig();
        config.setText(global != null && global.getText() != null ? global.getText() : "YQ Wire Mesh");
        config.setColor(global != null && global.getColor() != null ? global.getColor() : "#000000");
        config.setOpacity(global != null && global.getOpacity() != null ? global.getOpacity() : BigDecimal.valueOf(0.25));
        config.setFontScale(global != null && global.getFontScale() != null ? global.getFontScale() : BigDecimal.valueOf(0.05));
        config.setMode(global != null && global.getMode() != null ? global.getMode() : "tile");
        config.setAngle(global != null && global.getAngle() != null ? global.getAngle() : -30);
        config.setSpacing(global != null && global.getSpacing() != null ? global.getSpacing() : 3);
        return config;
    }

    @Override
    public void setAllModulesEnabled(boolean enabled) {
        for (WatermarkModule module : listModules()) {
            setModuleEnabled(module.getModuleCode(), enabled);
        }
    }

    @Override
    public void saveModuleConfig(String moduleCode, WatermarkConfig config) {
        config.setModuleCode(moduleCode);
        upsert(config);
        // 模块开关与配置开关保持一致，避免界面勾选框和实际生效状态脱钩
        WatermarkModule module = moduleMapper.selectOne(new LambdaQueryWrapper<WatermarkModule>()
                .eq(WatermarkModule::getModuleCode, moduleCode)
                .last("limit 1"));
        if (module != null && !Boolean.valueOf(config.getEnabled()).equals(module.getWatermarkEnabled())) {
            module.setWatermarkEnabled(Boolean.TRUE.equals(config.getEnabled()));
            moduleMapper.updateById(module);
        }
    }

    private void upsert(WatermarkConfig config) {
        WatermarkConfig existing = (config.getModuleCode() == null)
                ? getGlobalConfig()
                : getModuleConfig(config.getModuleCode());
        if (existing != null) {
            config.setId(existing.getId());
            configMapper.updateById(config);
        } else {
            configMapper.insert(config);
        }
    }

    private float clamp(float v, float min, float max) {
        return Math.max(min, Math.min(max, v));
    }

    private Color parseColor(String hex) {
        if (hex == null || hex.isBlank()) {
            return Color.BLACK;
        }
        String h = hex.trim();
        if (h.startsWith("#")) {
            h = h.substring(1);
        }
        if (h.length() == 3) {
            h = "" + h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
        }
        try {
            return new Color(Integer.parseInt(h, 16));
        } catch (Exception e) {
            return Color.BLACK;
        }
    }
}
