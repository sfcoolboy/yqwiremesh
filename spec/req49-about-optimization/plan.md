# REQ-49 About 页优化 + 页面模块显示开关 + 详情配置入口迁移 执行方案（修订版）

- 日期：2026-12-29
- 需求编号：REQ-49（`FEATURE-EXECUTION-PLAN.md` 最大 REQ-47，`scripts/` 已使用 req48，取 49 避免撞号；登记时回写总览表）
- 状态：待用户确认（修订版，已吸收用户 1–6 点反馈），确认前不改业务代码
- 已读文档：`AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`spec/about-page-revamp/plan.md`、`spec/about-page-revamp/execution.md`、`FEATURE-EXECUTION-PLAN.md`、`docs/competitor-ref/about_*`、`backend/src/main/resources/db/changelog/db.changelog-master.xml` 及下列代码证据。执行前将再次重读最新版本。

---

## 0. 对用户 6 点反馈的答复

1. **首页也加显示开关**：已纳入。首页配置 9 个页签中，**8 个首页区块**（首屏、数据统计、产品推荐、行业应用、About 区、新闻与展会、工厂展示、合作伙伴）各加「前台显示」开关（默认开）。第 9 个「订阅与社交」实际控制**全站页脚**的 Subscribe to Our Newsletter 订阅条与社交图标（`PublicFooter.vue:3` 引入 `PublicSubscribe.vue`，所有页面共用），不是首页专属模块；为不影响 Subscribe，本轮**不给它加“首页显示”开关**（它已有各社交平台独立的启用勾选）。如需再加页脚总开关，会单独命名「全站页脚显示（影响所有页面）」，见待确认项。
   - **详情配置模块核实**：详情配置页（`CategoryDetailConfig.vue`）当前正好 3 个模块：① Technological Process 工艺流程、② Packing Transportation 包装运输、③ Installation Keynotes 安装问答。**推荐 3 个都加独立「前台显示」开关**：三者各自是独立区块（`ProductDetail.vue:94/107/120` 各自 `v-if`），默认开启；关闭后即使有内容也不在前台显示，重新打开数据不丢。产品详情其他部分（规格表当前硬编码隐藏、富文本描述/GEO 内容、相关产品、相关新闻）不属于详情配置页，本轮不加（见待确认项）。
2. **Vision 4 图布局**：采用桌面 2×2 网格（约 1.1:1、圆角 18px、gap 20px），移动端 2×2 放文字上方；已按此更新方案。
3. **Vision 背景加深**：采用固定深蓝遮罩 + 深蓝底色（背景图仍可后台上传替换）；已按此更新方案。
4. **面包屑**：**不加开关**。面包屑在逻辑上是全站统一的导航元素（每个页面只传入自己的层级内容：Home > 当前页），不是某个页面模块，也不参与模块显示开关；About/Contact 的「首屏 Banner」开关只控制 Banner 图/首屏内容，面包屑与 H1 始终保留。代码现状是 About.vue:11、ContactUs.vue:25 各自渲染了本页面包屑 DOM（因新版式位置/样式与旧 `SubHead.vue:3` 通用面包屑不同），属于实现分散而非设计归属页面；本轮默认不重构其结构（避免扩大全局回归面），如需要可另确认抽公共组件。
5. **详情配置权限**：**新增独立的「详情配置」权限点，与「编辑类目」分离**。修正：① 产品管理列表 `Products.vue:47` 与产品编辑页 `ProductEdit.vue:173` 的「详情配置」入口全部删除，产品管理中不再能显示/进入/操作详情配置；② 新增权限点 `category.detailConfig`（显示名「详情配置」，ACTION，挂在 `category.view` 下，角色权限弹窗「类目管理」动作列表显示，与「编辑类目」独立勾选）；③ 类目管理产品类目行「详情配置」按钮按 `category.detailConfig` 显示；④ 详情配置路由/页面/接口要求：进入后台类目区域仍需 `category.view`（查询，路由前缀已有），详情配置页面与前后端接口仅由 `category.detailConfig` 控制（GET/PUT 均 `hasAuthority('category.detailConfig')`）；⑤「编辑类目」(`category.edit`) 不再能进入/保存详情配置；仅 `category.detailConfig` 也不会获得编辑类目能力；无 `category.detailConfig` 的角色看不到按钮、直接访问详情配置路由/接口均被拦（403）；⑥ 权限迁移：Liquibase 插入新权限并默认授予当前拥有 `category.edit` 的角色（含 SUPER_ADMIN/ADMIN），上线后可各自独立取消「详情配置」；原仅持有产品权限的角色不能访问。
6. **只移除 Ready to discuss your project? 模块**：核实全部引用只存在于 `About.vue` 的 `#about-cta`、`aboutPageConfig.ts` 的 `about.page.cta.*`、`AboutConfig.vue`、`PageContentController` 与 `PublicSettingController` 的 cta 键。**全站页脚 Subscribe to Our Newsletter 是独立组件**（`PublicFooter.vue` → `PublicSubscribe.vue`，键为 `home.subscribe.*`），本轮完全不动；验收会专门断言 `/about` 及全站页脚 Subscribe 仍存在、文案正常。

---

## 1. 一句话结论

本轮做四件事，完成后本地 L0–L3 + 线上 L0–L3 验收再上线：
1. **About 页优化**：Vision 深色背景、文字右移、左侧 4 张后台可配置圆角图；Brand 文字左移；Strength 图片悬停放大；删除 About 的「Ready to discuss your project?」CTA 模块（前后台），不影响全站 Subscribe to Our Newsletter。
2. **模块显示开关**：后台页面配置中，About 7 个可见模块、Contact 4 个可见模块、首页 8 个首页区块、类目详情配置 3 个模块，各自增加「前台显示」开关（默认开）。
3. **详情配置入口迁移**：产品管理行内「详情配置」删除；类目管理「产品类目」行操作新增「详情配置」；详情配置权限改为类目查看/编辑权限（兼容原产品权限），返回按钮改为返回类目管理。
4. **数据变更**：新增 settings 若干键（无迁移）；详情配置 3 个开关需要新增 3 个 category 列（Liquibase 新 changeSet，上线前备份数据库，测试库先验证）。

---

## 2. 现状核查（证据）

### 2.1 About 页（`frontend/src/views/Public/About.vue`）

- Vision：模板 `:34-44`，CSS `:415-452`；背景 `#8ecdec` + `about-vision.svg`，无深色遮罩，文字在左；右侧为背景图，无独立 4 张圆角图。后台 `about.page.vision.items` 仅 `{title,desc}`（`aboutPageConfig.ts:73-84`）。
- Brand：模板 `:46-53`，CSS `:454-474`；`.about-brand-content { width:580px; margin-left:auto }` 文字靠右。
- Strength：模板 `:55-68`，CSS `:516-527`；`.about-strength-img img` 只有 `display/block/width/height/object-fit`，无 hover 放大。
- CTA「Ready to discuss your project?」：模板 `:103-121`、CSS `:648-710`；后台 `aboutPageConfig.ts:137-141` 默认值、`:244-260` 第 8 组；后端 `PageContentController.java:50`、`PublicSettingController.java:182` 白名单；`AboutConfig.vue:668-670` 校验。全仓检索 `about.page.cta|about-cta|Ready to discuss` 仅命中这些位置。
- 全站 Subscribe to Our Newsletter：`PublicFooter.vue:3` 引用 `PublicSubscribe.vue`（所有页面页脚共用），配置在首页配置「订阅与社交」`home.subscribe.*`（`homeContentBlocks.ts:258-278`），与 About CTA 无任何共用键/组件。`PublicHeader` 也无关联。

### 2.2 页面配置现状

