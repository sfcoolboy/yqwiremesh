# 产品详情页模块化扩展（分类级配置）

> 竞品参考：`https://www.slocable.com.cn/slocable-2000v-aluminum-pv-cable-4-240mm%c2%b2-tuv-certified-product/`
> 竞品实测：Production Process 与 Packaging transportation 为两张整图：
> - `https://www.slocable.com.cn/uploads/Production-Process1.png`：3 列 × 3 行，图片约 6:5，圆角约 8px，图片下方居中粗体标签；
> - `https://www.slocable.com.cn/uploads/packaging.png`：2 列 × 3 行，图片约 3:2，圆角约 8px，无文字；
> - FAQ：Q 徽标 + 问题 + A 答案，纵向列表；Related Products 4 卡；Related News 2 条（缩略图 + 标题）。

## 1. 一句话结论
按**产品分类**维护 3 个详情模块（工艺 6 步、包装运输 6 项、安装问答 ≤10 条），产品详情页按所属分类自动展示；同时改造 Related Products 补足逻辑、新增 Related News（关键词匹配，不区分大小写）。需要迁移与上线，预计 4–5 个工作日。

## 2. 现状核查（证据）
- 详情页顺序：首屏 → 规格 → 正文 → GEO → Related Products（`frontend/src/views/Public/ProductDetail.vue:72-114`）。
- Related Products 现状：同类目优先、其余按接口原顺序补到 4 个，**无随机**（`ProductDetail.vue:401-407`）。
- 详情页无 Related News。
- 产品详情已加载所属分类完整对象（`ProductDetail.vue:167-183` 按 `detail.categoryId` 匹配 `categories`），分类数据可直接承载 3 个模块。
- 分类表无详情模块字段：`Category` 现有 nameEn/slug/description/specs/contentSections/imageUrl 等（`backend/.../entity/Category.java`）。
- 新闻分类是新闻自身分类（Company News 等），与产品类目无关（`NewsEdit.vue:21-22`，DB 实测 3 类）。
- 产品列表操作仅 查看/编辑/下线/删除（`Products.vue:46-49`）。
- 可复用：FAQ 手风琴结构（`FAQ.vue:16-22`）；图片上传模块 `product`。
- 迁移：Liquibase 已到 `033-product-key-features`。

## 3. 目标与非目标
- 目标：
  1. 3 个模块按**分类**配置，同分类产品共享；不同分类互不影响。
  2. 产品管理行内「详情配置」跳转到该产品所属分类的配置页。
  3. 前台按顺序渲染：正文/GEO → Technological Process → Packing Transportation → Installation Keynotes → Related Products → Related News；空模块隐藏。
  4. Related Products：同类优先，不足 4 个用其它类目随机补足。
  5. Related News：关键词匹配（大小写不敏感）三层优先级取 2 条。
- 非目标：不改 hero/首图；不做产品级单独覆盖（本期统一走分类）；不做富文本/表格；不做拖拽排序（用上/下移）；不改新闻编辑页。

## 4. 备选方案
### 4.1 存储位置
| 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|
| A 分类表新增 3 个 TEXT/JSON 列 | 分类级共享天然成立；详情页已加载分类；无联表 | 分类表变宽 | **推荐** |
| B 新建 `category_detail_config` 表 | 结构清晰 | 新增服务/Mapper，收益不足 | 不推荐 |

### 4.2 安装问答展示
| 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|
| A 静态 Q/A 列表（竞品同款） | 与竞品一致、信息全展开 | 页面变长 | **推荐** |
| B 手风琴（复用站内 FAQ） | 节省高度 | 与竞品不同 | 备选 |

### 4.3 Related News 数据来源
| 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|
| A 服务端接口 `/api/products/{slug}/related-news` | 规则集中、可测；不用下发全部新闻正文 | 新增接口 | **推荐** |
| B 前端拉全部新闻计算 | 无后端改动 | 首屏传输大、规则分散 | 不推荐 |

## 5. 用户操作路径
- 后台：产品管理 → 某产品行「详情配置」→ 若产品未设分类则提示先设分类 → 进入 `/admin/categories/:categoryId/detail-config`：
  - 工艺流程：最多 6 项，上传图（4:3 建议 800×600）、标题、说明（可选）、上/下移、删除；
  - 包装运输：最多 6 项，上传图（3:2 建议 900×600）、标题、说明、上/下移、删除；
  - 安装要点：最多 10 条，问题 + 答案（多行纯文本）、上/下移、删除；
  - 保存 → “已保存，网站约 2–10 分钟更新”。
- 前台：同分类所有产品自动展示该配置；无配置的分类不显示对应模块。
- 新闻：**不改编辑页**；系统按关键词自动匹配。

## 6. 文件级改动清单
### 后端
- 迁移 `034-category-detail-modules`：`category` 新增 `process_steps TEXT`、`packing_items TEXT`、`installation_faqs TEXT`。
- `Category` 实体新增 3 字段。
- `CategoryController`（或新 `CategoryDetailConfigController`）：
  - `GET /api/admin/categories/{id}/detail-config`（`product.view`）；
  - `PUT /api/admin/categories/{id}/detail-config`（**`product.edit`**，已确认）；
  - 校验：工艺/包装 ≤6、问答 ≤10；图片必须 `/uploads/`；标题/说明/问答长度上限；保存触发 `rebuildService.enqueue("CATEGORY", "更新产品详情配置 类目X")`。
- `RelatedNewsController`：`GET /api/products/{slug}/related-news`，返回 2 条（规则见 §8）。
- `ImageReferenceServiceImpl`：把分类 `processSteps`、`packingItems` 的图片纳入引用统计，防止清理误删。
- 迁移前备份生产库；本地 3307 先验证。

