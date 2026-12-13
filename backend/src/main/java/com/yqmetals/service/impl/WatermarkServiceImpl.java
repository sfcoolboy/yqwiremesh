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
            g.setFont(new Font("SansSerif", Font.BOLD, fontSize));

            float alpha = clamp(config.getOpacity() != null ? config.getOpacity().floatValue() : 0.1f, 0f, 1f);
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, alpha));
            g.setColor(parseColor(config.getColor()));

            int angle = config.getAngle() != null ? config.getAngle() : 0;
            int spacing = config.getSpacing() != null ? config.getSpacing() : 3;
            String mode = config.getMode() != null ? config.getMode() : "tile";

            if ("center".equalsIgnoreCase(mode)) {
                drawCenter(g, text, w, h, angle);
            } else {
                drawTile(g, text, w, h, angle, spacing, fontSize);
            }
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
        g.drawString(text, (w - textWidth) / 2, (h - textHeight) / 2 + fm.getAscent());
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
        if (moduleCode != null && !moduleCode.isBlank()) {
            WatermarkModule module = moduleMapper.selectOne(new LambdaQueryWrapper<WatermarkModule>()
                    .eq(WatermarkModule::getModuleCode, moduleCode)
                    .last("limit 1"));
            if (module != null && Boolean.TRUE.equals(module.getWatermarkEnabled())) {
                WatermarkConfig c = getModuleConfig(moduleCode);
                if (c != null) {
                    return c;
                }
            }
        }
        return getGlobalConfig();
    }

    @Override
    public void saveGlobalConfig(WatermarkConfig config) {
        config.setModuleCode(null);
        upsert(config);
    }

    @Override
    public void saveModuleConfig(String moduleCode, WatermarkConfig config) {
        config.setModuleCode(moduleCode);
        upsert(config);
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