- About：`AboutConfig.vue` 使用 `ABOUT_GROUPS`（8 组，`aboutPageConfig.ts:147-260`），无显示开关；现有 28 个 `about.page.*` + 2 个 `seo.about.*` 键。
- Contact：`ContactConfig.vue` 使用 `CONTACT_GROUPS`（5 组：首屏 Banner、Direct Contact 左栏、Project Inquiry 右栏、Protecting 保障区、Contact SEO，`contactPageConfig.ts:56-195`），无显示开关。前台对应区块 `ContactUs.vue:5-27` banner、`:29-35` breadcrumb、`:37-?` form-section 内左右两栏、protecting 区块。
- 首页：`HomeContent.vue` 使用 `HOME_BLOCKS` 9 个页签（`homeContentBlocks.ts:61/93/113/140/173/205/227/244/258`：hero/stats/featured/applications/about/news/factory/partners/subscribe）；保存接口 `PUT /api/admin/page-content/home/{block}`，白名单由 `PageContentController.buildHomeBlocks()` 维护；`Home.vue` 前台区块：hero `:6`、stats-band `:37`、featured-band `:51`、applications-band `:73`、about-band `:90`、news-band（展会 `:106`）+ home-news-band（新闻 `:135`）、factory-band `:117`、partners-band `:146`；全站页脚订阅由 `PublicFooter`/`PublicSubscribe` 渲染（不在 Home.vue 区块内）。`Home.vue` 的 H1 目前在 hero 内（`:18`），隐藏 hero 时需处理 H1 保留。
- 均无任何显示/隐藏开关。

### 2.3 详情配置与权限现状

- `Products.vue:47` 行操作「详情配置」按钮，`openDetailConfig` `:126-132` 跳 `/admin/categories/${categoryId}/detail-config`；`ProductEdit.vue:173` 也有「详情配置」按钮（`isEdit && form.categoryId` 显示，按 `product.edit` 的页面权限可点）。
- `Categories.vue:47-50` 行操作仅查看/编辑/发布下线/删除，无详情配置；页签产品类目/新闻类目 `:16-18`。
- 路由 `router/index.ts:55` `categories/:id/detail-config`，前缀权限 `router/index.ts:9` 为 `category.view`。
- `CategoryDetailConfig.vue`：3 个 Panel「Technological Process / Packing Transportation / Installation Keynotes」（`:13/46/79`）；返回按钮「返回产品管理」（`:4`），`goBack()` 跳 `/admin/products`（`:290-291`）。
- 后端 `CategoryDetailConfigController.java`：GET `@PreAuthorize("hasAuthority('product.view')")`（`:40-41`），PUT `@PreAuthorize("hasAuthority('product.edit')")`（`:56-57`）；保存写入 `category.process_steps / packing_items / installation_faqs`（`:82-84`）。权限现状是历史遗留（入口原在产品管理），本次按用户要求改为纯类目权限。
- 面包屑现状：`About.vue:11` `.about-crumb`、`ContactUs.vue:25` `.contact-breadcrumb` 各自渲染页面级面包屑；其它旧页面使用 `SubHead.vue:3` 的 `.yq-breadcrumb`；每页内容不同、位置/样式随新版式不同，但没有统一独立的面包屑组件。
- 数据表：`category` 表有 `process_steps`、`packing_items`、`installation_faqs`（Liquibase changeSet `034-category-detail-modules`），无 enabled 列；`Category.java:23-25` 有 3 个字符串字段。
- 前台 `ProductDetail.vue:94/107/120` 三个模块分别 `v-if="processSteps.length"` / `packingItems.length` / `installationFaqs.length`；数据来自 `category`（`ProductDetail.vue:251-253`，`refreshCategoryModules` `:271-290`）；无可见性开关。

### 2.4 竞品与基线

- 竞品截图：`docs/competitor-ref/about_vision_warp-1440.png`（圆角图+白字）、`about_brand_warp-1440.png`（文字靠右，本轮按用户要求改左）。本轮以用户要求为准（Vision 字右图左、Brand 字左）。
- 字体基线沿用 `spec/about-page-revamp/plan.md §2.3`（MontserratDetail 600/500/400）。
- 线上当前 `deployed_sha=d2f012f`，本地 main `3a23fc3`。

---

## 3. 目标与非目标

### 目标

1. About 页：Vision 深色背景（固定深蓝遮罩+深蓝底色，任何背景图白字可读）、文字块在右、左侧 4 张圆角图（后台可上传/替换/排序/增删，最多 4、默认 4、2×2 桌面/移动端文字上方 2×2）；Brand 文字块左移；Strength 图片悬停放大；删除 About CTA 模块前后台，不影响 Subscribe to Our Newsletter。
2. 显示开关：
   - About 页配置 7 个可见模块：Banner（只隐藏 Banner 图）、Counter、Vision、Brand、Strength、Capabilities、Certifications；
   - Contact 页配置 4 个可见模块：Banner（只隐藏 Banner 图）、Direct Contact 左栏、Project Inquiry 右栏、Protecting 保障区；
   - 首页配置 8 个首页区块：hero、stats、featured、applications、about、news、factory、partners（news 关闭同时隐藏首页展会区与 News & Insights 区）；
   - 详情配置 3 个模块：工艺流程、包装运输、安装问答。
   所有开关默认开启；关闭后前台对应区块不渲染；面包屑始终显示不参与开关；只读账号禁用开关与保存。
3. 详情配置入口迁移：产品管理列表与产品编辑页全部删除入口（不再能操作详情配置）；类目管理产品类目行新增入口（按新权限「详情配置」显示，新闻类目不显示）；详情配置页返回类目管理；新增独立权限点 `category.detailConfig`（显示名「详情配置」，与 `category.edit` 分离），详情配置页面与 GET/PUT 接口只由该权限控制，进入类目区域仍需 `category.view`。
4. 保存后走现有审计与自动重建；无新增菜单、无新增权限点。

### 非目标（本期不做）

1. 不改 Vision 文字默认内容、Brand 文案、Strength 卡片默认标题/图片、Counter/Capabilities/Certifications/Banner 的现有视觉与字段。
2. 不改 About/Contact 的字体体系。
3. **不给全站页脚「订阅与社交」（Subscribe to Our Newsletter + 社交图标）加首页显示开关**，不修改 `PublicSubscribe.vue`/`PublicFooter.vue`/`home.subscribe.*` 与各社交启用逻辑。
4. 不给面包屑加开关，不隐藏面包屑。
5. 不给产品详情非详情配置模块（规格表、富文本描述、GEO 内容、相关产品、相关新闻）加开关。
6. 不改 Contact 表单字段/提交逻辑/视觉，只加模块显示开关。
7. 不删除旧 `about.*`、`about.page.cta.*` 历史 settings 行；不做旧数据迁移；不改详情配置现有字段/校验/图片引用逻辑。
8. 不删除 `/admin/categories/:id/detail-config` 路由（旧直达链接继续可用）；不把产品管理其它按钮移走。
9. 不引入轮播/动画依赖；Vision 用静态 2×2 网格，Strength 用 CSS hover 过渡。

---

## 4. 备选方案对比表

