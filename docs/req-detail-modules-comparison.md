# 产品详情模块竞品截图对照（2026-12-27）

竞品基准：`https://www.slocable.com.cn/slocable-2000v-aluminum-pv-cable-4-240mm%C2%B2-tuv-certified-product/`

## 截图证据

| 模块 | 竞品（1920/1440/390） | 我方（1920/1440/390） |
|---|---|---|
| 整页 | `docs/competitor-ref/slocable-2000v-detail-{width}.png` | `docs/ours-ref/req-detail-modules-full-{width}.png` |
| 工艺 | `docs/competitor-ref/slocable-2000v-process-1440.png`（页面内整图，3×3） | `req-detail-modules-process-{width}.png` |
| 包装 | `docs/competitor-ref/slocable-2000v-packing-1440.png`（页面内整图，2×3） | `req-detail-modules-packing-{width}.png` |
| 安装问答 | `slocable-2000v-installation-{width}.png` | `req-detail-modules-installation-{width}.png` |
| Related Products | `slocable-2000v-related-products-{width}.png` | `req-detail-modules-related-products-{width}.png` |
| Related News | `slocable-2000v-related-news-{width}.png` | `req-detail-modules-related-news-{width}.png` |

## 对照结论

| 项 | 竞品 | 我方 | 结论 |
|---|---|---|---|
| 工艺列数/比例 | 3 列；单格约 6:5；圆角约 8px；标题居中 | 3 列；6:5；圆角 8px；标题 16/700 居中；说明可选 | 结构一致；竞品为单张 3×3 信息图，我方为可配置卡片，上限 6 项（方案已确认） |
| 包装列数/比例 | 2 列；单格约 3:2；圆角约 8px | 2 列；3:2；圆角 8px；标题 16/700 | 一致 |
| 安装问答 | Q/A 纵向列表，问题与答案同段展开 | Q 圆形徽标 + 问题 16/700，答案 15/1.75，静态展开 | 结构一致；竞品截图 CSS 未加载，仅按结构对照 |
| Related Products | 4 卡 | 4 卡，同类优先、其余随机 | 数量一致；随机为本次确认的新增逻辑 |
| Related News | 2 条链接列表 | 2 张横向卡（160×100 缩略图 + 标题 + 日期） | 数量一致；卡片化沿用本站设计体系 |

## 视觉差异（compare_images）

- 工艺：high 项为“竞品 3×3 vs 我方 2 行”，属已确认的 6 项上限与可编辑化差异；图片直角为截图缩放观感，CSS 实际 `border-radius: 8px` + `overflow: hidden`。
- 包装：工具将我方截图识别为“页面列表”，因元素截图包含固定头部/相邻区块；实际 DOM 为独立 `2×3` 网格。
- 品牌色/字体族按本站令牌，未复制竞品蓝色主题。

## 线上复核（2026-12-27）

- 线上 1920/1440/390 元素截图：`docs/ours-ref/req-detail-modules-online-{process,packing,installation,related-products,related-news}-{width}.png`（使用真实产品图填充 6/6/6 项）。
- 线上实测：工艺 3 列、6:5 圆角卡片；包装 2 列、3:2；安装问答静态展开；Related Products 4 卡；Related News 2 卡；390 无横滚、H1=1。
- 与竞品差异仅保留：竞品工艺为单张 3×3 信息图，我方为最多 6 项可配置卡片（方案已确认）；其余模块结构与比例一致。
