# 执行方案：产品详情首屏对标改造 + 水印/图片引用修复

> 状态：**待用户确认，未改代码**
> 日期：2026-12-26
> 依据：用户 2026-12-26 需求与确认；`AGENTS.md`（方案模板、L0–L3、禁止简化、竞品取样规则）；`UI-INTERACTION-SPEC.md` §3.11 详情首屏、§3.11.1 正文排版；`ADMIN-DESIGN-SPEC.md` §17；线上/代码实测。

---

## 1. 一句话结论

修 3 件事：①产品模块水印“新图生效 + 缺原图提示”（老图不追溯）；②产品附图与正文图纳入图片引用统计，避免误删；③产品详情首屏按竞品重构（左：外框+主图+4 缩略图+hover 放大；右：标题/首屏参数/核心卖点/描述/全宽 Contact），并新增“产品页顶部大图”（复用页面单图机制，1920×400 比例）。

---

## 2. 现状核查（证据）

### 2.1 水印
- 上传时按 `module` 应用：`FileUploadController.writeWithWatermark`（原图写 `uploads-original` + `.meta` 记模块）。
- 重生成依赖原图 + meta：`WatermarkRegenerationService:142`。
- 线上 `watermark_module`：`product=true`；但 `uploads-original` meta 分布：docs 98、home 14、**product 1**、logo 1、factory 1；产品 1 主图 `56212615…png` 无原图。
- 结论：开关正常，**老图缺原图无法补**；新上传（产品编辑页 `module=product`）会生效。

### 2.2 图片引用
- `ImageReferenceServiceImpl.collectReferences()` 仅收集 `product.imageUrl`；**未解析 `galleryImages`（JSON 数组，最多 3）**，也未扫产品 `contentHtml`（新闻正文/资料库已扫）。
- 结果：附图与产品正文图在图片管理中显示“未引用”，可被删除。

### 2.3 详情页
- `ProductDetail.vue:15-58`：主图 + 缩略图，无外框、无放大；右侧仅标题/首屏参数/短描述/单个 Contact。
- `ProductDetail` 无 hero；`PageHeroController` 支持 `page-hero`，后台仅 `home` / `about`（`ImageManager.vue:175-176`）。
- 竞品结构（HTML 实测）：`product-view` = `product-image > a.cloud-zoom`（主图）+ `image-additional` 内 swiper 缩略图 **4 个**（主图+3，`cloud-zoom-gallery` 链接）；`product-summary` = `h1.page_title` → `prod_desc`（要点列表 + 认证图）→ `prod_txt`（描述）→ `prod_btns`（Contact/Datasheet/Guide）；页面上方 `.head_bn_item > img` 为**页面级 banner 1920×400**。
- 竞品 CSS 当前返回 429（限流），精确像素执行首日重测；结构已留档 `docs/competitor-ref/competitor-detail-measured-1440.json`、`competitor-detail-top-1440*.png`。

---

## 3. 目标与非目标

### 目标
1. 水印：新上传主图/附图/正文图按 product 模块即时生效；后台明确“缺原图清单/不可追溯”提示。
2. 引用：`gallery_images` 与产品 `contentHtml` 图片均计入引用，来源标注“产品：X（附图）/（正文）”；删除被拦截。
3. 详情首屏：外框（1px）、主图 1:1、缩略图 4 个（85×85、当前项蓝色描边）、桌面 hover 放大窗（右侧固定、跟随）、移动端无放大。
4. 右侧：标题、首屏参数、核心卖点（按竞品列表样式）、描述、**全宽 Contact 按钮（与描述等宽）**。
5. 产品页顶部大图：图片管理 › 页面单图新增 `products`；详情页全宽渲染，1920×400（4.8:1）裁切。
6. 规范同步：`UI-INTERACTION-SPEC.md` 详情首屏、`ADMIN-DESIGN-SPEC.md` 图片提示（硬规则：后台一致性先行）。

### 非目标
- 不做 Datasheet/Guide 按钮与产品级文件字段。
- 不做认证图、产品级 FAQ/视频。
- 不追溯老图水印；不批量改历史图片。
- 不引入 jQuery/cloud-zoom 依赖。

---

## 4. 备选方案