| 编号 | 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| V1 | Vision 桌面左侧 2×2 网格放 4 张圆角图，右侧标题+两卡文字，移动端 2×2 放文字上方 | 4 张图首屏全可见、区块高度可控、390 不拥挤 | 单图小于竞品竖排大图 | **推荐（用户已确认）** |
| V2 | Vision 4 张竖排单列（滚动/溢出隐藏） | 更接近竞品右侧大图 | 区块过高、移动端体验差 | 否 |
| B1 | Vision 固定深蓝遮罩 + 深蓝底色（背景图可替换） | 任意上传图白字都清晰；后台提示统一 | 背景图被压深（可换素材） | **推荐（用户已确认）** |
| B2 | 仅替换默认深色背景图 | 改动小 | 上传浅图后白字不可读，问题复发 | 否 |
| T1 | 显示开关用独立键：`about.page.<module>.visible`、`contact.<module>.visible`、`home.block.<block>.visible`、category 表 3 个 `*_enabled` 列，值布尔，默认 true | 白名单逐键校验、公开接口/SSR 直读、缺省兼容旧数据、单模块审计清晰 | 新增 settings 键 + 1 个 Liquibase changeSet | **推荐** |
| T2 | 开关用聚合 JSON 键（如 `about.page.visibility`）或复用现有 JSON 列包裹 | 键/列少 | 解析/校验复杂，详情配置现有图片引用解析需兼容嵌套结构，风险高 | 否 |
| HS1 | 首页配置 8 个首页区块加开关，「订阅与社交」保持现状 | 覆盖首页全部首页区块，不误伤全站页脚 Subscribe | 用户若希望页脚也有总开关需另加 | **推荐** |
| HS2 | 首页配置 9 个页签全部加开关（含订阅与社交） | 全部统一 | 「订阅与社交」是**全站页脚**，关闭会影响所有页面 Subscribe，与用户“不影响已有 Subscribe”诉求冲突；需改名为「全站页脚显示」并明确提示 | 需用户确认（默认 HS1） |
| DS1 | 详情配置 3 个开关加 3 个 `category` 列（`process_enabled`/`packing_enabled`/`installation_enabled`，default 1），Liquibase changeSet 035 | 语义清晰、旧数据默认开启、接口/实体字段自然输出；不改现有 JSON 字段格式 | 需数据库迁移（上线前备份、测试库先验证） | **推荐** |
| DS2 | 把 3 个字段的 JSON 数组包成 `{visible, items}` 存在原列 | 无 DDL | 破坏现有 `parseArray`、图片引用扫描、保存校验等代码；兼容代码多、风险大 | 否 |
| D1 | 新增独立权限 `category.detailConfig`（「详情配置」，ACTION 挂在 `category.view` 下）；详情配置按钮/页面/GET/PUT 接口只由该权限控制，进入类目区域仍需 `category.view`；`category.edit` 与详情配置权限互不包含；产品管理列表/编辑页入口全删 | 类目编辑与详情配置彻底分离；可按角色单独授权；产品管理不再出现详情配置入口；权限边界清晰 | 需新增权限点与 Liquibase 迁移（向现有有 `category.edit` 的角色默认授权，可后续取消）；原仅产品权限角色失去访问 | **推荐（用户已确认）** |
| D2 | 详情配置只由 `category.edit` 控制（不新增权限点） | 改动小 | 无法单独授权/收回详情配置，不满足用户“编辑类目与详情配置分离”的要求 | 否 |
| D3 | 兼容产品权限（`category.view`/`product.view`、`category.edit`/`product.edit`） | 旧角色不中断 | 与“产品管理不再能操作详情配置”冲突，权限边界混乱 | 否 |

---

## 5. 用户操作路径

### 5.1 About 页（前台/后台）

- 前台 `/about`：Banner 图（可被开关隐藏，面包屑始终显示）→ Counter → Vision & Mission（深蓝遮罩，左侧 2×2 四张圆角图、右侧标题/两卡）→ Trusted by Customers Worldwide（文字靠左）→ Manufacturing Strength（hover 图片放大）→ Capabilities → Certifications → 页脚（仍含 Subscribe to Our Newsletter）。无「Ready to discuss your project?」区块。
- 后台「About页配置」：7 个可见模块各自卡片标题栏有「前台显示」开关（默认开）；Vision 组新增 4 张圆角图编辑器（上传/URL/预览/上下移/删除/恢复默认，最多 4）；无「底部 CTA」分组；保存后审计+自动重建。
- 面板说明同步：Vision 背景加深/图片比例/圆角/2×2；Strength hover 放大提示；移除 CTA 后无相关字段提示。

### 5.2 Contact 页（后台/前台）

- 后台「Contact页配置」：4 个可见模块卡片标题栏有「前台显示」开关（默认开）；SEO 组无开关；保存后自动重建。
- 前台 `/contact`：关闭的模块不渲染；面包屑始终显示；如 Direct Contact 与 Project Inquiry 都关闭，则整个两栏表单区外框不显示、无空壳；Banner 关闭时保留 H1（视觉隐藏）与面包屑。

### 5.3 首页配置/首页

- 后台「首页配置」：每个首页区块页签顶部有「前台显示」开关（首屏/数据统计/产品推荐/行业应用/About 区/新闻与展会/工厂展示/合作伙伴，默认开；「订阅与社交」页签不加首页开关，原有社交启用勾选保留）；保存沿用对应 block 保存接口与自动重建。
- 前台首页：关闭的区块不渲染（如「新闻与展会」关闭时展会区与 News & Insights 都不显示；hero 关闭时保留视觉隐藏 H1 与页面其余内容）；全站页脚 Subscribe 条不受任何首页开关影响。

### 5.4 详情配置入口与 3 个开关

- 后台「类目管理」→「产品类目」页签：每个产品类目行操作新增「详情配置」（按 `category.detailConfig` 显示）；新闻类目无此按钮；「产品管理」列表行与「产品编辑」页都不再有「详情配置」入口，产品管理中无法显示/进入/操作详情配置。
- 角色权限弹窗「其他功能权限 › 类目管理」动作列表新增「详情配置」勾选项；可只勾选「详情配置」+ 查询（`category.view`）而不勾选「编辑类目」；勾选「编辑类目」但未勾选「详情配置」时看不到详情配置入口且接口 403。
- 仅有 `category.view` 但无 `category.detailConfig` 的角色看不到类目行按钮，直接访问 `/admin/categories/:id/detail-config` 或详情配置接口被拦（403）；仅有 `product.view/product.edit` 而无类目权限的角色同样不可访问。拥有 `category.detailConfig` 的角色进入配置页可正常编辑保存。
- 进入「产品详情配置 · 类目名」：工艺流程 / 包装运输 / 安装问答 3 个 Panel 标题栏各有「前台显示」开关（默认开），底部保存配置；返回按钮「返回类目管理」→ `/admin/categories`。
- 前台产品详情：对应模块内容存在且开关为开才显示；关闭后区块消失；重新开启恢复；无开关数据（老数据/缺省）视为开启。

---

## 6. 文件级改动清单

### 前端

