package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@TableName("watermark_config")
public class WatermarkConfig {
    @TableId(type = IdType.AUTO)
    private Long id;
    /** 模块编码，null 表示全局默认配置 */
    private String moduleCode;
    private String text;
    private String color;
    private BigDecimal opacity;
    private BigDecimal fontScale;
    /** center 单条居中 / tile 平铺铺满 */
    private String mode;
    private Integer angle;
    /** 平铺间距，单位为字号的倍数 */
    private Integer spacing;
    private Boolean enabled;
    /** 是否绘制文字描边（取文字色反色），保证深浅背景都能看清 */
    private Boolean outlineEnabled;
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;
    @TableField(fill = FieldFill.UPDATE)
    private LocalDateTime updateTime;
}