### 前端
- 新增 `frontend/src/views/Admin/CategoryDetailConfig.vue`：三面板配置、图片上传（`product` 模块）、计数、上/下移、未保存拦截、保存状态。
- `Products.vue`：行操作新增「详情配置」（`canEdit`；无分类时提示）。
- `ProductEdit.vue`：页头新增「详情配置」。
- `router/index.ts`：新增 `/admin/categories/:id/detail-config`。
- `ProductDetail.vue`：
  - 从 `category` 读取 3 个模块；
  - Process：3×2 网格，图 4:3，序号 01–06，图下标题（居中 16/700）+ 说明（14/#555）；
  - Packing：2×3 网格，图 3:2，圆角 8，图下标题（16/700）+ 说明（14/#555）；
  - Installation：静态 Q/A 列表，Q 圆标 + 问题 16/700 + 答案 15/1.75，#333，条目间 1px 分割；
  - Related Products 随机补足；Related News 2 条。
- `api/index.ts`：详情配置、related-news 接口。
- `utils/detailSections.ts`：JSON 解析/默认值/限制常量。
- 样式：沿用 `yq-section-head`；新增区块样式与 900/390 断点。

### 测试与文档
- `scripts/local-test/category-detail-modules-test.mjs`（接口/边界/引用/空值）。
- `scripts/local-test/category-detail-modules-ui-test.mjs`（后台配置→前台三视口→SALES 越权）。
- `scripts/local-test/product-related-logic-test.mjs`（产品补足 + 新闻四层）。
- `scripts/online-test/category-detail-modules-online-test.mjs`。
- `UI-INTERACTION-SPEC.md`、`ADMIN-DESIGN-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`、本文件。

## 7. 数据与权限影响
- 新增 3 列均可空：历史分类无配置 → 前台不显示，零视觉变化。
- 配置按分类共享；产品改分类后自动切换为“新分类的配置”（旧分类配置仍保留）。
- 权限：配置页入口与接口统一使用 **`product.edit`**（已确认）。该权限已存在于角色权限管理「产品管理 › 编辑产品」；执行时核对 **ADMIN 已勾选、SALES 未勾选**，并在验收中断言（无需新增权限点/迁移）。
- 无新表、无数据回填；迁移前 `mysqldump` 备份。

## 8. 展示逻辑（重点）
### 8.1 Related Products（恒为 4 个，不足则少）
1. 数据源：已发布产品（`api.products.list()`），排除当前产品。
2. 第一优先：当前产品所属分类（`categoryId` 相同），按后台 `sort` 升序、`id` 升序，取最多 4 个。
3. 不足 4 个：从其它分类剩余产品中**随机**抽取补足；不重复。
4. 随机时机：静态预渲染/SSR 使用“同类 + 其它按 sort”的确定性顺序；页面挂载后在前端随机打乱“其它分类”部分，保证水合一致且每次访问可不同。
5. 分类为空或产品总数不足 4：按实际数量展示。
6. 卡片样式：沿用现有 `yq-product-card`（1:1 图 + 名称 + MORE），不新增样式。

### 8.2 Related News（恒为 2 条，按层补齐）
数据源：已发布新闻（标题、slug、摘要、正文、封面、publishDate），关键词匹配**不区分大小写**，匹配前去除 HTML 标签并统一小写。

- **第 1 层（类目相关）**：新闻文本包含当前分类的完整英文名（如 `Steel Grating`）或 slug 短语（`steel grating`）。命中集合随机取 2。
- **第 2 层（本类目产品相关）**：新闻文本包含当前分类下任一产品名称（完整名称，大小写不敏感）。若第 1 层不足 2 条，用本层补齐。
- **第 3 层（今年产品相关）**：新闻文本包含任一分类下的产品名称，且 `publishDate` 在**当前自然年**内。若仍不足，用本层补齐。
- **兜底层**：仍不足 2 条时，取发布时间最新的已发布新闻补齐。
- 去重：同一条新闻只出现一次；随机在同一层候选内进行。
- 返回字段：id、title、slug、summary、coverImageUrl、publishDate；前台显示 2 张横向卡（缩略图 160×100 + 标题 + 日期），390 单列。
- 说明：只在“产品名/分类英文全名或 slug 短语”层级匹配，**不拆成 steel、grating 这类通用单词**，避免误配。

### 8.3 三个模块展示
- 读取当前产品所属分类的配置（**Installation Keynotes 同样按分类配置**）；模块为空时整段隐藏（标题也不显示）。
- Process：最多 6 项，3 列 × 2 行；图片 4:3 圆角 8；序号 01–06；标题居中 16/700；说明 14/#555，可选（留空只显示图片+标题）。
- Packing：最多 6 项，2 列 × 3 行；图片 3:2 圆角 8；标题 16/700；说明 14/#555，可选。
- Installation：静态 Q/A 列表（已确认，竞品同款，不做折叠）；Q 为 28×28 圆形徽标，问题 16/700，答案 15/1.75；条目底部分割线；容器最大宽 1000。
- “说明”为前台可见文本，用于客户阅读与 SEO/GEO 文字覆盖；不会写入 meta description/JSON-LD，不强制填写。

### 8.4 模糊匹配口径（已确认）
- 不区分大小写；
- 单复数等价（`grating` = `gratings`）；
- 连字符/空格/全半角差异等价（`steel-grating` = `steel grating`）；
- 词序不同可匹配（关键单词都出现即可）；
- **不做拼写错误容错**（如 `gratng`）；不拆 `steel`、`grating` 等通用单词单独匹配。

### 8.5 随机与“每次不一样”
- Related Products：SSR 固定顺序；挂载后随机打乱其它分类补位项；用 `sessionStorage` 记录上次顺序，尽量避开连续两次完全一致（候选不足 2 个时无法保证）。

## 9. 测试用例矩阵
### 9.1 竞品截图对照（2026-12-27 用户硬性要求）
- 对照对象：`https://www.slocable.com.cn/slocable-2000v-aluminum-pv-cable-4-240mm%c2%b2-tuv-certified-product/`
- 截图要求（每个视口 1920 / 1440 / 390 各一套）：
  - 竞品整页截图：`docs/competitor-ref/slocable-2000v-detail-{viewport}.png`
  - 竞品模块截图：Production Process、Packaging transportation、Frequently Asked Questions、Related Products、Related News 各一张。