| 文件 | 改动 |
|---|---|
| `frontend/src/composables/aboutPageConfig.ts` | 新增 `ABOUT_VISION_IMAGES_KEY='about.page.vision.images'`、`ABOUT_MAX_VISION_IMAGES=4`、`AboutVisionImageItem{image}`、默认 4 张图片（复用 `frontend/public/images/about/` 素材，缺省对应现有工厂图）；`parseVisionImages/serializeVisionImages`；新增 7 个 visible 键及默认 `'true'`；删除 `cta` 分组与 `about.page.cta.*` 默认值/键；`ABOUT_EDITABLE_KEYS` 同步（去 cta、加 vision.images 与 visible 键）；`aboutDefaults()` 返回新键。 |
| `frontend/src/views/Public/About.vue` | Vision 改为左图右文：左 `<ul class="about-vision-images">` 4 张圆角图（`v-for`、`loading="lazy"`），右 `.about-vision-content`（标题+两卡）；CSS 深蓝底色 + `::before` 深色渐变遮罩（内容 z-index:1）、2×2 网格/圆角/gap、文字右栏；Brand `.about-brand-content { margin-left:0; margin-right:auto }`；Strength `.about-strength-img img` transition + `@media (hover:hover)` hover scale(1.08)，`prefers-reduced-motion` 关闭；删除 `#about-cta` 模板/computed/CSS；7 个区块加 `v-if="visible('hero'|'counter'|...)"`（缺失键视为显示；hero 开关只隐藏 `.about-banner`，面包屑与 sr-only H1 始终保留）；保留 SSR/useHead/JSON-LD。 |
| `frontend/src/views/Admin/AboutConfig.vue` | 分组标题栏加「前台显示」开关（只读禁用）；Vision 4 图编辑器（预览/URL/上传 `module=about`/恢复默认/上移下移/删除，上限 4）；删 CTA 渲染与校验；load 缺省 visible `'true'`、vision.images 缺省默认 4；payload/snapshot/dirty 包含新字段；更新分组说明/hint。 |
| `frontend/src/composables/contactPageConfig.ts` | 新增 4 个 visible 键与默认 `'true'`。 |
| `frontend/src/views/Admin/ContactConfig.vue` | 4 个可见模块分组标题栏加「前台显示」开关（只读禁用），SEO 组不加；load/payload/snapshot/dirty 含开关。 |
| `frontend/src/views/Public/ContactUs.vue` | Banner 开关只隐藏 `.contact-banner`（面包屑与隐藏 H1 保留页面顶层）；Direct Contact 左栏、Project Inquiry 右栏各自 `v-if`；两者都关时 `.contact-form-section` 不渲染；Protecting 区块 `v-if`；缺省显示；确保 H1=1。 |
| `frontend/src/composables/homeContentBlocks.ts` | 为 hero/stats/featured/applications/about/news/factory/partners 8 个 block 增加可见键（`home.block.<key>.visible`，默认 `'true'`）与 block 级开关配置（保存/读取/前端展示用）；news 的 hint 写明关闭同时隐藏展会区与新闻区；subscribe block 不加开关。 |
| `frontend/src/views/Admin/HomeContent.vue` | 当前 block 顶部展示「前台显示」开关（绑定 forms[activeBlock.key][`home.block.<key>.visible`]），只读禁用；`defaultsFor` 包含开关默认；`saveBlock` payload 包含该键；dirty 检查包含；保存成功提示沿用。 |
| `frontend/src/views/Public/Home.vue` | 按 8 个开关 `v-if` 隐藏对应区块（hero=hero、stats=stats-band、featured=featured-band、applications=applications-band、about=about-band、news=shop 展会区+home-news-band、factory=factory-band、partners=partners-band）；hero 隐藏时在页面顶层保留 `sr-only` H1（避免 H1=0 触发预渲染守门）；缺省显示；页脚 `PublicFooter`（含 Subscribe）不受影响。 |
| `frontend/src/views/Admin/Products.vue` | 删除行内「详情配置」按钮（`:47`）与 `openDetailConfig` 函数（`:126-132`）。 |
| `frontend/src/views/Admin/ProductEdit.vue` | 删除编辑页「详情配置」按钮（`:173`）；同时检查该页其它地方无详情配置入口/跳转；产品编辑保存与分类字段不变。 |
| `frontend/src/views/Admin/Categories.vue` | 产品类目行操作新增「详情配置」按钮（`canDetailConfig = computed(() => hasPermission('category.detailConfig'))`；仅 `type==='PRODUCT'`/产品页签显示），点击跳 `/admin/categories/${cat.id}/detail-config`；新闻类目不显示；原查看/编辑/发布下线/删除逻辑不变。 |
| `frontend/src/views/Admin/CategoryDetailConfig.vue` | 返回按钮改「返回类目管理」，`goBack()` 改 `/admin/categories`；3 个 Panel 标题栏各加「前台显示」开关（工艺流程/包装运输/安装问答，默认开）；`canEdit = computed(() => hasPermission('category.detailConfig'))`（无权限不进入；防御性禁用保存/上传并提示）；load 读取 `processEnabled/packingEnabled/installationEnabled`（缺省 true）；save 发送 3 个布尔值；脏检查包含开关。 |
| `frontend/src/views/Public/ProductDetail.vue` | 3 个模块 `v-if` 增加开关判断：`processSteps.length && processEnabled`、`packingItems.length && packingEnabled`、`installationFaqs.length && installationEnabled`（缺省 true）；`refreshCategoryModules` 同步刷新 3 个开关字段；SSR 数据同理。 |
| `frontend/src/styles/admin/components.css` | 如需要，新增 `.admin-shell` 作用域内的统一开关样式 `.a-switch`（参考 `.a-check`/后台令牌），不改全局既有类；如直接复用现有 checkbox 样式则不改 CSS。 |
| `frontend/src/router/index.ts` | 详情配置路由 `/admin/categories/:id/detail-config` 守卫改为需同时具备 `category.view` 与 `category.detailConfig`（按路由名 `AdminCategoryDetailConfig` 专门判断或调整 ROUTE_PERMISSIONS 匹配顺序），无 `category.detailConfig` 时跳转 `firstAllowedPath()`；其它类目路由仍按 `category.view`。 |
| `frontend/src/views/Admin/Roles.vue` | 确认权限树自动展示新权限「详情配置」（ACTION parent `category.view`）并支持独立勾选/取消、保存；无需改结构，若需说明文案可加本地提示。 |

### 后端

| 文件 | 改动 |
|---|---|
| `backend/src/main/java/com/yqmetals/controller/PageContentController.java` | `ABOUT_KEYS`：移除 `about.page.cta.image/title/desc/btnLabel/btnHref`，新增 `about.page.vision.images` + 7 个 `about.page.*.visible`；`CONTACT_KEYS` 新增 4 个 `contact.*.visible`；`buildHomeBlocks()` 为 8 个首页 block 各加 `home.block.<key>.visible`（subscribe 不加）；校验：新 `.visible` 仅允许 `'true'`/`'false'`（非法 400 中文错误），`vision.images` JSON 数组 ≤4 项、每项 `image` 非空≤500；保存仍走审计/自动重建。 |
| `backend/src/main/java/com/yqmetals/controller/PublicSettingController.java` | `PUBLIC_KEYS`：移除 `about.page.cta.*`；新增 `about.page.vision.images`、7 个 `about.page.*.visible`、4 个 `contact.*.visible`、8 个 `home.block.*.visible`；保留旧 `about.*`。 |
| `backend/src/main/java/com/yqmetals/entity/Category.java` | 新增 3 个字段：`private Boolean processEnabled; private Boolean packingEnabled; private Boolean installationEnabled;`（对应列 `process_enabled/packing_enabled/installation_enabled`，MyBatis-Plus 驼峰映射）。 |
| `backend/src/main/resources/db/changelog/db.changelog-master.xml` | 新增 changeSet `035-category-detail-module-visibility`：① `ALTER TABLE category ADD COLUMN process_enabled TINYINT(1) NOT NULL DEFAULT 1, ADD COLUMN packing_enabled TINYINT(1) NOT NULL DEFAULT 1, ADD COLUMN installation_enabled TINYINT(1) NOT NULL DEFAULT 1`；② 新增权限 `category.detailConfig`（permission_name「详情配置」，permission_type ACTION，parent_code `category.view`，route_path NULL，sort 35，active 1，INSERT ... ON DUPLICATE KEY UPDATE active=1）；③ 授予现有拥有 `category.edit` 的角色（`INSERT IGNORE INTO sys_role_permission ... SELECT rp.role_id, np.id ... WHERE op.permission_code='category.edit'`），并授予 SUPER_ADMIN/ADMIN（防止无 category.edit 的超级管理员漏权）；上线前备份 DB、测试库先验证；旧数据 category 新列默认 1。 |
| `backend/src/main/java/com/yqmetals/controller/CategoryDetailConfigController.java` | GET 返回新增 `processEnabled/packingEnabled/installationEnabled`（null 视为 true）；PUT 读取 body 三个布尔值（缺省 true，非布尔/非法值 400 中文错误），保存到 category；权限改为 **GET 与 PUT 均 `@PreAuthorize("hasAuthority('category.detailConfig')")`**（移除 product 权限与 category.edit 放行）；其余校验/返回不变。 |
| `backend/src/main/java/com/yqmetals/controller/CategoryController.java` / 公共分类接口 | 无需改逻辑：确认公共类目列表/详情接口已返回新增 3 字段（实体序列化随 Category 字段自动包含）；若存在显式 DTO，则补 3 个字段（执行时核对）。 |
| 其他 | 无新权限点、无新表、无菜单变更。 |