| 点 | A（采用） | B | 结论 |
|---|---|---|---|
| 放大 | 自研 lens + 固定放大窗 | cloud-zoom + jQuery | A 无依赖、可控移动端 |
| hero | 页面单图 `products`（全站产品统一） | 每产品 hero 字段 | 竞品即页面级；A 无迁移 |
| 老图水印 | 仅新图 + 提示 | 反推原图加水印 | 有二次水印/降质风险，不采用 |
| 卖点样式 | 竞品 `.prod_desc` 单列冒号列表 | 维持 2 列橙色 ✓ | 用户要求对齐竞品，采用 A |
| CTA | 全宽（=描述列宽） | 固定 200px | 用户要求加宽，采用全宽 |

---

## 5. 用户操作路径

- 后台上传产品图（主图/附图/正文）→ 产品水印开启时即时带水印；关闭时恢复原图。
- 图片管理 › 页面单图 › 新增 `products`（产品页顶部大图），填 1920×400 图 → 详情页顶部立即显示。
- 图片管理 › 所有图片：附图显示引用来源，不可删。
- 前台详情：左图库切换/悬停放大，右信息与全宽 CTA；移动端单列。

---

## 6. 文件级改动

| 文件 | 改动 |
|---|---|
| `backend/.../ImageReferenceServiceImpl.java` | 解析 `galleryImages`（JSON 数组）与 `contentHtml` 的 `/uploads/x`；来源标签区分主图/附图/正文 |
| `frontend/src/views/Public/ProductDetail.vue` | hero（pageHeroes `products`）；图库外框/缩略图/放大 lens；右侧结构与样式；CTA 全宽；移动端适配 |
| `frontend/src/views/Admin/ImageManager.vue` | 页面单图新增 `products` 选项；提示“建议 1920×400，铺满裁切，主体居中偏右” |
| `frontend/src/views/Admin/ProductEdit.vue` | 附图上限提示与竞品一致（主图+3），无逻辑变更 |
| `frontend/src/style.css` | 详情首屏样式（外框、缩略图、lens、CTA、卖点列表） |
| `UI-INTERACTION-SPEC.md` §3.11 / `ADMIN-DESIGN-SPEC.md` | 新详情规范与后台提示；记录竞品实测值 |
| 测试 | 新增 `req48-detail-ui-test.mjs`、`req48-image-ref-test.mjs`、`req48-watermark-test.mjs` + 线上同名脚本 |
| 数据库 | 无迁移（hero 复用 `factory_image`；附图 JSON 不变） |

---

## 7. 数据与权限

- 无新表/字段/权限点。
- 引用统计为实时计算，无需回填。
- 水印仅影响新上传；无历史数据修改。
- 备份：改造前 `mysqldump` 产品表；上线前记录产品 1/附图样本，测后恢复。

---

## 8. 测试用例矩阵（L1 摘要）

**详情 UI（约 22 条）**
1. 外框 1px、颜色与竞品一致；主图 1:1。2. 4 缩略图 85×85、间距 12、当前项蓝框。3. 点击缩略图切主图。4. hover 出放大窗（尺寸/位置/跟随）。5. 移出隐藏。6. 390 无放大、单列、无横滚。7–9. 右列标题/参数/卖点/描述。10. CTA 宽度 = 描述宽度（±1px）、高 48。11. hero 显示 1920×400 比例、cover。12. 后台改 hero → 前台变。13–22. 空图/单图/超长名/缺参数等负向。

**图片引用（约 10 条）**
1–3. 上传 3 张附图 → 图片管理 3 条 used，来源“产品：X（附图）”。4. 正文插图 → used。5. 删除被拦截 400。6. 移除附图后变未引用。7. 主图来源标注。8–10. 多产品同图、资料库图不受影响。

**水印（约 8 条）**
1. 开启 product，新上传 → `uploads/x` 与 `uploads-original/x` 字节不同。2. 关闭 → 恢复原图。3. 附图同样生效。4. 老图无原图 → 后台提示、不报错。5. 参数变更重生成（有原图样本）。6–8. PNG/JPG/超限失败回退。

**回归**：products 25/25、home 11/11、p4b 19/19、P2 30/30、路由 81/81（三视口）、e2e 14/14、role 11/11。

---

## 9. 风险与回滚