- 我方截图：本地与线上各一套，`docs/ours-ref/req-detail-modules-{module}-{viewport}.png`。
- 对照方式：
  1. 逐模块并用 `compare_images` 做视觉差异检查；
  2. 实测列数、图片比例、圆角、间距、标题字号/字重、文字对齐；
  3. 差异分 high/medium/low 记录；high/medium 必须修复后重新截图复核，low 需说明原因。
- 验收：三个视口的对应模块在“结构、比例、字号层级、对齐方式”上与竞品一致；允许差异仅限品牌色/字体族/我们既有设计令牌，并在对照表中逐条说明。

### 9.2 用例矩阵
| # | 数据/操作 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|
| 1 | A 分类配 6 工艺 | 前台 A 分类产品显示 6 项、序号 01–06 | modules-test | 清空配置 |
| 2 | A 分类第 7 项 | 400“最多 6 项” | modules-test | — |
| 3 | 缺图/标题超长 | 400 精确提示 | modules-test | — |
| 4 | B 分类不同配置 | A/B 产品各显示各自配置，互不串 | modules-test | 清空 |
| 5 | 包装 6 项 / 第 7 项 | 显示 6；400 | modules-test | — |
| 6 | 问答 10 条 / 11 条 | 显示 10；400 | modules-test | — |
| 7 | 配置图片引用 | 图片管理已引用；一键清理 0 误删 | modules-test | 删图 |
| 8 | 空配置 | 三模块均不渲染 | modules-test | — |
| 9 | 同类 2 个产品 | Related 4 个，前 2 同类 | related-logic-test | 删测试产品 |
| 10 | 同类 ≥4 | 4 个全同类 | related-logic-test | 同上 |
| 11 | 新闻含类目名（大小写混合） | 命中第 1 层 | related-logic-test | 删新闻 |
| 12 | 新闻含本类产品名 | 第 2 层补齐 | related-logic-test | 同上 |
| 13 | 新闻仅含其它类产品名（今年） | 第 3 层命中 | related-logic-test | 同上 |
| 14 | 无任何关键词 | 兜底最新 2 条 | related-logic-test | 同上 |
| 15 | 后台配置页增删改/上移/保存/刷新 | 持久化、计数、未保存拦截 | modules-ui-test | 还原 |
| 16 | 1920/1440/390 | 无横滚、H1=1、3/2/1 列正确 | modules-ui-test | 截图 |
| 17 | SALES 越权 | 无入口、直接访问被重定向；接口 403 | modules-ui-test | 删账号 |
| 18 | 角色权限管理 | ADMIN 已勾选「编辑产品」；SALES 未勾选；勾选后可访问配置页 | modules-ui-test | 恢复角色 |

## 10. 风险与回滚
| 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 迁移失败 | 低 | 站点不可用 | 本地先验、备份、低峰执行 |
| 分类共享导致误改其它产品 | 中 | 同分类产品同时变化 | 配置页明确提示“本配置对该分类所有产品生效” |
| 新闻关键词误配 | 中 | 推荐不准 | 只匹配全名/短语；用例覆盖大小写与边界 |
| 随机导致 SSR 不一致 | 中 | 水合警告 | SSR 确定性、挂载后随机 |
| 图片未被引用统计 | 中 | 被清理 | 同步 ImageReferenceService + 用例 |
| 配置页面过长 | 低 | 操作效率 | 分区折叠/计数与上移下移 |

回滚：revert 代码；迁移列保留（NULL 无影响）。

## 11. 验收标准
- 同分类 2 个产品显示同一套配置；不同分类互不影响；空模块隐藏。
- 6/6/10 可保存，第 7/7/11 返回 400；配置图片在图片管理为已引用。
- Related Products 恒 4（不足除外），同类优先、其它随机；两次挂载顺序可不同。
- Related News 恒 2，四层规则逐条可复现，大小写不敏感。
- 1920/1440/390 无横滚、H1=1；后台配置页可完整操作。
- **竞品截图对照**：三个视口下 5 个对应模块均完成截图对照；high/medium 差异为 0，low 差异有书面说明。
- 本地 L0–L3、线上 L0–L3 全过，测试数据清理无残留。

## 12. 上线步骤与线上验证
1. 本地 3307 迁移 + 全部测试 + `vue-tsc`/`vite build`。
2. 生产库备份 → 提交/推送 → Actions 绿色。
3. 服务器拉取 + 重建 + 写 `deployed_sha`。
4. 线上：首页 200/管理 401；选一个分类配 6+6+10 → 同分类产品客户端导航验证 → 恢复空；两个分类交叉验证；Related 与新闻四层用测试数据验证后删除；SALES 越权；三视口截图。

## 已确认决策（2026-12-27）
1. 三模块按**分类**配置，同分类产品共享；Installation Keynotes 同样按分类配置。
2. 工艺/包装：图片 + 标题必填 + **说明可选**；说明用于客户阅读与 SEO/GEO 文字覆盖，不写入 meta/JSON-LD。
3. Installation Keynotes 使用**静态 Q/A 列表**（竞品同款，不折叠）。
4. 权限使用既有 **`product.edit`**；该权限已在角色权限管理中，执行时验证 ADMIN 有、SALES 无；不新增权限点。
5. Related Products 每次浏览随机（SSR 固定、挂载后随机，sessionStorage 避免连续重复）；相关新闻按四层关键词逻辑。
6. 新闻关键词支持大小写/单复数/连字符/词序差异，不做拼写容错；不拆通用单词。

## 执行记录（2026-12-27）