### 测试 / 文档 / 资源

| 文件 | 改动 |
|---|---|
| `scripts/local-test/admin-about-page-test.mjs` | 更新：About 7 可见模块/开关、CTA 移除、Vision 4 图（默认/上传/增删/排序/上限/负向）、Banner 隐藏时面包屑仍在、公开接口/前台一致、只读禁用、恢复 drift=0。 |
| `scripts/local-test/about-visual-layout-test.mjs` | 更新：Vision 深色遮罩/左 2×2 圆角图/右文、Brand 左对齐、Strength hover 放大、无 `#about-cta`、页脚 `Subscribe to Our Newsletter` 仍存在；1920/1440/390 截图 `docs/ours-ref/about-req49-*`。 |
| `scripts/local-test/contact-visibility-test.mjs`（新增） | Contact 4 开关逐关/开、面包屑始终在、两栏都关无空壳、H1=1、390 无溢出、恢复快照。 |
| `scripts/local-test/home-visibility-test.mjs`（新增） | 首页 8 区块逐个开关（hero/stats/featured/applications/about/news/factory/partners），关闭后对应区块 DOM=0、H1=1（hero 关闭时仍保留隐藏 H1）、页脚 Subscribe 始终存在；保存/公开接口/前台一致；恢复快照。 |
| `scripts/local-test/category-detail-config-entry-test.mjs`（新增） | 产品管理无详情配置；类目产品行有/新闻行无；进入配置页；3 个模块开关（关→前台详情隐藏→开→恢复）；保存后公开数据/前台一致；返回类目管理；旧 URL 可用；权限：`category.edit` 可保存、`category.view` 只读可看、`product.view/product.edit` 无类目权限不可见/403、无权限 403（断言）；产品管理列表与产品编辑页均无入口。 |
| `scripts/online-test/about-page-online-test.mjs` | 更新 O1/O2：无 CTA、Vision 4 图/深色/右文、Brand 左、Strength hover、About 一个开关关→前台隐藏→恢复、页脚 Subscribe 仍在；截图 `about-online-req49-*`。 |
| `scripts/online-test/home-contact-visibility-online-test.mjs`（新增/或并入现有 online 脚本） | 线上首页/Contact 各选一个开关做最小写入→前台隐藏→恢复；只读断言其余默认开启；线上数据快照保护。 |
| `scripts/online-test/category-detail-online-test.mjs`（新增/或并入现有） | 线上类目管理进入详情配置、3 开关显示、同值保存恢复、返回类目管理；不破坏生产类目内容。 |
| 既有回归脚本 | `admin-menu-page-config-test.mjs`、`admin-p2-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req7-seo-test.mjs`、`npm run test:e2e`、`route-sweep-online.mjs`、`e2e-l3-online-test.mjs` 全部运行；仅更新因区块数/按钮/字段/权限断言失效的用例。 |
| 截图/文档 | `docs/admin-ref/about-config-req49-{1440,390}.png`、`docs/admin-ref/home-content-req49-{1440,390}.png`、`docs/admin-ref/category-detail-config-req49-{1440,390}.png`、`docs/ours-ref/about-req49-*`、`docs/ours-ref/about-online-req49-*`；`spec/req49-about-optimization/execution.md`、`FEATURE-EXECUTION-PLAN.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md` 回写。 |

---

## 7. 数据与权限影响

### 7.1 settings 键（无迁移，仅新增/白名单调整）

- 新增：
  - `about.page.vision.images`（JSON `[{"image": "..."}]`，≤4，默认 4 张）
  - `about.page.hero/counter/vision/brand/strength/capabilities/certifications`.visible（7 个，`'true'/'false'`，默认 true）
  - `contact.banner/direct/form/protecting`.visible（4 个，默认 true）
  - `home.block.hero/stats/featured/applications/about/news/factory/partners`.visible（8 个，默认 true）
- 从 About/公开白名单移除（DB 旧行保留）：`about.page.cta.image/title/desc/btnLabel/btnHref`。
- 旧 `about.*` 保留；`home.subscribe.*`、`home.social.*` 完全不动。
- 缺失键兼容：前后端所有 visible 缺失视为 `'true'`；vision.images 缺失回退默认 4 张。
- 无 settings 表 DDL、无需回填；测试脚本快照相关键（about.page.*、seo.about.*、contact 可见键、home.block.*、category 详情字段）并在 finally 恢复。

### 7.2 数据库迁移（详情配置 3 开关）

- 唯一 DDL：Liquibase changeSet `035-category-detail-module-visibility`，`category` 表新增 `process_enabled`、`packing_enabled`、`installation_enabled` 三列，`TINYINT(1) NOT NULL DEFAULT 1`（布尔等价，旧数据全为开启）。
- 流程：本地 3307 测试库先执行验证；上线前备份生产库（`mysqldump` 到项目内 `backup/` 或服务器备份目录，按既有备份方式）；部署后 Liquibase 自动执行；回滚可 drop 三列或保留（代码兼容，旧代码忽略新列）。
- 无其他表/字段变更，无数据回填。

### 7.3 权限与审计

- About/Contact/首页配置开关与 Vision 图片：沿用 `settings.view/settings.edit`；只读禁用、后端 403；无新权限点；审计沿用 `更新About页配置`、`更新Contact页配置`、`更新首页内容：<标签>`；有变化才入队重建。
- 详情配置：新增权限点 `category.detailConfig`（显示名「详情配置」，ACTION 挂 `category.view` 下）；GET/PUT 接口均只要求 `category.detailConfig`；类目管理行按钮按 `category.detailConfig` 显示；进入类目区域与详情配置页面还要求 `category.view`（路由守卫：详情配置路由需同时具备 `category.view` 与 `category.detailConfig`）；`category.edit` 不再能访问详情配置，`category.detailConfig` 也不授予编辑类目能力。权限迁移默认授予现有 `category.edit` 角色 + SUPER_ADMIN/ADMIN，上线后可在角色权限里单独取消「详情配置」；仅 `product.view/product.edit` 的角色无法访问路由/接口；产品管理（列表+编辑页）均无入口。Liquibase 迁移同时新增权限与角色授权（属数据变更，沿用上线前备份）。
- 测试前后核对管理员/相关角色权限，测试账号清理。

---

## 8. 测试方案（用例矩阵）

统一：本地测试库 3307、后端 8086、前端 5190；写入脚本串行、快照+finally 恢复+drift=0；截图等待字体/CSS/图片/全页滚动；脚本输出 `PASS/FAIL` 与 `==== 汇总: X/Y ====`。