| 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 竞品 CSS 429，像素无法实测 | 高 | 中 | 执行首日先补测；用已存 HTML 结构 + 现有规范做基线，测到再定稿 |
| 放大镜在 Safari/触屏异常 | 中 | 中 | pointer 事件 + 触屏禁用；390 回归 |
| 预渲染导致 hero 不即时 | 中 | 中 | 客户端导航验证；必要时 hero 走 public API no-store |
| 老图无法水印引发预期差 | 高 | 低 | 后台明确文案；交付说明 |
| 引用统计误伤性能 | 低 | 低 | 复用现有 collectReferences 遍历，附图解析为轻量 JSON |
| 回滚 | — | — | 纯前端 + 单后端类，分提交 revert；无数据迁移 |

---

## 10. 工时与消耗

竞品补测 1h + 后端引用 1.5h + hero 2h + 图库/放大 6h + 右列样式 3h + 测试 5h + 上线 1.5h ≈ **20h（2.5 天）**，token 180k–220k。

---

## 11. 可量化验收

1. 竞品对照：1920/1440/390 截图逐项对照，差异 ≤5%（结构/间距/字号/颜色/边框）。
2. 缩略图 4 个、85×85、当前项描边；hover 放大窗出现且尺寸/位置符合实测。
3. CTA 宽度 = 描述列宽（±1px），高度 48。
4. hero 1920×400 比例，后台 `products` 修改后前台生效。
5. 附图 3/3 均显示引用，删除拦截 400。
6. 开启水印后新上传图片 100% 带水印；关闭恢复；老图提示存在。
7. 本地 L0–L3 全绿；线上 L0–L3 全绿（含临时产品写入并恢复）。

---

## 12. 上线步骤

本地改 → L0（3307/8082/前端）→ L1 → L2（路由 81/81、e2e 14/14）→ L3（ADMIN 改产品/hero→前台→改回、SALES 越权、访客）→ 提交 → 推送 → Actions 绿 → 服务器 pull + 重建 + `deployed_sha` → 线上 L0–L3（详情对照、引用、水印、路由 66/66）→ 回写执行文档。

---

## 13. 待确认（2 点）

1. **CTA 口径**：按“只保留 Contact Us、宽度=描述全宽”执行（我按此理解），确认？
2. **核心卖点样式**：改为竞品风格（单列、16px/1.6、前置 `:` 小标记、无橙框），确认？

---

## 14. 执行结果（2026-12-26）

- 提交：`34889f9`（详情改版 + 附图/正文引用）；Actions #282 绿色；服务器 `deployed_sha=34889f9`。
- 后端：`ImageReferenceServiceImpl` 解析 `galleryImages`（JSON）+ 产品 `contentHtml`，附图/正文图均计入引用。
- 前端：`ProductDetail.vue` hero（page-hero `products`，1920×400）、42% 图库/1px 外框/4 缩略图/hover lens+放大窗、右列 45px 标题/黑点参数/单列卖点/描述上边框/全宽 44px Contact；`ImageManager` 新增 `products` 选项与 1920×400 提示。
- 规范：`UI-INTERACTION-SPEC.md` §3.11.2、`ADMIN-DESIGN-SPEC.md` §17.6。
- 本地：详情/引用 **25/25**、水印 **3/3**、路由 **81/81**、e2e **14/14**、P2 **30/30**、role **11/11**、p4b **19/19**、products **25/25**、home **11/11**。
- 线上：详情 **16/16**（临时改产品 1 附图/卖点 + 新建 hero → 验证 → 全部恢复）、路由 **66/66**、L0 200/401/容器 Up；水印只读证据：product meta 文件 `uploads` 与 `uploads-original` MD5 不同。
- 截图：`docs/ours-ref/req48-detail-{1440,390}.png`、`req48-detail-online-{1440,390}.png`。

---

## 15. 修订（2026-12-26 用户反馈）

- Hero：宽度与首页轮播一致（全宽 100%），高度桌面 **560**（首页 640，略低）、≤1024 420、≤768 320；后台提示改为 1920×640。
- 缩略图：改为**只要存在图片就显示**（主图也作为第 1 张缩略图），不再要求“至少 2 张”；此前生产产品 gallery_images 全为空，所以看不到附图缩略图（渲染本身正常，UI 文件上传保存已验证）。
- 验收更新：hero 宽=视口、高 560；单图产品也能看到 1 张缩略图。