- 迁移：`034-category-detail-modules`（category 新增 process_steps / packing_items / installation_faqs）。
- 后端：`CategoryDetailConfigController`（GET product.view / PUT product.edit，6/6/10 与图片/长度校验，保存触发 CATEGORY 重建）；`RelatedNewsController`（四层匹配、去重、最多 2 条）；分类模块图片纳入 `ImageReferenceServiceImpl`。
- 前端：`CategoryDetailConfig.vue` + 路由 + 产品列表/编辑入口；`ProductDetail.vue` 三模块、Related 随机、Related News 卡片；`utils/detailSections.ts`。
- 本地：分类配置 API 16/16、UI 32/32、相关新闻 9/9、路由 84/84、e2e 14/14、`vue-tsc` + `vite build` 通过。
- 截图：竞品/我方 1920/1440/390 存 `docs/competitor-ref/slocable-2000v-*`、`docs/ours-ref/req-detail-modules-*`；对照结论见 `docs/req-detail-modules-comparison.md`。
- 与竞品的有意差异：竞品工艺为单张 3×3 信息图，本方案按已确认上限 6 项可配置卡片；包装 2×3、安装 Q/A 静态列表结构一致。

---

# 修复方案：详情模块视觉对齐与图片比例自适应（2026-12-28，用户已确认执行）

## 1. 一句话结论
修复钢铁格栅分类详情页：工艺/包装图片固定比例裁切水印、工艺/包装标题、Installation Keynotes 样式、Related News 结构、保存后即时效，并补齐有效基准截图与真实数据视觉验收规则。影响同分类所有产品，需提交上线。

## 2. 现状核查（证据）
- 线上 `stainless-steel-bar-grating`（id=3，categoryId=1 Steel Grating）：工艺 3 项、包装 2 项、安装问答 2 条；5 张配置图均 200 image/png，工艺原图 770×770 / 490×490 / 857×857，均方图且左上角带水印。
- 裁切根因：`ProductDetail.vue:625` `.process-thumb{aspect-ratio:6/5;overflow:hidden}`、`:631` `.packing-thumb{aspect-ratio:3/2}`，图片 `object-fit:cover`，770 方图上下被裁约 12.5%，左上水印被裁；后台提示 `CategoryDetailConfig.vue:20/56` 要求 6:5(900×750)/3:2(900×600) 并“铺满裁切”。
- 标题：四模块共用 `.yq-section-head`（`ProductDetail.vue:96/109/120/152`，`style.css:399-401` 20px/700 左对齐）。
- 竞品实测（`docs/competitor-ref/req43-style02.css`）：`.prod_title` 48px 居中（`:574-575`）；FAQ 白色答案盒 18px/1.667、问题 26px `#0198eb`、Q 圆 68×68/35px/右距 30px、条目间距 35px（`:612-618`）；Related News 双列 49%、上图下文、标题 26px `#333` 居中、无日期（`:631-635`）。
- 即时性：`CategoryDetailConfigController.java:56-89` 保存仅 `rebuildService.enqueue("CATEGORY")`；`ProductDetail.vue` 仅加载时读取分类配置，保存需等预渲染 2–10 分钟。
- 验收缺口：`category-detail-modules-ui-test.mjs` 用 1×1 假图与 6/6/10 合成数据，仅断言数量/列数/无横滚；`category-detail-modules-online-test.mjs` 注入 2/2/2 合成配置；`docs/req-detail-modules-comparison.md:22` 写“竞品截图 CSS 未加载，仅按结构对照”。
- 已核对文档：`AGENTS.md`、`UI-INTERACTION-SPEC.md`、`ADMIN-DESIGN-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`、`SEO-EXECUTION-PLAN.md`、`spec/product-detail-modules/plan.md`、`docs/req-detail-modules-comparison.md`、`docs/competitor-ref/req43-style02.css`、上述脚本与三处源码。

## 3. 目标与非目标
目标：① 工艺/包装图按原图比例完整展示、不裁剪水印、不要求预处理；② 工艺/包装统一蓝色斜切横幅；③ Installation Keynotes 仅改样式且标题文字不变；④ Related News 双列上图下文、去掉日期与 `News ›`；⑤ 保存后前台刷新即时生效；⑥ 补齐有效基准截图与真实数据视觉断言，并写入文档。
非目标：不改 DB/迁移/后端接口；不改后台表单/权限逻辑（仅提示文案）；不新增裁切/水印生成功能；不动 hero/规格/正文/Related Products/其它页面及全局 `.yq-section-head`；不强制卡片等高；不重传或处理现有图片；不改 FAQ 标题文字。

## 4. 备选方案
- 图片比例：A 原图比例自适应（推荐，水印零丢失、任意图直传；取舍同排可能不等高）；B 固定容器 contain（整齐但留白）；C cover 顶部对齐（仍裁底部）。
- 即时刷新：A 挂载后拉最新分类配置覆盖 SSR（推荐，立即生效）；B 维持异步重建（延迟 2–10 分钟）。
- 模块标题：A 工艺/包装横幅 + FAQ/新闻居中大标题（推荐，对齐竞品）；B 只改包装（标题体系不统一）。
- FAQ：A 按竞品实测 CSS 重写（推荐）；B 保留紧凑列表仅换色（层级差距仍在）。
- Related News：A 双列上图下文无日期（推荐）；B 保留横向小卡（结构差距未解）。

## 5. 用户操作路径
- 后台：产品管理→「详情配置」→工艺/包装上传任意尺寸比例图片并填标题/说明→保存；提示说明“任意尺寸/比例均可上传，前台按原图比例完整展示、不裁剪水印”。
- 生效：保存后前台普通刷新立即显示；预渲染仍后台异步重建。
- 前台：产品详情页依次看到蓝色横幅工艺/包装、原比例图片与水印、居中标题 Installation Keynotes + 白卡 FAQ、双列上图下文 Related News（无日期）。

## 6. 文件级改动清单
- `frontend/src/views/Public/ProductDetail.vue`：模块模板/局部样式/图片原比例/挂载刷新/去日期。
- `frontend/src/views/Admin/CategoryDetailConfig.vue`：`:20`、`:56` 图片提示文案。
- `scripts/local-test/category-detail-modules-ui-test.mjs`：新增真实图片加载/原比例/横幅/FAQ/新闻样式/390 断点/接口 no-store/模块截图断言。
- `scripts/online-test/category-detail-modules-online-test.mjs`：新增保存后即时刷新、合成数据样式断言、恢复后真实配置视觉复核与三视口模块截图。
- `AGENTS.md`、`UI-INTERACTION-SPEC.md`：有效基准截图与真实数据视觉验收硬规则。
- `spec/product-detail-modules/plan.md`、`docs/req-detail-modules-comparison.md`：本方案、有效对照与结果。
- `FEATURE-EXECUTION-PLAN.md`（本地私有）：执行记录。