| # | 用例 | 数据量 | 操作步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|---|
| L1 | About 后台分组/开关/CTA 移除 | 7 可见模块 + SEO | 进入 `/admin/page-config/about` | 7 个可见分组存在、各 1 个「前台显示」开关且默认开；SEO 组无开关；无「底部 CTA」分组/cta 字段；只读账号开关/保存/上传禁用；无 JS 错误 | `admin-about-page-test.mjs` | 无 |
| L2 | Vision 4 图后台配置 | 默认 4 张 + 上传 1 张 + 删除 + 上限 | 后台 Vision 组预览/上传/排序/保存/恢复默认 | 默认 4 张预览 naturalWidth>0；上传后保存接口/公开接口/前台 `.about-vision-images img` 顺序一致；上限 4 时新增禁用；删除后 3 张；恢复默认/快照 drift=0；测试上传图清理 | `admin-about-page-test.mjs` | finally 恢复快照；清理上传图 |
| L3 | Vision 前台视觉 | 1920/1440/390 | 等字体/CSS/图片+滚动+截图+computed | 深蓝底色+深色遮罩；1440 容器 x=120 w=1200；左图 2×2 每张圆角>0、4 张全部加载；左图右边界 < 右文左边界；文块靠右（右边界≈容器右边界）；字体 MontserratDetail/字号/字重/颜色达基线；390 无溢出、2×2 在文字上方；截图 | `about-visual-layout-test.mjs` | 无 |
| L4 | Brand 左对齐 | 1920/1440/390 | 同上 | `.about-brand-content` x≈容器左边界（1440≈120）、文字 left、宽 580±2、字体不变；无溢出；截图 | `about-visual-layout-test.mjs` | 无 |
| L5 | Strength hover 放大 | 1440 + 390 | hover 第一张图/移出/模拟 reduced-motion | 默认 transform none；hover scale≈1.08±0.02、transition 含 transform ≤0.6s；移出恢复；布局尺寸不变、无溢出；390 无 hover 依赖；reduced-motion 不放大 | `about-visual-layout-test.mjs` | 无 |
| L6 | CTA 移除 + Subscribe 不受影响 | 1 组 | 前台 `/about`、后台、接口、页脚 | 前台无 `#about-cta`/无「Ready to discuss your project?」/无 `.about-cta-btn`；后台无底部 CTA；admin/public 接口无 `about.page.cta.*`；DB 旧行仍存在；全站页脚 `Subscribe to Our Newsletter` 与社交图标仍渲染、`home.subscribe.*` 值不变；无 JS 错误 | `admin-about-page-test.mjs` + `about-visual-layout-test.mjs` | 无写入 |
| L7 | About 7 个模块开关 | 7 个逐关→开 | UI 逐个关闭保存→刷新 `/about`→恢复 | 每个模块关闭后公开接口对应 `'false'`、前台对应区块 DOM=0、其它区块/H1=1/JSON-LD 正常；面包屑始终存在；Banner 关闭时面包屑/H1 仍在；重新打开恢复；只读 403；缺失键视为开 | `admin-about-page-test.mjs` | finally 恢复快照 drift=0 |
| L8 | Contact 4 个模块开关 | 4 个逐关→开 | 后台逐个关→保存→`/contact`→恢复 | 开关默认开；关闭后公开接口 `'false'`、前台对应区块隐藏；面包屑始终存在、H1=1；Direct+Inquiry 同关时 form-section 外框不渲染、无空壳；重新打开恢复；390 无溢出；无 JS 错误 | `contact-visibility-test.mjs` | finally 恢复快照 drift=0 |
| L9 | 首页 8 个区块开关 | 8 个逐关→开 | 后台首页配置每个页签关→保存→前台 `/` →恢复 | 8 个开关默认开；逐个关闭后公开接口 `'false'`、前台对应区块 DOM=0（news 同时隐藏展会区与 News & Insights）；hero 关闭时 H1=1（视觉隐藏保留）、其它区块正常；页脚 Subscribe 始终存在；重新打开恢复；只读禁用/403；无 JS 错误 | `home-visibility-test.mjs` | finally 恢复快照 drift=0 |
| L10 | 首页 H1/SEO/无溢出 | 1920/1440/390 | hero 开启/关闭两态 + 全页断言 | 两态 H1=1；`documentElement.scrollWidth-clientWidth<=1`；页脚 4 栏/导航存在；无 JS 错误 | `home-visibility-test.mjs` + 路由回归 | 无 |
| L11 | 详情配置入口迁移 | 产品类目 N + 新闻类目 M | 产品管理列表/产品编辑页→类目管理（产品/新闻）→进入配置→返回 | 产品管理所有行「详情配置」按钮=0；产品编辑页（新建/编辑）「详情配置」按钮=0；类目管理产品类目全部 N 行各 1 个按钮、新闻类目 M 行 0 个；点击进入 `:id/detail-config` 加载成功；返回按钮文案「返回类目管理」并跳 `/admin/categories`；旧 URL 直达可用（有 category.view）；无 JS 错误 | `category-detail-config-entry-test.mjs` | 无写入（只读/同值保存） |
| L12 | 详情配置 3 模块开关 | 3 个逐关→开 + 保存 | 后台详情配置 3 个 Panel 开关逐个关→保存→产品详情前台→恢复 | 3 个开关默认开；关闭后 GET 详情配置/公共分类接口/前台 `ProductDetail` 对应区块 DOM=0；内容数据仍在（重新打开恢复显示）；全开时 3 区块都显示（有内容时）；保存/公开/前台一致；无 JS 错误 | `category-detail-config-entry-test.mjs` | finally 恢复快照（category 详情字段）drift=0 |
| L13 | 详情配置权限与负向 | 5 个临时角色 + 负向请求 | 创建角色：① `category.view`+`category.detailConfig`（无 `category.edit`）；② `category.view`+`category.edit`（无 detailConfig）；③ `category.view`+`category.edit`+`category.detailConfig`；④ 仅 `product.view+product.edit`；⑤ 无权限；各走查 UI/路由/API；角色权限弹窗检查新权限项可独立勾选；负向 API | ① 可见类目行「详情配置」按钮、可进入页面并 GET/PUT 200、不能编辑类目；② 看不到详情配置按钮、直接进入路由被拦、GET/PUT 403、可正常编辑类目；③ 两者都可用且互不干扰；④ 无入口、路由拦截、GET/PUT 403；⑤ 403；角色权限弹窗「类目管理」动作列表出现「详情配置」且与「编辑类目」独立保存生效；非法开关值/超限/未知键 400 中文错误；DB 无变化/无重建；临时角色清理 | `category-detail-config-entry-test.mjs` | 临时角色/用户删除 |
| L14 | 配置接口负向（About/Contact/Home） | 各 2 条 | 未知键、vision.images 5 项/空 image、visible 值非法、只读 PUT | 400/403 中文错误；DB 无变化；无重建入队 | `admin-about-page-test.mjs` / `contact-visibility-test.mjs` / `home-visibility-test.mjs` | 断言不变 |
| L15 | 三视口截图 + 全量回归 | 全路由 + 脚本 | 串行执行 `admin-menu-page-config-test`、`admin-p2-functional-test`、`admin-sticky-actions-test`、`req41-route-sweep`、`req47-route-sweep`、`req7-seo-test`、`npm run test:e2e`（14 条）、1920/1440/390 全路由；`npm run typecheck`；后端 package | 全部 PASS；H1=1、无横滚、页脚/导航存在；e2e 14/14；构建通过；无控制台/网络错误；截图 `about-req49-*`、后台 `*-req49-{1440,390}.png` | 各既有脚本 | 按脚本清理 |
| L16 | 本地 L3 真实走查 | ADMIN + 受限 + 访客 | ADMIN：About 关 Vision/改图→保存→前台；首页关一个区块→前台；类目管理进详情配置关开关→前台详情→恢复；受限角色越权；访客浏览 `/`、`/about`、`/contact`、产品详情 | 真实业务流全过；数据恢复无残留；截图/记录留档 | 人工 + 脚本证据 | 恢复快照 |
| O1 | 线上只读 + 最小写入恢复（About） | 1 个开关 + 页面断言 | 临时密码登录→后台 About/首页/Contact/类目管理→UI 关 Vision 开关→公开接口/前台消失→恢复；详情配置从类目管理进入同值保存恢复 | 后台/前台断言同 L1-L13 关键值；PUT 200/恢复 drift=0；无 CTA；页脚 Subscribe 仍在；无 JS 错误 | `about-page-online-test.mjs`（更新） | finally 恢复线上快照；不写线上上传文件 |
| O2 | 线上首页/Contact/详情配置开关 | 各 1 个模块 | 线上最小写入→前台隐藏→恢复；详情配置开关关→产品详情隐藏→开→恢复 | 同 L8/L9/L12 关键断言；线上数据恢复 drift=0 | `home-contact-visibility-online-test.mjs`、`category-detail-online-test.mjs`（新增） | finally 恢复快照；生产内容不变 |
| O3 | 线上版式截图 | 1440 + 390 | 等字体/CSS/图片+滚动→分节截图 | 同 L3-L6；`about-online-req49-{1440,390}-*.png`；无空白/坏图；对照竞品记录差异（仅内容/素材/用户指定方向） | `about-page-online-test.mjs` | 无写入 |
| O4 | 线上 L0/L2/L3 必做 | 全站 | 首页/登录/401、`yq_app`/`yq_db`；`route-sweep-online.mjs` 全路由×1920/1440/390；`e2e-l3-online-test.mjs` 真实写入恢复 | 按 AGENTS 四级验收全过并记录 | 既有脚本 | 按脚本恢复 |