## 7. 数据与权限影响
无表/字段/迁移/默认值；无需 DB 备份；现有图片文件不删不改；沿用 `product.edit`/`product.view`，无新增权限/审计动作；测试仅快照并原样恢复分类配置。

## 8. 测试用例矩阵（脚本对应）
1. 真实/合成配置图片 `complete&&naturalWidth>0`、显示比例误差≤1%、`objectFit!==cover`（local + online）。
2. 工艺/包装横幅 68px/34px/白字/渐变；390 48px/22px（local + online）。
3. FAQ 标题 48px 居中/下边距 50px、Q 68×68/35px、问题 26px 主色、答案白底 18px/padding 15px 7% 15px 25px、条目间距 35px；390 24px/40px/18px/14px（local + online）。
4. Related News 2 列 49%±2%、h3 26px 居中、无日期无 `News ›`；390 单列（local + online）。
5. 保存后缓存/刷新：接口 `no-store`；线上保存后直接刷新出现新标题（覆盖旧 SSR）；恢复后真实配置立即可见（local + online）。
6. 负向/权限：7 项 400、SALES 无入口/拦截/401、其它分类不显示、空模块隐藏、无 JS 报错（local + online）。
7. 三视口 1920/1440/390 无横滚 H1=1；模块截图与有效竞品图 `compare_images`（online + 人工/工具对照）。
8. 清理：A/B 分类配置原样恢复并断言、临时 SALES 删除、测试上传清理（local + online finally）。

## 9. 风险与回滚
- 同排不等高（高/中）：设计已接受，不裁剪优先。
- 图片加载前高度变化（中/中）：`height:auto` + 加载后写回比例。
- 样式误伤（低/高）：全部限 `ProductDetail.vue` scoped 局部类。
- 缓存旧 HTML（低/中）：挂载刷新 + 接口 no-store + 重建兜底。
- 线上写测（中/高）：快照恢复并严格比较；异常 also finally 恢复。
- 回滚：纯前端单提交 revert；数据无迁移；配置快照可回写。

## 10. 耗时与消耗预估
约 1.5–2 工作日、120k–180k token；超预估 50% 停下重新对齐。

## 11. 验收标准（可量化）
同第 8 节断言全部 PASS；线上真实配置 3/2/2 图片比例误差≤1%；local ≥41 项、online 全部 PASS；模块截图存 `docs/ours-ref/req-detail-modules-fix-{process,packing,installation,related-news}-{1920,1440,390}.png`；有效竞品对照 high/medium=0，low 说明写入 `docs/req-detail-modules-comparison.md`。

## 12. 上线步骤与线上验证
本地 `vue-tsc`+`vite build`+测试 → 提交推送 → Actions 绿色 → 服务器拉取重建写 `deployed_sha` → 线上 200/401 冒烟 → 线上测试（原配置恢复断言）→ 有效基准截图 compare_images → 回写文档并再次提交推送。

## 执行记录（2026-12-28）
- 代码：`ProductDetail.vue` 移除固定比例/cover 改原图比例自适应（`moduleImageRatios`+`@load`），`onMounted` 调 `refreshCategoryModules()` 覆盖 SSR；工艺/包装 `module-banner`；FAQ/Related News `module-title` 与竞品尺寸样式；Related News 去日期/链接并改双列上图下文；`CategoryDetailConfig.vue` 提示更新。
- 本地构建：`vue-tsc --noEmit` 与 `vite build` 通过（2026-12-28）。
- 本地测试：`category-detail-modules-ui-test.mjs` 41/41 通过（含真实图片加载/比例、横幅/FAQ/News 样式、390 断点、no-store、模块截图）；`req41-route-sweep.mjs` 81/81 通过。
- 上线：首次提交 `03df396`，微调提交 `c08c04b`；Actions run `52215061670` success；线上部署并写 `deployed_sha=c08c04bf41e314ce60cec9fec7394e79e2587fee`。
- 线上测试：`category-detail-modules-online-test.mjs` 31/31 通过（保存后即时显示新配置、原比例不裁剪、新样式、真实 3/2/2 视觉复核、390 无横滚、权限、配置恢复 7/7 与清理）。
- 有效基准对照：见 `docs/req-detail-modules-comparison.md`（2026-12-28 版）；FAQ 单条归一化对照 high/medium=0（low 1）；Related News 卡片区 high/medium=0；工艺/包装无竞品同页模块，按确认方案实测验收。

---

# 修复方案：标题背景条、分割线、Related Products 标题与详情页字体统一（2026-12-28 确认执行）

## 1. 一句话结论
① 工艺/包装横幅背景替换为根目录用户素材 `标题背景条.png`（805×113）；② 去掉 Installation Keynotes 与 Related Products 之间的分割线；③ Related Products 改用居中 `.module-title` 并与竞品同步（48/40/32/24 断点），移除 `Products ›`；④ 详情页所有字体统一为 MontserratDetail 静态字重（400/500/600/700），同步竞品字重映射与相关产品卡 21px/移动 18px Medium；覆盖 Header/Footer 与浮动询盘抽屉，消除 Arial。用户已确认全部推荐项。

## 2. 现状核查（证据）
- 根目录素材 `标题背景条.png` 实测 805×113 PNG；原 `ProductDetail.vue:652-673` 仍为 CSS 蓝色渐变 + `::after` 斜切块。
- 分割线来自 `ProductDetail.vue:725` `.related { border-top: 1px solid var(--color-border) }`。
- Related Products 标题原为 `<div class="yq-section-head">`（`ProductDetail.vue:132-136`）20px/700 左对齐 + `Products ›`，与 FAQ `.module-title`（48px/600 居中）不一致。
- 字体实测：线上详情页内容多为 Montserrat 可变字体；规格/Overview 标题 700 vs 竞品 SemiBold 600；规格表 th 700 vs 竞品 Regular 400；Related Products 卡片标题 16px/400 vs 竞品 21px/移动 18px Medium 500；FAQ/News 标题缺 1366/1280 断点（竞品 48→40→32→24）；浮动询盘抽屉可见 `Arial`（`.drawer-close` 26px、`Leave Your Message/Submit` 15/13px）。
- 竞品字体证据：`docs/competitor-ref/req43-style02.css:5 / 33-37`（body Montserrat_Regular；Montserrat_Medium/SemiBold/Bold/Regular/Light 静态字重）；`.prod_title` 48/40/32/24px `Montserrat_SemiBold` `:575/1237/1259/1450`；FAQ 问题 `Montserrat_Bold` `:615`、Q/答案 `Montserrat_Regular` `:616-618`；Related 卡片 `Montserrat_Medium` `:629`；News 卡片 `Montserrat_Medium` `:635`。
- 已核对：`AGENTS.md`、`UI-INTERACTION-SPEC.md`、`ProductDetail.vue`、`style.css`、`PublicHeader.vue`、`PublicFloating.vue`、`App.vue`、竞品 CSS、local/online 模块测试。

## 3. 目标与非目标
目标：航幅背景使用素材；移除 FAQ→Related 分割线；Related 标题与 FAQ 一致居中并移除链接；详情页（内容+Header/Footer+浮动询盘）全部文字使用 MontserratDetail 静态字重；字重映射对齐竞品；Related 卡片标题 21px/移动 18px Medium；FAQ/Related/News 标题补齐 48/40/32/24 断点。
非目标：不改 DB/后端/分类配置；不改字号（除 Related 卡片标题同步竞品及标题断点）、颜色、间距（除移除分割线后的 64px 顶部节奏）、图片比例、模块结构、竞品信息图；不改其它页面字体（全局仅新增 form font-family: inherit 与详情页静态字体族）。

## 4. 备选方案
- 背景适配：A `url('/images/title-bar-bg.png') center / 100% 100% no-repeat`（推荐，完整使用素材）；B cover（裁切）；C 叠加渐变（不一致）。
- Related 标题：A `.module-title` + 移除 `Products ›`（用户确认）；B 标题居中+链接绝对定位。
- 字体：A 自托管 MontserratDetail 四字重并映射详情页 + 抽屉（推荐）；B 保留可变字体只改权重（不满足“务必一致”）；C 全站替换（超范围）。
- 字体范围：A 详情页整页含 Header/Footer/浮动抽屉（用户确认）；B 仅内容区（仍留 Arial）。

## 5. 用户操作路径
前台打开详情页：工艺/包装横幅显示素材背景；FAQ 与 Related Products 无分割线；Related Products 标题居中且与 FAQ 同款；全页文字（含页头页脚/询盘）为 Montserrat 静态字重。后台无新增操作/字段。

## 6. 文件级改动清单
- `frontend/public/images/title-bar-bg.png`（新增，805×113 素材副本）；`frontend/public/fonts/montserrat-{regular,medium,semibold,bold}.woff2`（新增）。
- `frontend/src/style.css`：`@font-face MontserratDetail` 400/500/600/700；`button,input,select,textarea { font-family: inherit }`；`.product-detail-page` 变量覆盖；`body:has(.product-detail-page) .yq-float, ... *` 静态字体。
- `frontend/src/views/Public/ProductDetail.vue`：根容器 `product-detail-page`；横幅背景替换并删伪元素；`.related` 去边框/上间距统一；Related 模板改 `.module-title` 并删链；`.module-title` 补 1366/1280 断点；key-features/spec/overview 标题 600、表格 th 400、prose 标题 600；Related 卡片标题 21px/500/#333、≤700 18px。
- `scripts/local-test/category-detail-modules-ui-test.mjs`、`scripts/online-test/category-detail-modules-online-test.mjs`：新增背景/分割线/Related 标题/链接移除/字重映射/全量字体审计/抽屉字体/断点断言。
- `spec/product-detail-modules/plan.md`、`docs/req-detail-modules-comparison.md`、`FEATURE-EXECUTION-PLAN.md`（本地私有）：方案与执行记录。

## 7. 数据与权限影响
无表/字段/迁移/默认值/备份；无新增权限/审计；新增静态前端资源随 Git 发布；不修改用户图片/配置；测试只快照并恢复分类配置。

## 8. 测试用例矩阵
1. 横幅 background 含 `title-bar-bg.png`、无 gradient、无 `::after` 斜切；高 68/48px。
2. `.related` borderTop none/0px；无 FAQ→Related 分割线；Related 标题与 FAQ computed 完全一致（48/40/32/24、600、center、50px）。
3. Related 区域无 `Products ›`；卡片标题 21px/500/#333，390 18px。
4. 全页可见 leaf 文本 fontFamily 含 MontserratDetail、无 Arial/Times；`document.fonts.check` 400/500/600/700 为 true；抽屉 `.float-cta span` 为 MontserratDetail；关键元素字重映射断言（h1 600、specH2 600、tableTh 400、moduleTitle 600、faqQ 700、badge/answer 400、newsH3 500）。
5. 1440/1366/1280/390 断点矩阵、无横滚、H1=1；原有图片比例/水印/FAQ/News/权限/清理用例继续通过。
6. 线上真实 3/2/2 配置复核 + 三视口截图；竞品有效基准对照；原配置恢复 7/7 无残留。
7. 全站路由回归 81/81；本地/线上模块测试全 PASS；`vue-tsc` + `vite build` 通过。