---

## 9. 风险评估与回滚

| 类别 | 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|---|
| 视觉 | Vision 遮罩过深/过浅、白字仍不清 | 中 | 可读性不达标 | 深蓝遮罩 rgba(4,28,54,.78–.66)+深蓝底色，实测对比度/截图，后台 hint 同步 |
| 视觉 | Vision 2×2+文字右在 390 挤压 | 中 | 移动端版式差 | ≤650 图片 2×2 在文字上方、文字下方堆叠；L3 断言 overflow=0；截图 |
| 视觉 | Brand 左移后与左侧世界地图背景文字对比不足 | 中 | 可读性 | 保持深蓝背景；若实测对比不足按“结论—原因—整改”请示是否加深遮罩（方案默认不改 Brand 背景） |
| 交互 | Strength hover 在触屏触发/抖动 | 低 | 体验 | 仅 `@media (hover:hover)` 生效、overflow hidden、reduced-motion 关闭；L5 断言 |
| 功能 | 删除 CTA 误伤全站 Subscribe | 低 | 转化/全站 | 已核实 CTA 与 `PublicSubscribe.vue`/`home.subscribe.*` 完全独立；L6/O1 显式断言 Subscribe 仍在且文案不变 |
| 功能 | 开关隐藏区块导致 H1=0/布局空壳/SEO 受损 | 中 | 页面/SEO | About/Contact/Home 隐藏 hero/banner 时保留视觉隐藏 H1 与面包屑；Contact 两栏全关隐藏外层；L7-L10 断言 H1=1、JSON-LD、无空壳 |
| 功能 | 旧数据无新键/新列 | 低 | 默认隐藏/报错 | 前后端缺省视为 true；vision.images 缺省默认 4；category 新列 default 1；L1-L12 覆盖 |
| 数据库 | Liquibase 迁移 035 在生产执行 | 中 | 上线失败/数据风险 | 上线前先本地 3307 验证；生产先 `mysqldump` 备份数据库到备份目录；changeSet 仅 ADD COLUMN 带默认值，可回滚 drop 列或保留；按固定部署流程验证 Liquibase 日志成功 |
| 权限 | 新增 `category.detailConfig` 后角色配置变化/授权遗漏 | 中 | 业务入口不可见或越界 | 迁移默认授予现有 `category.edit` 角色及 SUPER_ADMIN/ADMIN，避免上线断权；上线前核对角色权限清单并在执行文档列出；角色权限弹窗可独立勾选/取消「详情配置」；L13 覆盖 5 类角色与独立勾选保存 |
| 回归 | 首页/类目/产品行按钮变化影响旧断言、表格宽度 | 中 | 回归失败 | 全量回归 L15；只更新受影响断言；修复后整套重跑 |
| 线上 | 重建 4–5 分钟期间 Cloudflare 502/521 | 中 | 线上测试中断 | 沿用已加固重试/轮询；低峰部署；不由此判产品失败 |

### 回滚步骤

- **代码层**：功能单独提交 REQ-49 commit；回滚 `git revert <sha>` 或 checkout 上一 `deployed_sha` 推送 → Actions 绿 → 服务器拉取重建 → 同步 `deploy-state/deployed_sha`；恢复旧页面/控制器/实体/changelog（Liquibase 已执行的 035 不回滚，保留新列不影响旧代码运行）。
- **数据层**：settings 新键为新增、旧 cta 行保留，回滚后旧代码忽略新键；category 新增 3 列保留无害，如需清理可另执行 `ALTER TABLE category DROP COLUMN ...`（需再次确认/备份）；上线前 DB 备份文件保留用于极端恢复。
- **配置/素材层**：Vision 上传图留在 uploads（可图片管理清理）；默认素材随代码回滚；测试后所有开关恢复默认 true，无残留。
- **线上失败**：非阻断→本地修复→全量回归→提交部署→重跑同一线上用例；阻断（白屏/500/数据错乱）→立即回退上一 `deployed_sha` 排查。

---

## 10. 耗时与消耗预估

| 阶段 | 工时 | 说明 |
|---|---|---|
| 方案确认 + 执行前文档/权限/数据库复核 | 0.25h | 重读 AGENTS/ADMIN/UI/计划、核对角色与线上分类 |
| 前端 About 优化（Vision/Brand/Strength/CTA + Vision 4 图编辑器 + About 开关） | 1.5h | About.vue、AboutConfig.vue、aboutPageConfig.ts、CSS |
| 前端 Contact/首页/详情配置开关 + 入口迁移 | 1.75h | ContactConfig/ContactUs、homeContentBlocks/HomeContent/Home.vue、CategoryDetailConfig/ProductDetail、Products/Categories |
| 后端（About/Contact/Home 键与校验、详情配置权限/字段、Liquibase 035） | 0.75h | PageContentController、PublicSettingController、Category/CategoryDetailConfigController、changelog |
| 本地测试脚本更新/新增 + 本地 L0–L3 全量回归修复 | 1.5h | admin-about、about-visual、contact/home/detail-entry、既有回归、e2e |
| 上线备份/部署 + 线上 O1–O4 + 截图对照 + 文档/记忆回写 | 1.25h | 含 DB 备份、重建等待与重试 |
| **合计** | **约 7h** | 预计 token 85k–130k；超过 9h / 170k 停下重新对齐 |

---

## 11. 验收标准（可量化）

1. **About CTA 与 Subscribe**：`/about` `#about-cta`=0、「Ready to discuss your project?」次数=0、`.about-cta-btn`=0；后台无「底部 CTA」分组/cta 字段；admin/public 接口无 `about.page.cta.*`；DB 旧行仍在；全站页脚 `Subscribe to Our Newsletter` 仍渲染且 `home.subscribe.*` 值不变（所有页面）。
2. **Vision**：1440 容器 x=120 w=1200；左侧 `.about-vision-images` 4 张、2×2、每张圆角≥12px（18px）、naturalWidth>0；左图区右边界 < 右文区左边界；文字块靠右；背景为深蓝底+深色遮罩（非 `#8ecdec` 浅蓝）、白字可读；字体 MontserratDetail 与基线一致；1920/390 无溢出；后台 4 图可替换/排序/增删、保存后后台/公开/前台 src 顺序一致、缺省回退默认 4 张。
3. **Brand**：1440 `.about-brand-content` x≈120、left 对齐、宽 580±2；1920/390 一致；字体/颜色不变。
4. **Strength hover**：1440 hover 图片 scale≈1.08±0.02、transition 含 transform；移出恢复；布局不变、无溢出；390 无 hover 依赖；reduced-motion 关闭放大。
5. **显示开关**：About 7 + Contact 4 + 首页 8 + 详情配置 3 = 22 个开关；全部默认开启；每个逐个关闭后公开接口/接口值 `'false'`、前台对应区块 DOM=0、其它区块/H1=1、面包屑始终在、JSON-LD 正常；重新打开恢复；只读账号禁用且 403；缺省视为开。
6. **首页**：8 个开关逐项生效（news 同时隐藏展会区+News & Insights）；hero 关闭 H1=1（视觉隐藏）；页脚 Subscribe 不受影响；1920/1440/390 无横滚。
7. **详情配置与权限**：产品管理列表行 + 产品编辑页「详情配置」按钮均为 0；类目产品类目全部行各 1 个按钮、新闻类目行 0；点击进入加载/保存正常；返回按钮「返回类目管理」跳 `/admin/categories`；角色权限弹窗「类目管理」动作列表出现独立「详情配置」权限且可与「编辑类目」分别勾选/取消并保存；`category.view`+`category.detailConfig` 账号可进入并保存详情配置但不能编辑类目；`category.view`+`category.edit` 账号看不到按钮且详情配置路由/接口 403；仅 `product.view/product.edit` 账号不可见入口且路由/接口 403；无权限 403；3 个开关逐项控制前台详情模块显隐且数据不丢；旧 URL 有 `category.view`+`category.detailConfig` 可访问。
8. **接口/数据**：未知键/非法 visible/vision.images 超 4/空 image/非法开关值/只读 PUT 全部 400/403 中文错误，DB 无变化、无重建；正常保存审计动作名不变、changed>0 入队；测试后快照恢复 drift=0、上传测试图/临时角色清理；Liquibase 035 在测试库/线上成功执行，3 列默认 1。
9. **构建/回归/SEO**：`vue-tsc --noEmit` 0 错；后端 package 成功；本地 L0–L3 全过（含 `npm run test:e2e` 14/14、三视口路由、P2/菜单/吸底/SEO）；`/`、`/about`、`/contact`、`/about/:slug` 200；sitemap 含 `/about`；H1=1；三视口无横滚。
10. **截图证据**：本地 `docs/ours-ref/about-req49-{1920,1440,390}-*.png`、后台 `docs/admin-ref/{about-config,home-content,category-detail-config}-req49-{1440,390}.png`；线上 `docs/ours-ref/about-online-req49-{1440,390}-*.png`；截图前字体/CSS/图片/滚动就绪，无空白/坏图。
11. **上线结果**：实现提交 SHA、Actions success、服务器 `deployed_sha=<sha>` 一致；线上 O1–O4 全过（含写入恢复 drift=0、L0/L2/L3）；DB 备份文件存在；文档/记忆回写完成。

---

## 12. 上线步骤与线上验证清单

1. **确认与复核**：用户明确确认本修订方案（含待确认项）后，重读最新文档；核对线上/测试角色权限与类目数据；确认本地与线上基线 SHA。
2. **实现**：按第 6 节逐文件修改；同步更新 `spec/req49-about-optimization/execution.md`；发现新问题先改方案再改代码。
3. **本地构建/静态**：`npm run typecheck` 0 错；`mvn -q -DskipTests package` 成功；预渲染 H1 守门通过。
4. **数据库迁移本地验证**：本地 3307 启动 Liquibase 执行 035（确认三列存在、默认 1、旧数据正常）。
5. **本地测试（串行）**：
   - 拉起后端 8086（3307 测试库）+ Vite 5190；
   - `admin-about-page-test.mjs`、`about-visual-layout-test.mjs`、`contact-visibility-test.mjs`、`home-visibility-test.mjs`、`category-detail-config-entry-test.mjs`；
   - 既有回归：`admin-menu-page-config-test.mjs`、`admin-p2-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req7-seo-test.mjs`、`npm run test:e2e`（14 条）；1920/1440/390 全路由脚本；
   - 本地 L3 真实走查 + 截图对照；全部 PASS 才提交。
6. **提交与推送**：`git status --short` 只暂存 REQ-49 相关文件；`git add ...`；`git commit -m "feat(about): refine about layout, add module visibility toggles, move detail config to categories"`；`git push ssh://git@github.com/sfcoolboy/yqwiremesh.git main`（`main -> main`）。
7. **CI**：`node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <sha>` 等 run success（退出码 0）。
8. **生产数据库备份**：部署前 SSH 执行 `mysqldump` 备份生产库到服务器/项目备份目录（记录备份文件名与时间；按既有备份规范，不泄露密码）。
9. **服务器部署**：`ssh -o BatchMode=yes ubuntu@43.134.238.57 "cd /opt/yqmetals && git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha && cat deploy-state/deployed_sha"`；确认 Liquibase 035 执行成功（日志/查 `category` 三列 default 1）；`docker ps` 正常。
10. **线上 L0**：首页/登录/`/api/admin/login` 401、静态资源、H1=1、无横滚、容器状态。
11. **线上 L1/L2/L3**：
    - `about-page-online-test.mjs`（更新 O1–O3）；
    - `home-contact-visibility-online-test.mjs`、`category-detail-online-test.mjs`（最小写入并恢复）；
    - `route-sweep-online.mjs` 全路由 × 1920/1440/390；
    - `e2e-l3-online-test.mjs` 真实写入并恢复；线上证据保存。
12. **回写与清理**：`spec/req49-about-optimization/execution.md` 记录提交 SHA、Actions run#、deployed_sha、DB 备份文件名、本地/线上 L0–L3 对账表、用例汇总、截图路径、差异/解决项；`FEATURE-EXECUTION-PLAN.md` 登记 REQ-49 及结果；`ADMIN-DESIGN-SPEC.md` 更新 About/Contact/首页/详情配置开关与类目详情入口；`UI-INTERACTION-SPEC.md` 更新前台视觉变更；更新记忆；停本地 8086/5190；清理测试上传图/临时角色；提示用户删除临时密码文件。

---

## 待用户确认项（均已按用户最新反馈修订，无异议即执行）

1. **已确认**：首页「订阅与社交」不加首页显示开关（保持全站 Subscribe 不动）；8 个首页区块加开关。
2. **已确认**：详情配置 3 个模块（工艺流程/包装运输/安装问答）都加开关；同意新增 `category` 3 列（Liquibase 035 + 上线前备份 + 测试库先验证）。
3. **已确认**：权限管理中新增独立权限「详情配置」（`category.detailConfig`，挂类目管理下），与「编辑类目」分离；详情配置按钮/页面/接口只由该权限控制（进入类目区域仍需 `category.view`）；产品管理列表与产品编辑页入口全部删除；迁移默认授予现有 `category.edit` 角色及 SUPER_ADMIN/ADMIN，上线后可独立取消。
4. **已确认**：About/Contact Banner 开关只隐藏 Banner 图/首屏内容，面包屑始终显示、H1 保留（视觉隐藏）。
5. **CTA 旧数据**：只从前后台界面与接口白名单移除 `about.page.cta.*`，数据库历史键保留不删。
6. **面包屑实现**：逻辑上保持全局统一导航行为（每页内容不同），本轮不抽公共组件、仅确保始终显示且不参与开关；如你要求统一抽成全局面包屑组件，请说明（会增加 About/Contact 及其它页面的回归面）。