## 9. 风险与回滚
素材横向拉伸观感（中/中）→ 三视口截图确认；静态字体未加载回退（低/高）→ fonts.check+computed 断言；字宽变化换行（中/中）→ 字号不变、断点回归；`button/input` 全局 inherit 影响其它页（低/中）→ 全站 81/81 回归；`:has` 兼容（低/低）→ 目标浏览器 Chrome/现代 Safari 支持；回滚为纯前端 revert + 删除新增静态资源，无数据变更。

## 10. 耗时与消耗预估
约 1.0–1.5 工作日，80k–130k token。

## 11. 验收标准（可量化）
见第 8 节全部断言 PASS；本地 49/49、线上全 PASS；截图证据 `docs/ours-ref/req-detail-modules-fix2-*` 与更新后的 `req-detail-modules-fix-*`；`docs/req-detail-modules-comparison.md` 记录本轮结果。

## 12. 上线步骤与线上验证
本地构建/测试 → 提交推送 → Actions 绿色 → 服务器拉取重建写 deployed_sha → 线上 200/401 冒烟 → 线上模块测试（真实配置恢复）→ 三视口截图对照 → 文档回写再提交同步。

## 执行记录（2026-12-28 第二轮）
- 素材：复制 `标题背景条.png` → `frontend/public/images/title-bar-bg.png`（88241 bytes）；下载 Montserrat 4 字重 woff2 到 `frontend/public/fonts/`。
- 代码：`style.css` 新增 MontserratDetail 与详情页作用域/抽屉字体、表单字体 inherit；`ProductDetail.vue` 横幅背景替换、`.related` 去分割线、Related 标题居中并移除链接、字重映射、卡片标题 21/18px、断点补齐。
- 本地：`vue-tsc`+`vite build` 通过；`category-detail-modules-ui-test.mjs` 49/49；`req41-route-sweep.mjs` 81/81。
- 上线：提交 `0dc3d82`，Actions run `52225807922` success；服务器拉取重建，`deploy-state/deployed_sha=0dc3d8269de483d2142582ca2d0166bac0a9feda`；线上静态资源 `title-bar-bg.png` 88241B / `montserrat-regular.woff2` 37956B 均 200。
- 线上测试：`category-detail-modules-online-test.mjs` **38/38 PASS**；真实配置复核横幅背景/无分割线（gap 64px）/Related 标题与 FAQ 同款 48px 600 居中/无 Products ›/卡片 21px 500 #333/全页与抽屉字体 MontserratDetail（badFonts=0、fonts.check 4 项 true）/390 无横滚/配置恢复 7/7/清理无残留。
- 截图证据：`docs/ours-ref/req-detail-modules-fix-{process,packing,installation,related-news}-1440.png`、`req-detail-modules-fix2-related-1440.png`；本地 `req-detail-modules-fix-local-*`。

---

# 第三轮整改方案与执行记录（2026-12-28：标题背景60% / Packing居中 / 隐藏规格表 / 正文去标题 / 首屏仅勾选 / Installation通栏浅蓝 / 真实前台预览）

## 1. 结论
前台隐藏 `Product Specifications` 表；保留 `Product Overview` 正文模块仅删除其 `<h2>` 标题；首屏参数只显示后台勾选「首屏」的行（最多 5 条，无回退前 3 条）；标题背景条桌面 60% 左对齐、移动端满宽；Packing 图片标题与说明居中；Installation Keynotes 浅蓝 `#e9f1fd` 通栏背景、内部与容器对齐。后台预览改为全屏覆盖层 + iframe 加载受保护的真实前台详情视图，草稿未保存修改即时生效，首屏到正文（及后续模块）与前台完全一致。

## 2. 核查证据
- `ProductDetail.vue:72-86` 规格表、`:88-91` 正文 `h2 Product Overview`、`:446-449` 首屏回退前 3 条、`:654-663` 横幅无宽度、`:677-678` Packing 无 text-align、`:679` Installation 无背景。
- `ProductEdit.vue:167-220` 旧预览自定义 `.preview-*` 样式与纯文本 `Description`，宽度 `min(1100px,100%)`，与前台样式/断点不一致；`previewSpecs` 回退前 3 条；预检提示回退。
- 管理后台菜单选中态：`frontend/src/styles/admin/tokens.css:12 --nav-active-bg:#e9f1fd`、`layout.css:111 .a-nav-item.is-active`。
- 全局 canonical：`useMeta.ts` 对全路由注入 canonical；`index.html` 自带静态 canonical，预览路由需显式去除并 noindex。

## 3. 目标/非目标
目标：6 项前台视觉/内容改造 + 真实前台预览一致性（含未保存草稿、权限、noindex、不写库）。非目标：不改 DB/接口/权限点、不删规格/正文数据、不改 GEO 内容、不改其它模块内容逻辑、不改预览按钮位置原则。

## 4. 备选方案
- 隐藏规格表：开关 `showSpecSection=false`（采用）vs 删除模板。
- 首屏参数：仅 `featured` 无回退（采用）vs 保留前 3。
- 预览：全屏 iframe + 受保护 `/product-preview` 路由渲染真实 `ProductDetail` 组件（单源，采用）vs 弹窗内挂载/复制样式（否，漂移或样式污染）。
- 草稿传递：sessionStorage 唯一 token（采用）vs postMessage。
- 通栏：section 100vw breakout + `.installation-inner` 容器对齐 + `overflow-x: clip`（采用）vs 仅容器同宽（否）。

## 5. 用户路径
前台：无规格表；正文富文本无 Product Overview 标题；首屏仅勾选参数；横幅 60%/移动满宽；Packing 标题说明居中；Installation 通栏浅蓝。后台：规格仍可编辑勾选首屏，提示/预检同步；点击预览全屏 iframe 展示真实前台草稿，返回编辑清理草稿；数据不保存。

## 6. 文件清单
- `frontend/src/views/Public/ProductDetail.vue`：`showSpecSection=false` 隐藏规格表；删 `product-content` 内 h2；`heroSpecs` 仅 featured；`.module-banner` 60%（≤700 100%）；Packing h3/p 居中；Installation 通栏 100vw+inner 对齐+`#e9f1fd`+padding 56/32；`.product-detail-page { overflow-x: clip; }`；新增 `previewMode/previewData` props，预览模式跳过 API/刷新/watch/head/schema。
- `frontend/src/utils/productPreview.ts`（新增）：草稿类型、sessionStorage 保存/读取/清理、token 生成。
- `frontend/src/views/Admin/ProductPreview.vue`（新增）：读取草稿、拉取公开 settings/categories/products/relatedNews、渲染真实 `<ProductDetail preview-mode>`；失效提示；移除静态 canonical、注入 noindex。
- `frontend/src/router/index.ts`：新增顶层 `/product-preview`（`AdminProductPreview`，`public:false, preview:true`，置于 `/:groupSlug` 前）；守卫需登录 + `product.view`。
- `frontend/src/composables/useMeta.ts`：预览路由跳过 canonical/schema，仅 noindex + 预览标题；`App.vue`：预览路由跳过访问上报。
- `frontend/src/views/Admin/ProductEdit.vue`：删除旧预览弹窗与 `.preview-*` 样式；全屏覆盖层 + 顶栏 + 全宽全高 iframe；构建草稿（form 字段 + 规格 featured + 正文 HTML + 图库/卖点）+ token；关闭/卸载清理；预览按钮上传/保存中禁用；分组规格 meta/提示与预检文案更新为“正文规格表隐藏/仅勾选首屏显示/未勾选不显示”。
- `frontend/public/robots.txt`：Disallow `/product-preview`。
- 测试：`category-detail-modules-ui-test.mjs` 新增 60%/居中/隐藏/正文/通栏断言；`product-preview-parity-test.mjs`（新增，本地）；`product-preview-parity-online-test.mjs`（新增，线上）；更新 `product-desc-multiline-test.mjs`、`req47-batchC-test.mjs` 到新预览 iframe/真实前台 DOM 并同步旧选择器；`category-detail-modules-online-test.mjs` 新增线上布局/隐藏/通栏断言。
- 文档：`spec/product-detail-modules/plan.md`、`docs/req-detail-modules-comparison.md`、本地 `FEATURE-EXECUTION-PLAN.md`。

## 7. 数据权限影响
无数据库/接口变更；草稿仅浏览器 sessionStorage（单次 token，关闭/卸载清理），不写库；预览路由需管理员登录 + `product.view`，无 token/失效 token/未登录拦截；noindex + robots Disallow + 不进 sitemap/预渲染；测试产品/配置快照恢复、无残留。

## 8. 测试矩阵
- 本地模块：55/55（横幅桌面 60%/390 满宽、Packing 居中、spec 0、Overview h2 0、Installation rgb(233,241,253)/pad 56/32/通栏/内容对齐、字体/字重/断点/权限/清理）。
- 本地预览一致性：23/23（临时产品含富文本 h2/strong/table/img + 3 条规格 2 featured；未保存改标题/短描述/勾选；全屏 iframe；草稿生效不写库；预览 vs 前台 1440/390 关键 computed 全一致、列数/容器宽一致、无横滚；规格表隐藏/正文无标题/无 Description；noindex 且无 canonical/产品 schema；关闭清理 token；无效 token/未登录拦截；无 JS 报错）。
- 旧预览测试：`product-desc-multiline-test.mjs` 22/22；`req47-batchC-test.mjs` 34/34（同步旧选择器/新预览）；路由回归 81/81；`vue-tsc` + `vite build` 通过。
- 线上：模块测试与预览一致性测试（发布后执行并记录）。

## 9. 风险与回滚
预览改造影响面（中/高）→ 复用真实组件 + preview 分支跳过取数 + 81 路由回归 + parity 自动化；草稿泄露（低/高）→ 守卫/sessionStorage/清理/noindex/robots；100vw 溢出（中/中）→ overflow-x clip + 三视口断言；未勾选产品首屏参数变空（预期，后台提示同步）；纯前端提交可 revert，规格表开关可快速恢复，无 DB 变更。

## 10. 耗时预估
约 2.5–3 工作日 / 120k–180k token（实际本轮单会话完成）。

## 11. 验收标准
前台规格表 0；正文模块保留且无标题、富文本保留；首屏仅勾选；横幅 60%/390 100%；Packing 居中；Installation 通栏浅蓝且内容与容器对齐、无横滚；预览与前台 1440/390 关键样式一致、草稿即时生效不写库、无 Description、noindex；本地/线上测试全 PASS；产品/配置恢复无残留。

## 12. 上线步骤
本地构建/测试全 PASS → 提交推送 → Actions success → 服务器拉取重建写 deployed_sha → 线上冒烟 → 线上模块+预览 parity 测试（不保存草稿，临时配置快照恢复）→ 截图验收 → 文档回写同步部署。

## 本地执行记录（2026-12-28 第三轮）
- 新增/修改代码如上；本地 `vue-tsc --noEmit` + `vite build` 通过。
- 本地测试：模块 UI 55/55；预览一致性 23/23；`product-desc-multiline-test.mjs` 22/22；`req47-batchC-test.mjs` 34/34；路由回归 81/81。
- 证据截图：`docs/ours-ref/req-detail-modules-fix4-parity-public-1440.png`、`-public-content-1440.png`、`-preview-1440.png`、`-preview-390.png`、`-preview-content-1440.png`；本地模块 `req-detail-modules-fix-local-*` 更新。


## 线上执行记录（2026-12-28 第三轮）
- 提交：73e54c4（功能/测试/计划）→ CI smoke 更新 99db842；Actions run 52249704987 success；部署 deploy-state/deployed_sha=99db842db552d3f787112e49f892ebc41163247d。
- 线上：category-detail-modules-online-test.mjs 43/43 PASS；product-preview-parity-online-test.mjs 18/18 PASS；真实配置复核结果见 docs/req-detail-modules-comparison.md 第三轮验收记录。
- 线上测试截图：docs/ours-ref/req-detail-modules-fix4-online-*、eq-detail-modules-fix-*-1440.png、eq-detail-modules-online-{1920,1440,390}.png。
