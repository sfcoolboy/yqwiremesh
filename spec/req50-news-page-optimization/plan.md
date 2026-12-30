# REQ-50 News 页改版（对标 slocable news_catalog/blog）+ News 页后台配置 + 热点管理 执行方案

- 日期：2026-12-30
- 需求编号：REQ-50（REQ-49 之后取号）
- 状态：已确认并执行中（2026-12-30 用户确认；详情页保留标题下居中 meta 行，其余按方案执行）
- 目标页面：`/news`（新闻列表页）；相关：`/admin/page-config/news`（新增 News 页配置）、`/admin/news` 列表、`/admin/news/:id` 编辑页、新闻详情 `/news/:newsSlug` 保持兼容
- 竞品参考：`https://www.slocable.com.cn/news_catalog/blog/`
- 已读文档：`AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`、`spec/req49-about-optimization/plan.md`、`spec/about-page-revamp/plan.md` 及下列代码证据；执行前再次重读最新版本。

---

## 1. 一句话结论

本轮同时调整 **新闻列表页 `/news` + 新闻详情页 `/news/:newsSlug`**：
1) 列表页按竞品 `news_catalog/blog` 重构为：**顶部头图区（背景图 + 标题/文字 + 搜索区）→ 左侧 News 类目下拉框 + 右侧 Submit 按钮 → 下方左侧 Recent Posts 时间倒序列表（每页 12 条） + 右侧 Popular Posts 热点列表（最多 3 条） → 竞品式分页符**；
2) 详情页按竞品详情页重构：**顶部仅保留全宽头图图片 → 竞品式灰底橙色链面包屑条（Home > News > 类目 > 标题） → 左侧竞品 `.entry` 风格正文 + 右侧 Popular Posts（最多 3 条热点）**；详情页去掉筛选下拉、去掉 Search 卡片、去掉信息填写表单；Related News 区块按竞品移除（待确认项）；
3) 新增后台「News 页配置」管理列表页头图区/文案/搜索区/栏目文案 + 详情页头图；给新闻列表与编辑页加「设为热点」和「热点排序」；完成后本地 + 线上验收并部署。

---

## 2. 现状核查（证据）

### 2.1 前台 `/news` 现状（`frontend/src/views/Public/News.vue`）

- 顶部使用旧 `SubHead`（`:4-8`），无全宽头图区、无头部搜索区。
- 内容区 `yq-container` 两栏：主栏 `news-main` + 右侧 `news-side`（`:10-53`）。
- 筛选：主栏顶部 `yq-tabs` 类目页签（`:15-18`），不是竞品的左侧下拉 + 右侧 Submit。
- 新闻列表：`news-list` 卡片循环（`:20-30`），`PAGE_SIZE = 8`（`:113`），默认全量按后端 `api.news.list()` 顺序，未强制按发布时间倒序（`:124-135`）。
- 右侧栏：Search 卡片是一个 `<form class="yq-search">`（`:35-43`）+ Popular Posts（`:45-53`），Popular 目前按 `viewCount` 排序取前 5（`:120-123`），没有热点排序概念。
- 列表页没有询单表单，但有旧搜索 `<form>` 与旧页签；需求要求「新闻列表页不要表单填写功能」。
- 分页：`PublicPagination` 组件（`News.vue:33`），当前样式 `.yq-pagination` 34px 方框、激活色 `var(--color-accent)`，与竞品 `.pages` 分页样式需重新对齐。
- 路由：`router/index.ts:36` `/news` → `News.vue`；`:37` `/news/:newsSlug` → `NewsDetail.vue`（本轮详情页一并调整）。

### 2.1.1 新闻详情页现状（`frontend/src/views/Public/NewsDetail.vue`）

- 顶部使用旧 `SubHead`（`:4-9`，标题/面包屑为旧样式），无竞品详情页的「全宽头图仅图片 + 灰色面包屑条」。
- 主体 `detail-layout`：左侧 `<article class="article">`（`:16-36`）包含封面图 `.cover`、H1 标题、meta 日期/分类/作者/来源、`.body.yq-prose` 正文、返回链接；右侧 `<aside class="side">`（`:38-62`）目前有旧 Search form（`:39-50`）+ Popular Posts（`:52-61`，按 viewCount 旧逻辑）。
- 下方还有 Related News 3 列区块（`:66-81`）。
- SEO：`NewsDetail.vue` 使用 `newsArticle` 结构化数据（`:?`），H1=1；`/news/:newsSlug` 需保持 200 与详情跳转。

### 2.4 竞品详情页实测证据（2026-12-30 抓取示例 `https://www.slocable.com.cn/news/slocables-2000v-photovoltaic-connectors-obtained-tuv-certification/` HTML + `style02.css`）

- 顶部 `<section class="sys_sub_head">`：`<div class="head_bn_item"><img ...></div>`（Banner 仅图片）+ `<section class="path_bar"><ul class="layout"><li>Home</li><li>News</li><li>Blog + 当前标题</li></ul></section>`；
- 面包屑 `.path_bar` CSS：`padding: 11px 0; background: #efefef;`；`li / li a { color: #ff9055; font-size: 18px; line-height: 38px; }`；首项及其链接 `#202020`；每项前 `content: '>'; margin: 0 5px;`（首项无 `>`），与竞品列表页/About 页面包屑不同，详情页是**灰底橙色链面包屑条**；
- 主体 `<section class="blog_post_warp"><div class="layout"><div class="blog_post_main d_flex">`：左侧 `blog_post_left` 内 `<article class="entry blog-article">` 为富文本正文；右侧 `blog_post_right` 为 `Popular Posts`（`blog_post_aside` 灰底 `#f1f1f1` padding 20，`.blog_post_item + .blog_post_item { margin-top: 21px; }`，`h2 font-size:18px`）；竞品详情页在正文后有 inquiry form，但**用户明确要求我方详情页不要信息填写表单**；
- 正文 `.entry` CSS：`color:#666; padding:15px 0;`；`p { margin:0; padding:8px 0; font-size:16px; line-height:1.8; }`；`a { color:#0030FF; }`；`table { margin-bottom:20px; width:100%; border-collapse:collapse; }`，`th,td { border:1px solid #ccc; background:#fbfbfb; color:#666; padding:0 15px; height:30px; font-size:12px; line-height:1.5; }`，`th { background:#eee; }`；
- 竞品详情页没有列表页的左侧筛选下拉/Submit，没有旧 Search 卡片；右侧仍是 Popular Posts。

### 2.2 后台 News 管理与数据现状

- 菜单/路由：`/admin/news`（`router/index.ts:62`）、`/admin/news/new`（`:63`）、`/admin/news/:id`（`:64`），前缀权限 `news.view`（`:13`）。
- 管理列表 `Admin/News.vue`：表头「新闻标题/分类/状态/排序/图片/操作」（`:22-50`），操作有查看/编辑/发布下线/删除；无「热点」列、无「热点排序」。
- 编辑页 `Admin/NewsEdit.vue`：标题 `:13-16`、分类下拉 `:22-?`、保存按钮 `:83-85`；无热点字段。
- 后端实体 `backend/src/main/java/com/yqmetals/entity/News.java` 字段：`id,title,slug,summary,content,coverImageUrl,category,source,author,viewCount,publishDate,createTime,updateTime,deleted,status,publishedAt,homeFeatured,homeSort`——**无热点/热点排序字段**；`homeFeatured/homeSort` 是首页新闻展示用途，不复用为 Popular Posts 热点。
- `NewsController.java`：`GET /api/news`（`:22`）、`GET /admin/list`（`:27-28`）、`GET /category/{category}`（`:33`）、`GET /{idOrSlug}`（`:38`）、`POST`（`:43-44` news.create）、`PUT /{id}`（`:51-52` news.edit）、DELETE（`:61` news.delete）。
- 新闻类目：`category` 表 `type='NEWS'`（类目管理页签「新闻类目」），公开接口 `api.categories.listByType('NEWS')` 已在 `/news` 使用（`News.vue:88-96`）。

### 2.3 后台「新闻页文案」现状

- 目前新闻页文案在「其他页面文案」页签里（`Settings.vue` 的 `news` 页签，与其他 6 个页签共 7 个），只有纯文字：`news.hero.title/desc`、`news.search.title/placeholder`、`news.popular.title/empty`、`news.all`、`news.empty`、`seo.news.title/description` 等；**不支持头图（背景图）、搜索区样式/按钮配置、独立页面配置**。
- 可复用模式：REQ-49 的 `AboutConfig.vue` / `ContactConfig.vue` + `PageContentController`（`GET/PUT /api/admin/page-content/{about,contact}`、白名单校验、审计、自动重建）与 `settings.view/settings.edit` 权限、SSR `useSsrData`、`PublicPagination`。

### 2.4 竞品实测证据（2026-12-30 抓取 `https://www.slocable.com.cn/news_catalog/blog/` HTML + `style02.css`）

- 页面标题：`Blog |`；列表主结构：
  - `<section class="blog_post_warp"><div class="layout"><div class="blog_post_main d_flex">`；
  - 左侧 `<div class="blog_post_left">`：`<div class="blog_post_title">Recent Posts</div>` + `<ul class="blog_post_list">`，每条 `<li class="blog_post_slide"><a><div class="item_img"><img ...></div><div class="item_info"><time>日期</time><h2>标题</h2><p>摘要</p><span>Learn more + icon</span></div></a></li>`；
  - 右侧 `<div class="blog_post_right"><div class="blog_post_title">Popular Posts</div><ul class="blog_post_aside"><li class="blog_post_item"><a><h2>标题</h2><div class="item_img"><img></div><div class="item_info"><p>标题...</p></div></a></li>...`.
- 竞品 CSS 关键值（`style02.css`）：
  - `.blog_post_main { padding: 60px 0 100px; }`
  - `.blog_post_left { width: 58%; }`，`.blog_post_right { width: 37%; }`（左右约 5% 间距）
  - `.blog_post_title { font-size: 37px; margin-bottom: 20px; color: #202020; font-family: Montserrat_SemiBold; font-weight: normal; }`（移动端 28px）
  - `.blog_post_slide .item_img { width: 58%; overflow: hidden; }`，图片过渡 `.35s ease`（hover 放大）
  - `.blog_post_aside { padding: 20px; background-color: #f1f1f1; }`（移动端 padding 10px）
  - 分页：`.pages span.current { border-color: #ff9055; background-color: #ff9055; color: #fff; }`；分页项为方框边框样式（执行前用 Playwright 采集 1440/390 精确宽高、间距、边框色并落盘 `docs/competitor-ref/news-sloco-*`，对比 About 的采集流程）。
- 竞品字体沿用全局 `Montserrat` 系列；我方前台 font-family 体系见 `frontend/src/style.css`（执行时按竞品 computed 对照，验收字体族/字号/行高/字重）。
- 竞品头图/搜索区值以执行前 Playwright 实测为准（页面有 cookie 弹窗需屏蔽；等待字体/CSS/图片/滚动后采集截图与 JSON），方案先按用户描述固定结构：全宽头图区含背景图、标题/描述文字、搜索输入与搜索按钮；筛选区左下拉右 Submit。

---

## 3. 目标与非目标

### 目标

1. **前台 `/news`**：
   - 顶部全宽头图区：背景图 + 标题 + 描述 + 搜索区（搜索输入框 + 搜索按钮）；图/文字/搜索占位/按钮文案/搜索标题均可在后台配置。
   - 筛选区：左侧仅一个下拉（默认 `News` = 全部新闻；选项为 `News` + 所有已发布新闻类目），右侧 `Submit` 按钮；点击 Submit 后列表显示所选类目新闻（全部或某一类目），重置到第 1 页。
   - 内容区：左侧 `Recent Posts` 主列表（默认全部新闻按发布时间倒序；按类目筛选后显示该类目下按发布时间倒序）；右侧 `Popular Posts` 热点列表（只显示设为热点的新闻，按热点排序值升序、同排序按发布时间倒序，取前 3 条；无热点时显示空提示）。详情页右侧同样显示 Popular Posts（最多 3 条热点）。
   - 分页：列表每页 12 条；分页符样式与竞品 `.pages` 一致（方框边框、当前页橙底 `#ff9055` 白字、前后箭头，三视口可用）。
   - 列表页**不出现询单/留言表单**；无旧的顶部类目页签、无旧右侧 Search 卡片、无旧页签式表单。
   - 布局/间距/字号/颜色/卡片结构/响应式与竞品对齐（1440 容器 1200、左列 58% 右列 37%、标题 37px Montserrat 系列、右侧 Popular 灰底 `#f1f1f1` padding 20 等；移动端按竞品 390 实测对齐）。
   - 保留 SEO：`seo.news.title/description`、H1=1、breadcrumb JSON-LD（如当前有）、sitemap `/news`、`/news/:slug` 详情跳转、旧 `/news` 查询参数兼容（如 `?q=` 可继续进入搜索状态）。
2. **前台 `/news/:newsSlug` 详情页**：
   - 顶部全宽头图**只保留图片**（无覆盖文字/标题），头图可在 News 页配置单独上传替换（默认复用列表头图）；
   - 面包屑改为竞品详情页样式：全宽灰底 `#efefef`、padding 11px 0、18px/38px、链接 `#ff9055`、首项 `#202020`、`>` 分隔符；内容 `Home > News > 新闻类目 > 当前新闻标题`（类目链接带 `?category=` 回到列表筛选）；
   - 去下方筛选下拉/Submit、右侧 Search 卡片；
   - 正文区左侧按竞品 `.entry.blog-article` 样式（`#666`、p 16px/1.8、a 蓝链、表格边框样式等），保留 H1=1（当前新闻标题作为正文标题展示并保持 SEO）；
   - 右侧 Popular Posts（与列表页同一热点数据、最多 3 条、灰底 `#f1f1f1` padding 20）；
   - 页面不出现信息填写/询单/留言表单；Related News 区块按竞品移除（推荐，见待确认项）。
2. **后台 News 页配置**：新增独立页面 `/admin/page-config/news`（菜单「News页配置」），管理头图区（背景图上传/URL/预览/恢复默认、标题、描述、搜索区占位/按钮文案/搜索标题）、列表栏目标题（Recent Posts / Popular Posts）、筛选项默认文案（News）、Submit 按钮文字、空列表/无热点提示、SEO 标题/描述；保存走白名单、审计、自动重建；只读账号禁用。
3. **后台热点管理**：
   - 新闻列表新增「热点」开关/按钮与「热点排序」数字（可保存），以及「热点」列显示；编辑页新增「设为热点」复选框与「热点排序」数字输入；
   - 仅 `news.edit` 可改；保存后公众列表/Popular Posts 生效；排序值越小越靠前（默认 0；相同按发布时间倒序）。
   - 数据库新增字段（Liquibase 迁移 036），旧新闻默认非热点、排序 0。
4. **后台一致性**：NewsConfig 所有图片尺寸提示与前台实测一致（头图尺寸/裁切/主体安全区）；文案默认值与前台默认一致；同步更新 `ADMIN-DESIGN-SPEC.md`。

### 非目标（本期不做）

1. 详情页不改新闻正文 HTML 数据本身/编辑逻辑；不引入竞品详情页的 inquiry form；不改详情页 SEO 结构化数据字段（保持 `newsArticle` 等）；不改详情页的评论/分享等竞品未要求功能。
2. 不改首页「新闻与展会」/首页新闻展示（`homeFeatured/homeSort`）逻辑，不与热点字段混用。
3. 不改新闻类目管理（Categories）功能与类目数据；筛选下拉动态读取已有新闻类目，不新增后台类目管理页。
4. 不在新闻列表页加入询单/留言/订阅表单。
5. 不新增权限点（News 页配置复用 `settings.view/settings.edit`；热点编辑复用 `news.edit`；不修改角色权限表）。
6. 不删除旧 `news.*` / `seo.news.*` settings 键；不迁移旧文案（NewsConfig 缺失键回退默认值；旧键保留白名单兼容）。
7. 不做新闻全文搜索服务端接口改造（沿用现有 `api.news.list()` 前端过滤；如执行前发现列表量级过大再按方案另议）。
8. 不改 `PublicPagination` 在其它页面的现有外观（仅 News 使用竞品式分页变体/样式）。

---

## 4. 备选方案对比表

| 编号 | 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| P1 | 新建独立 `NewsConfig.vue` + `GET/PUT /api/admin/page-content/news` + `news.page.*` 白名单，菜单 `/admin/page-config/news`「News页配置」；从 Settings.vue 移除新闻页签 | 与 About/Contact 配置模式一致；支持图片上传/搜索区/栏目文案结构化；权限/审计/重建复用；菜单可直达 | 新增页面/接口/白名单；需更新 Settings 页签数与回归断言 | **推荐** |
| P2 | 保留在 Settings.vue「新闻页文案」页签扩展图片/搜索字段 | 改动入口少 | 无头图上传/预览、无搜索区结构和栏目分组；Settings 已承载多页签；与独立页面配置体验不一致 | 否 |
| F1 | 筛选区用「左侧下拉（News+所有新闻类目）+ 右侧 Submit」；点击 Submit 才应用筛选，重置第 1 页 | 完全符合用户描述与竞品；避免每次选择抖动 | 需点击一次提交（符合需求） | **推荐** |
| F2 | 下拉 `@change` 即时筛选，不需要 Submit | 少点一次 | 不符合「右侧 Submit 按钮点击后筛选」要求 | 否 |
| S1 | 列表默认按 `publishDate` 倒序，筛选后同类目倒序；Popular 只取热点 (`isHot=true`) 按 `hotSort` 升序，取前 3 | 符合用户「左侧默认时间倒序；右侧热点可排序」；Popular 不受筛选影响 | 用户已确认最多 3 条 | **推荐** |
| S2 | Popular 同时混入按 viewCount 的旧逻辑/无热点回退全部新闻 | 无热点时不为空 | 与「热点可管理/排序」语义冲突；旧 viewCount 数据不可控 | 否 |
| H1 | `news` 表新增 `is_hot TINYINT(1) NOT NULL DEFAULT 0`、`hot_sort INT NOT NULL DEFAULT 0`（Liquibase 036），列表/编辑页真实读写 | 独立于首页 `homeFeatured/homeSort`；语义清晰；旧数据默认非热点 | 需 DB 迁移 + 上线前备份 | **推荐** |
| H2 | 复用 `home_featured/home_sort` 作为热点字段 | 无 DDL | 首页新闻展示与 Popular Posts 需求冲突，必须改首页逻辑，风险大 | 否 |
| H3 | 用 settings JSON 存热点列表 | 无 DDL | 新闻删除/状态变化后引用易脏；列表/编辑页读写不便；无法按新闻查询 | 否 |
| C1 | 分页复用 `PublicPagination` 增加 `variant="news"` 竞品样式（方框、激活 #ff9055、箭头） | 组件复用、其它页面不受影响 | 需扩组件参数/样式 | **推荐** |
| C2 | News.vue 自己写分页 DOM | 不影响组件 | 重复实现、后续分页样式不统一 | 否 |

---

## 5. 用户操作路径

### 5.1 前台访客

- 进入 `/news`：看到全宽头图区（背景图 + 标题/描述 + 搜索输入框 + 搜索按钮）→ 下方筛选行（左侧下拉默认 `News`，选项 `News` + 全部已发布新闻类目；右侧 `Submit`）→ 左侧 `Recent Posts` 列表（默认全部新闻按发布时间倒序，每页 12 条，卡片含图片/日期/标题/摘要/Learn more）→ 右侧 `Popular Posts`（灰底卡片列表，只显示热点，按热点排序值升序）。
- 在左侧下拉选择某新闻类目 → 点击 `Submit` → 列表只显示该类目新闻，按发布时间倒序，分页重置第 1 页；右侧 Popular Posts 保持热点排序不变。
- 在头图区搜索框输入关键词 → 点击搜索按钮/回车 → 列表按标题/摘要关键词过滤（与类目筛选可同时生效；执行前确认是否保留关键词过滤，见待确认项），分页重置第 1 页。
- 分页：数字 / 上一页 / 下一页，每页 12 条，当前页橙底白字。
- 点击任一新闻卡片 → `/news/:newsSlug` 详情页：顶部仅头图图片 → 灰底橙色链面包屑（Home > News > 类目 > 标题）→ 左侧正文（竞品 `.entry` 样式、可见 H1 标题）+ 右侧 Popular Posts（最多 3 条热点）；无筛选下拉、无搜索卡片、无信息填写表单、无 Related News（推荐）。
- 列表页无任何询单/留言/订阅填写表单。

### 5.2 后台管理员

- 登录后台 → 左侧「页面 › News页配置」（`/admin/page-config/news`，路径菜单名按现有页面配置命名规范；权限 `settings.view`）；可编辑头图区背景图（上传/URL/预览/恢复默认）、标题、描述、搜索区占位/按钮文案/标题、Recent Posts / Popular Posts 标题、筛选默认项文案/Submit 按钮文字、空列表/无热点提示、SEO 标题/描述；保存后提示「已保存，前台将在约 2-10 分钟内自动更新」，触发审计与自动重建；只读账号禁用。
- 「其他页面文案」移除新闻页签（原 7 页签 → 6 页签：全局文案、公司信息、产品页、FAQ、工厂页、Contact）。
- 「新闻管理」列表：每行显示是否热点与热点排序；有 `news.edit` 权限可点击「设为热点/取消热点」、修改热点排序数字并保存；支持快速排序（见第 6 节实现细节）；「编辑」进入新闻编辑页同样可设置热点与热点排序。
- 保存后重建完成，前台 `/news` 与新闻详情页的 Popular Posts 顺序变化。
- 后台「News页配置」中头图区可维护列表页头图 + 详情页头图（详情页头图留空/缺省复用列表头图）。

---

## 6. 文件级改动清单

### 前端

| 文件 | 改动 |
|---|---|
| `frontend/src/composables/newsPageConfig.ts`（新增） | 定义 `NEWS_PAGE_DEFAULTS`、`NEWS_PAGE_GROUPS`（头图与搜索区、列表栏目文案、筛选项/空状态、SEO）、可编辑键 `NEWS_PAGE_EDITABLE_KEYS`（`news.page.*` + `seo.news.*`）；默认值：`news.page.hero.image`（列表页头图，默认现有新闻头图素材或自制横幅，执行前确认）、`news.page.detail.image`（详情页头图，默认复用列表头图，缺省回退 `news.page.hero.image`）、`news.page.hero.title`（如 `News & Insights`）、`news.page.hero.desc`、`news.page.search.placeholder`、`news.page.search.buttonLabel`、`news.page.recent.title` = `Recent Posts`、`news.page.popular.title` = `Popular Posts`、`news.page.filter.allLabel` = `News`、`news.page.filter.submitLabel` = `Submit`、`news.page.empty`、`news.page.popular.empty`、`seo.news.title/description`（复用现有键）。 |
| `frontend/src/views/Admin/NewsConfig.vue`（新增） | 独立配置页：复用 AboutConfig/ContactConfig 模式（`PageHeader`、分组卡片、图片上传/URL/预览/恢复默认、只读禁用、吸底 AdminActionBar「查看前台 News / 重新加载 / 保存 News 页配置」、脏检查/离站确认、成功提示、上传使用 `api.upload.image(file, 'news')`、缺失键回退默认）；hint 写明头图实测尺寸（执行前实测后填写）+ 裁切/主体安全区。 |
| `frontend/src/views/Public/News.vue`（重写） | 新结构：全宽 hero（背景图 + 标题/描述 + 搜索输入框/按钮，SSR 设置 + onMounted 重拉）；筛选行（左侧 `<select>` 选项 `News` + `newsCategories`，右侧 `Submit` 按钮）；内容两栏：左侧 `Recent Posts` 卡片列表（`publishDate` 倒序，按类目/关键词过滤，每页 12），右侧 `Popular Posts`（热点过滤、按 `hotSort` 升序 + `publishDate` 倒序、取前 3、灰底 `#f1f1f1` padding 20）；底部 `<PublicPagination variant="news">`；删除旧 `SubHead` 旧页签、旧右侧 Search form、旧 `news-side` 搜索卡片与旧表单；关键词搜索与类目筛选组合生效，支持 URL `?category=`/`?q=`/`?page=` 同步（面包屑类目链接可回到筛选列表）；保留 `useHead` SEO/结构化数据、`/news/:slug` 链接、空状态/加载态、三视口响应式（≤900 单列，移动端按竞品 390 实测）。 |
| `frontend/src/views/Public/NewsDetail.vue`（重写） | 顶部全宽详情头图仅图片（`news.page.detail.image` 缺省回退 `news.page.hero.image`）；竞品式灰底 `.path_bar` 面包屑（`background:#efefef; padding:11px 0; li/a 18px/38px; color:#ff9055; 首项 #202020; '>' + margin 0 5px`，内容 `Home > News > 类目 > 标题`，类目链 `/news?category=`）；主体两栏：左 `<article class="entry blog-article">` 按竞品 `.entry` 正文样式（`color:#666; p 16px/1.8 padding 8px 0; a #0030FF; table/th/td 样式`），H1=news.title 可见；右 `Popular Posts`（同一热点数据、最多 3 条、灰底 `#f1f1f1` padding 20、带封面图/标题/日期）；删除旧 `SubHead` 封面区/meta/Search form/筛选/信息表单；Related News 区块移除（推荐）；保留 `useHead`/`newsArticle` JSON-LD、`/news` 返回链接、三视口响应式。 |
| `frontend/src/components/PublicPagination.vue` | 增加 `variant?: 'default' | 'news'`（默认 default 保持其他页面不变）；news 变体按竞品 `.pages` 样式：方框边框、尺寸/间距、hover、当前页 `#ff9055` 橙底白字、前后箭头；390 适配。 |
| `frontend/src/views/Admin/News.vue` | 列表增加「热点」列（显示是/否或标签）与「热点排序」列；行操作增加「设为热点/取消热点」按钮（`news.edit` 权限显示/禁用）与热点排序编辑（数字输入 `min=0` 保存或上移/下移/失焦保存，执行时按简洁交互实现并写清提示）；保存调用 `api.news.update`，成功后刷新/提示，支持排序更新与失败提示；不改现有查看/编辑/发布下线/删除逻辑。 |
| `frontend/src/views/Admin/NewsEdit.vue` | 新增「设为热点」复选框与「热点排序」数字输入（整数 ≥0，默认 0；`news.edit` 可改；提示「热点用于 News 页 Popular Posts，值越小越靠前」）；表单 load/save payload 包含 `isHot`/`hotSort`；校验非法数字。 |
| `frontend/src/views/Admin/Settings.vue` | 移除 `news` 页签定义与相关模板/CSS/逻辑（其他页面文案剩 6 页签）；不删除后端旧 `news.*` 键。 |
| `frontend/src/router/index.ts` | 新增 `/admin/page-config/news`（`name: AdminNewsSettings`，组件 `NewsConfig.vue`，权限前缀 `settings.view`）；保持不变的路由 `/news`、`/news/:newsSlug`、`/admin/news*`。 |
| `frontend/src/utils/auth.ts` | 菜单在「页面」组增加「News页配置」，位置紧随 Contact页配置（或按现有页面顺序：首页配置 → About页配置 → Contact页配置 → News页配置 → 其他页面文案），权限 `settings.view`；需同步菜单顺序回归测试。 |
| `frontend/src/api/index.ts` | `pageContent` 增加 `getNewsPage: () => request('/admin/page-content/news')`、`saveNewsPage: (data) => request(..., {method:'PUT'})`（若命名与现有约定一致）；`news.update` 复用现有。 |

### 后端

| 文件 | 改动 |
|---|---|
| `backend/src/main/java/com/yqmetals/controller/PageContentController.java` | 新增 `NEWS_PAGE_KEYS`（`news.page.*` + `seo.news.*`）；新增 `GET /api/admin/page-content/news`（`readKeys`）与 `PUT /api/admin/page-content/news`（`@PreAuthorize("hasAuthority('settings.edit')")`、未知键 400、长度/图片 URL ≤500 校验、trim、审计 `更新News页配置`/无变化、changed>0 入队重建 `rebuildService.enqueue("SETTING","更新News页配置",username)`）。 |
| `backend/src/main/java/com/yqmetals/controller/PublicSettingController.java` | `PUBLIC_KEYS` 增加全部 `news.page.*` 键（保留旧 `news.*`/`seo.news.*` 兼容）。 |
| `backend/src/main/java/com/yqmetals/entity/News.java` | 新增 `private Boolean isHot; private Integer hotSort;`（列 `is_hot`、`hot_sort`）。 |
| `backend/src/main/resources/db/changelog/db.changelog-master.xml` | 新增 changeSet `036-news-hot-fields`：`ALTER TABLE news ADD COLUMN is_hot TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN hot_sort INT NOT NULL DEFAULT 0`；可选索引 `CREATE INDEX idx_news_hot_sort ON news (is_hot, hot_sort, publish_date)`；上线前备份 DB、测试库先验证；旧新闻默认非热点/排序 0。 |
| `backend/src/main/java/com/yqmetals/controller/NewsController.java` | 创建/更新新闻接收 `isHot`（布尔，缺省 false）、`hotSort`（整数 ≥0，缺省 0，非法 400 中文错误），保存到实体；列表/详情返回包含两字段；`GET /api/news` 可按现有结构返回全部字段（Popular 前端计算）；权限保持 `news.edit`；其它逻辑不变。 |
| 其他后端 | 无新权限点、无新表；新闻类目沿用 `category` 表 `type=NEWS`。 |

### 测试 / 文档 / 资源

| 文件 | 改动 |
|---|---|
| `docs/competitor-ref/news-sloco-{1440,390}-{top,full,sections}.png`、`news-sloco-measured-{1440,390}.json`、`news-sloco-css.json` | 执行前按 About 采集流程（等待字体/CSS/图片/全页滚动）采集竞品新闻页头图/筛选/列表/Popular/分页实测值与截图。 |
| `scripts/local-test/admin-news-page-test.mjs`（新增/重写） | 后台 NewsConfig 分组/字段/图片上传预览/只读禁用/保存审计重建、`news.page.*` 白名单/未知键 400、Settings 页签 6 且无 News、News 列表/编辑页热点设置与排序、权限 403、负向用例、快照恢复 drift=0。 |
| `scripts/local-test/news-public-layout-test.mjs`（新增） | `/news` 1920/1440/390：头图/搜索区、筛选下拉（News + 全部新闻类目）与 Submit、左侧 Recent Posts 时间倒序（分页 12）、按类目筛选后顺序/数量、Popular Posts 热点过滤+hotSort 排序+上限、分页组件竞品样式与当前页橙底、无表单/无旧页签/无 Search 卡片、无溢出/H1=1、字体/字号/颜色/间距与竞品实测对照、截图 `docs/ours-ref/news-req50-*`。 |
| `scripts/local-test/news-hot-sort-test.mjs`（并入 admin-news-page-test 或独立） | 3 条热点不同排序值 + 1 条非热点 + 1 条同排序值：列表与编辑页设置热点/排序 → 前台 Popular 顺序与排除非热点、同排序按时间倒序、上限 5；取消热点后消失；负向：非法排序值/无权限；恢复快照。 |
| `scripts/online-test/news-page-online-test.mjs`（新增） | 线上 L0/L1/L2：News 页配置只读检查、头图/搜索/筛选/Recent/Popular/分页 DOM 与截图；线上最小写入恢复（改 `news.page.hero.title` marker 或热点排序一次并用快照恢复，校验审计/自动重建；不写线上上传文件）；筛选类目/热点排序只读核对。 |
| 既有回归脚本 | `admin-menu-page-config-test.mjs`（菜单 17→18 项、页面组顺序/权限）、`admin-p2-functional-test.mjs`（Settings 页签数/新闻字段断言）、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req7-seo-test.mjs`、`npm run test:e2e`（14 条）、`route-sweep-online.mjs`、`e2e-l3-online-test.mjs`；仅更新受影响断言。 |
| 文档 | 新增 `spec/req50-news-page-optimization/execution.md`；回写 `FEATURE-EXECUTION-PLAN.md`（REQ-50 登记与结果）、`ADMIN-DESIGN-SPEC.md`（News 页配置字段/热点规则/菜单顺序）、`UI-INTERACTION-SPEC.md`（News 前台改版记录）；截图 `docs/admin-ref/news-config-{1440,390}.png`、`docs/ours-ref/news-req50-*`、`docs/ours-ref/news-online-req50-*`。 |

---

## 7. 数据与权限影响

### 7.1 数据库迁移（唯一 DDL，需上线前备份）

- Liquibase changeSet `036-news-hot-fields`：`news` 表新增 `is_hot TINYINT(1) NOT NULL DEFAULT 0`、`hot_sort INT NOT NULL DEFAULT 0`；可选索引 `idx_news_hot_sort (is_hot, hot_sort, publish_date)`。
- 旧新闻默认 `is_hot=0`、`hot_sort=0`（不会自动成为热点）；无需回填业务数据。
- 本地 3307 先执行验证；线上部署前 `mysqldump` 备份到 `/opt/yqmetals/backup/req50-before-<日期>.sql`；回滚可保留新列（旧代码忽略）或另行 drop。

### 7.2 settings 键（无迁移）

- 新增：`news.page.hero.image`、`news.page.detail.image`、`news.page.hero.title`、`news.page.hero.desc`、`news.page.search.placeholder`、`news.page.search.buttonLabel`、`news.page.recent.title`、`news.page.popular.title`、`news.page.filter.allLabel`、`news.page.filter.submitLabel`、`news.page.empty`、`news.page.popular.empty`（具体键清单以 `NEWS_PAGE_KEYS` 为准，执行时同步方案/测试），复用 `seo.news.title`、`seo.news.description`。
- 旧 `news.*`（hero/search/popular/all/empty 等）保留在库与 PUBLIC_KEYS 兼容，新 `News.vue` 仅读 `news.page.*`（缺省回退默认），不迁移旧值；执行前核对线上旧键当前值是否为默认（若有自定义旧文案需在方案中列出并决定是否作为默认回退读取，见待确认项）。
- 所有图片/文案长度上限：文本 ≤2000、图片/URL ≤500；保存审计 `更新News页配置`，changed>0 入队自动重建。

### 7.3 权限与审计

- News 页配置：`GET` 登录管理员可读；`PUT` 需 `settings.edit`；菜单/路由权限 `settings.view`；只读账号禁用保存/上传并显示只读提示；不改角色权限表。
- 新闻热点：列表/编辑页热点开关与排序需 `news.edit`；只读 `news.view` 可看到热点状态但不可改；后端 PUT 保持 `news.edit` 校验。
- 无新增权限点、无菜单权限变更（仅新增菜单项复用 `settings.view`）。
- 审计沿用现有新闻更新审计与新增 News 页配置审计；重建仅 changed>0 入队。

---

## 8. 测试方案（用例矩阵）

统一：本地 3307 测试库、后端 8086、前端 5190；所有写入脚本串行、快照+finally 恢复+drift=0；截图前等待字体/CSS/图片与滚动触发；脚本输出 `PASS/FAIL` 与 `==== 汇总: X/Y ====`。

| # | 用例 | 数据量 | 操作步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|---|
| L1 | 后台 News 页配置入口/分组/权限 | 1 管理员 + 1 只读账号 | 登录 → 菜单「News页配置」→ `/admin/page-config/news`；只读账号进入 | 菜单含 News页配置且权限 `settings.view`；标题正确、无旧页签栏；头图/搜索区/栏目/筛选/空状态/SEO 分组齐全；只读保存/上传禁用且提示只读；无 JS 错误 | `admin-news-page-test.mjs` | 无写入 |
| L2 | News 页配置保存/白名单/公开接口/前台 | 头图图 1 张 + 4 个文案 marker | UI 上传头图、改标题/描述/搜索占位/Popular 标题 → 保存 → GET admin/public → 刷新 `/news` | 仅提交白名单 `news.page.*`/`seo.news.*`；未知键 400；DB/公开接口=marker；前台头图 src、标题、描述、搜索占位、Popular 标题均更新；保存提示出现；审计/重建；finally 恢复快照并断言 drift=0；上传测试图清理 | `admin-news-page-test.mjs` | finally 恢复；清理上传图 |
| L3 | Settings 页签与菜单顺序回归 | 1 页 | 打开 `/admin/settings` 与后台菜单 | 其他页面文案 6 页签且无 News；菜单总数/顺序与方案一致；只读账号数据不受影响 | `admin-menu-page-config-test.mjs` + `admin-p2-functional-test.mjs` | 无 |
| L4 | 前台头图区/搜索区 | 1920/1440/390 | 等字体/CSS/图片+滚动+截图+computed | 全宽头图区存在（背景图/标题/描述/搜索输入+按钮）；标题字体/字号/行高/颜色对齐竞品实测；搜索输入与按钮位置对齐；三视口无横向溢出、H1=1、图片全部加载；截图 `docs/ours-ref/news-req50-{vp}-hero.png` | `news-public-layout-test.mjs` | 无 |
| L5 | 筛选下拉与 Submit | News 默认 + 至少 2 个新闻类目 + 每类多条新闻 | 选 `News` 默认、逐类选择 → 点 Submit → 前台列表/URL | 下拉选项=News + 所有已发布新闻类目（全量核对）；默认列表=全部新闻按发布时间倒序；选类目 Submit 后只显示该类目、时间倒序、分页重置第 1 页；不点 Submit 时列表不变；无旧页签栏；保留关键词搜索可选过滤 | `news-public-layout-test.mjs` | 无写入 |
| L6 | Recent Posts 列表 + 分页 12 | 构造 ≥13 条（分类/时间不同）测试数据或使用测试库现有数据（≥13 条则全量校验） | `/news` 翻页/筛选后翻页 | 每页最多 12 条；第 1 页 12 条、第 2 页剩余；日期倒序；卡片含图/日期/标题/摘要/Learn more；无表单/无 Search 卡片；分页组件样式符合竞品（方框、当前页 #ff9055 橙底白字、箭头/数字可点）；390 可用 | `news-public-layout-test.mjs` | 若造测试数据，finally 清理并断言行数恢复 |
| L7 | Popular Posts 热点与排序 | 热点 4 条（hotSort 1/2/2/5）+ 非热点 2 条 | 后台列表/编辑页设置热点与排序 → 保存 → 前台 Popular | 非热点不出现；热点按 hotSort 升序显示；相同 hotSort 按 publishDate 倒序；最多 3 条；灰底卡片/标题/日期/链接对齐竞品；无热点时显示空提示；取消热点后消失；快照恢复 drift=0 | `admin-news-page-test.mjs` + `news-public-layout-test.mjs` | finally 恢复新闻热点字段 |
| L8 | 后台新闻列表热点操作 | 1 条新闻 + 权限账号 | 新闻列表：查看热点列/排序；点设为热点/取消热点；修改热点排序保存；编辑页设置热点/排序并保存；只读 `news.view` 账号走查 | 列表/编辑页字段与保存生效；`news.edit` 可改，`news.view` 只读改不了（UI 禁用/接口 403）；非法 `hotSort`（负数/非数字）400；其他新闻字段/状态/发布逻辑不受影响 | `admin-news-page-test.mjs` | 快照恢复 |
| L9 | 负向/权限/审计 | 未知键、非法图片 URL 长度、只读 PUT、NewsConfig 只读账号 | API/UI 负向 | 400/403 中文错误；DB 无变化、无重建；正常保存审计 `更新News页配置` 与重建入队 | `admin-news-page-test.mjs` | 断言数据不变 |
| L10 | 详情页头图/面包屑/正文/热点/无表单 | 1 篇有封面与正文的新闻 + 3 条热点 | 进入 `/news/:slug`，等字体/CSS/图片+滚动，检查 DOM/computed 与截图 | 顶部仅头图图片（无覆盖标题/文字）；面包屑为灰底 `#efefef`、padding 11px 0、18px/38px、链接 `#ff9055`、首项 `#202020`、`>` 分隔，内容 Home>News>类目>标题；无筛选下拉/无 Search form/无信息填写表单；正文 `.entry` 样式（color #666、p 16px/1.8 padding 8px 0、a 蓝链、table 边框）；右侧 Popular Posts 灰底 `#f1f1f1` padding 20、最多 3 条热点且顺序同列表页；无 Related News（按确认结果）；H1=1、无溢出、图片全加载；截图 `docs/ours-ref/news-req50-detail-*`；390 单列适配 | `news-public-layout-test.mjs` | 无写入 |
| L10b | 详情页配置头图/面包屑联动 | 1 个字段 | NewsConfig 修改 `news.page.detail.image` 保存 → 刷新详情页；修改类目/标题 | 详情页头图使用配置值且加载成功；留空/缺省回退列表头图；面包屑类目链接带 `?category=` 点击回列表筛选该类目；恢复快照 drift=0 | `admin-news-page-test.mjs` + `news-public-layout-test.mjs` | 恢复快照 |
| L10c | 版式/字体对照（竞品 L8 类比） | 1440 + 390 分节截图（列表 + 详情） | 对照 `docs/competitor-ref/news-sloco-*` 与 `docs/ours-ref/news-req50-*`，核对 measured JSON | 列表：容器宽 1200（1440）/左 58% 右 37%/标题 37px Montserrat/右侧 Popular `#f1f1f1` padding 20/卡片/图片 hover .35s/分页当前页 `#ff9055`；详情：`.path_bar` 规则、`.entry` 正文规则、右 Popular；三视口无溢出/H1=1；差异仅素材/内容；记录对照表 | `news-public-layout-test.mjs` + 目视/compare_images | 无 |
| L11 | 回归 + 全站三视口 | 全部路由 + 脚本 | 串行运行 `admin-menu-page-config-test`、`admin-p2-functional-test`、`admin-sticky-actions-test`、`req41-route-sweep`、`req47-route-sweep`、`req7-seo-test`、`npm run test:e2e`（14）、`npm run typecheck`、后端 package、Liquibase 036 本地验证 | 全部 PASS；1920/1440/390 全路由 H1=1、无横滚、页脚/导航存在；e2e 14/14；构建/Liquibase 成功；`/news/:slug` 详情仍 200 | 各既有脚本 | 按脚本清理 |
| L12 | 本地 L3 真实走查 | ADMIN + 受限 + 访客 | ADMIN：NewsConfig 改文案/头图 → 保存 → 前台确认；新闻列表设热点/排序 → 前台 Popular 顺序变化 → 恢复；受限角色越权；访客走 `/news` 筛选/翻页/进入详情 | 真实业务路径通过；截图/记录留档；数据恢复无残留 | 人工 + 脚本证据 | 恢复快照 |
| O1 | 线上 News 只读/最小写入恢复 | 1 个文案字段或 1 条新闻热点排序（优先只改单字段） | 临时密码登录 → NewsConfig 只读检查/头图/搜索/筛选/列表/Popular/分页断言；必要时线上单字段 marker 保存→公开接口/前台→恢复原值；热点只读或最小写入恢复 | 线上后台/前台断言同 L1-L9 关键项；PUT 200/恢复 drift=0；无 JS 错误；不写线上上传文件；审计/重建记录 | `news-page-online-test.mjs`（新增） | finally 恢复线上快照（`news.page.*`/`seo.news.*`/新闻热点字段） |
| O2 | 线上版式/截图 | 1440 + 390 | 等字体/CSS/图片+滚动触发 → 截头图/列表/Popular/分页图 | 关键数值/版式同 L10；`docs/ours-ref/news-online-req50-{1440,390}-*.png`；无空白/坏图；对照竞品记录差异 | `news-page-online-test.mjs` | 无写入 |
| O3 | 线上 L0/L2/L3 必做 | 全站 | 首页/登录/401、容器状态；`route-sweep-online.mjs` 全路由 × 1920/1440/390；`e2e-l3-online-test.mjs` | 按 AGENTS 线上四级验收全过并记录 | 既有脚本 | 按脚本恢复 |

- 说明：测试所需 ≥13 条新闻优先评估本地测试库现有数量；不足则创建带 `REQ50测试` 前缀的临时新闻（覆盖 2 类目、多时间、热点/非热点），finally 按快照清理并断言行数恢复；线上不做批量造数。
- 补充：头图上传格式/≤3MB 用 `api.upload.image` 统一校验；NewsConfig 只读账号禁用上传/保存并提示。

---

## 9. 风险评估与回滚

| 类别 | 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|---|
| 视觉 | 只改结构未对齐竞品头图/列表/Popular/分页 | 中 | 用户“与竞品保持一致”不达标 | 执行前 Playwright 采集竞品 1440/390 实测值+截图；按实测实现并逐项断言；L4/L10 对照 |
| 视觉 | 390 下两栏挤压/头图搜索区溢出 | 中 | 移动端不可用 | 断点 ≤900 单列（Popular 移到列表下方）、头图搜索区换行；L4/L6 断言 overflow=0、截图 |
| 功能 | 筛选 Submit 与关键词/类目组合逻辑歧义 | 中 | 结果不符合预期 | 方案默认：类目下拉+Submit 控制类目，头图搜索控制关键词，二者可组合；不点 Submit 不改类目结果；执行前按待确认项确认 |
| 功能 | Popular 热点为空/排序相同/取消热点后顺序 | 中 | 展示异常 | 默认只显示热点、`hotSort` 升序后 `publishDate` 降序、最多 3 条；空显示提示；L7 全量用例 |
| 数据 | 迁移 036 改 news 表 | 中 | 上线风险 | 本地 3307 先验证；生产先备份 `req50-before-*.sql`；仅 ADD COLUMN 带默认；回滚可保留/另 drop |
| 回归 | 菜单 17→18 项、Settings 7→6 页签、新闻列表列变化、分页组件扩展影响旧断言/其它页面 | 中 | 回归失败 | 全量 L11 回归；PublicPagination 默认变体保持旧样式；只更新受影响断言；修复后整套重跑 |
| 数据 | 旧 `news.*` 文案键被弃用/线上旧值非默认 | 低 | 文案变化 | 执行前核对线上旧键值；保留旧键兼容；如旧键有自定义值按待确认项决定是否作为默认回退 |
| 权限 | 热点编辑权限/只读账号越权 | 低 | 安全/体验 | 列表/编辑页按 `news.edit` 控制，后端 PUT 校验；只读账号 L8/L9 覆盖 |
| 线上 | 重建 4–5 分钟 + 偶发 Cloudflare 502/521 | 中 | 线上测试中断 | 复用线上测试重试与轮询；低峰部署 |

### 回滚步骤

- **代码层**：单独提交 REQ-50 功能 commit；回滚 `git revert <sha>` 或 checkout 上一 `deployed_sha` → push → Actions 绿 → 服务器拉取重建 → 同步 `deploy-state/deployed_sha`；恢复旧 News.vue/Settings/NewsConfig/News 列表/编辑/后端/实体/changelog。
- **数据层**：迁移 036 仅新增 2 列且有默认值，回滚后旧代码忽略；如需清理可另行 `ALTER TABLE news DROP COLUMN is_hot, DROP COLUMN hot_sort`（需确认/备份）。settings 新 `news.page.*` 键为新增，回滚后旧代码忽略；旧 `news.*` 未删除。上线前 DB 备份文件保留用于极端恢复。
- **配置/素材层**：NewsConfig 上传头图留在 uploads（回滚不被旧页引用，可图片管理清理）；测试热点字段恢复原值；新静态默认头图随代码回滚删除。
- **线上验收失败**：非阻断→本地修复→全量回归→提交部署→重跑同一线上用例；阻断（白屏/500/数据错乱）→立即回退上一 `deployed_sha` 排查。

---

## 10. 耗时与消耗预估

| 阶段 | 工时 | 说明 |
|---|---|---|
| 执行前文档复核 + 竞品实测/截图采集 + 线上旧 `news.*` 核对 | 0.5h | 竞品 1440/390 头图/列表/Popular/分页实测落盘；确认素材与默认值 |
| 后端：News 页配置接口/白名单、News 热点字段迁移/Controller | 1.0h | PageContentController、PublicSettingController、News 实体、changelog 036、NewsController |
| 前端：NewsConfig.vue + newsPageConfig + 路由/菜单/Settings 移除 | 1.5h | 复用 About/Contact 配置模式 |
| 前端：News.vue 重写 + PublicPagination news 变体 + 响应式/字体对齐 | 1.75h | 头图/搜索/筛选/Recent/Popular/分页/三视口 |
| 前端：后台新闻列表/编辑页热点设置与排序 | 0.75h | News.vue、NewsEdit.vue、API 对接 |
| 本地测试脚本新增/更新 + L0–L3 全量回归修复 | 1.25h | admin-news、news-public、online script、既有回归/e2e |
| 线上备份/部署 + O1–O3 + 截图对照 + 文档/记忆回写 | 1.25h | 含 DB 备份、重建等待/重试 |
| **合计** | **约 8h** | 预计 token 95k–145k；超过 10h / 180k 停下重新对齐 |

---

## 11. 验收标准（可量化）

1. **News 页结构**：`/news` 从上到下存在头图区（背景图+标题+描述+搜索输入+搜索按钮）、筛选行（左侧下拉 + 右侧 Submit）、内容两栏（左 Recent Posts + 右 Popular Posts）、分页；无旧类目页签（`.news-tabs`=0）、无旧右侧 Search 卡片（`.yq-search`=0）、无询单/留言表单（News 页无 `#contact-form`/留言提交表单）。
2. **头图与搜索**：头图区背景图加载成功；标题/描述/搜索占位/按钮文案来自 `news.page.*`；H1=1；搜索提交后列表按标题/摘要关键词过滤并重置第 1 页；三视口无横向溢出。
3. **筛选**：下拉选项 = `News` + 全部已发布新闻类目（与 `api.categories.listByType('NEWS')` 全量一致）；默认 `News`；点 Submit 后只显示所选类目新闻；不点击不改变结果；类目筛选与关键词可组合；分页重置第 1 页。
4. **Recent Posts**：默认按 `publishDate` 倒序；筛选后按该类目 `publishDate` 倒序；每页 12 条（第 1 页 12、末页余量正确）；卡片包含图片/日期/标题/摘要/Learn more；点击进入 `/news/:slug` 200。
5. **Popular Posts**：只显示 `isHot=true` 新闻；按 `hotSort` 升序、同值按 `publishDate` 倒序；最多 3 条；非热点不出现；无热点显示空提示；灰底 `#f1f1f1` padding 20（±2px）；与筛选无关。
6. **后台 News 页配置**：`/admin/page-config/news` 菜单可达（`settings.view`）；头图（列表+详情）/搜索区/栏目/筛选/空状态/SEO 字段齐全；头图上传预览 naturalWidth>0；保存只接受 `news.page.*`+`seo.news.*`；未知键 400；只读账号保存/上传禁用且 403；保存审计 `更新News页配置`、changed>0 入队；其他页面文案 6 页签且无 News。
6b. **详情页**：顶部仅头图图片（无文字覆盖）；面包屑为灰底 `#efefef`、padding 11px 0、18px/38px、链接 `#ff9055`、首项 `#202020`、`>` 分隔，层级 Home > News > 类目 > 标题；无筛选下拉/无 Search 卡片/无信息填写表单；正文 `.entry` 样式与竞品一致（color #666、p 16px/1.8、a 蓝链、table 边框）；右侧 Popular Posts 灰底 `#f1f1f1` padding 20、最多 3 条热点且顺序一致；无 Related News（若确认移除）；H1=1；1920/1440/390 无横滚；头图可由 `news.page.detail.image` 配置，缺省回退列表头图。
7. **热点管理**：新闻列表有热点显示与设置/取消、热点排序保存；编辑页有热点复选框与排序输入；`news.edit` 可改、`news.view` 只读（UI 禁用/接口 403）；非法排序值/负数 400；保存后前台 Popular 顺序与状态同步；快照恢复 drift=0。
8. **版式/字体/截图**：1440 容器 x=120 w=1200；列表左列≈58%、右列≈37%；栏目标题 37px Montserrat 系列 `#202020` mb20（移动端 28px）；右侧 Popular 灰底 `#f1f1f1` padding 20；卡片图片/标题/摘要/Learn more 与竞品结构一致；分页当前页 `#ff9055` 橙底白字；1920/1440/390 截图 `docs/ours-ref/news-req50-*` 与竞品 `docs/competitor-ref/news-sloco-*` 逐区对照通过（差异仅素材/文案）；背景图片 hover 过渡 ≤0.4s（如竞品有）。
9. **数据库/接口**：Liquibase 036 本地/线上成功（`is_hot`/`hot_sort` 默认 0）；GET/PUT 新闻含 `isHot/hotSort`；公开列表返回字段；测试后快照恢复无残留；上传测试图清理。
10. **构建/回归/SEO/上线**：`vue-tsc` 0 错、后端 package 成功；本地 L0–L3 全过（e2e 14/14、三视口路由、菜单/P2/吸底/SEO/路由回归）；`/news`、`/news/:slug` 200；sitemap 含 `/news`；线上 O1–O3 通过（写入恢复 drift=0）；提交 SHA、Actions success、服务器 `deployed_sha` 一致、生产 DB 备份存在、文档/记忆回写完成。

---

## 12. 上线步骤与线上验证清单

1. **确认与执行前复核**：用户确认本方案（含待确认项）后，重读 `AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`、`SEO-EXECUTION-PLAN.md`；采集竞品 1440/390 实测/截图；核对线上旧 `news.*` 键值、新闻类目与新闻数量、角色权限。
2. **实现**：按第 6 节逐文件修改；同步更新 `spec/req50-news-page-optimization/execution.md`；发现新问题先改方案再改代码。
3. **本地构建/静态**：`npm run typecheck` 0 错；`mvn -q -DskipTests package` 成功；预渲染 H1 守门通过。
4. **本地迁移验证**：本地 3307 启动 Liquibase 036，确认 `news.is_hot/hot_sort` 存在且默认 0/旧新闻正常。
5. **本地测试（串行）**：
   - 拉起后端 8086（3307）+ Vite 5190；
   - `admin-news-page-test.mjs`、`news-public-layout-test.mjs`（含 1440/1920/390 截图与竞品实测断言）；
   - 既有回归：`admin-menu-page-config-test.mjs`、`admin-p2-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req7-seo-test.mjs`、`npm run test:e2e`（14 条）、三视口路由脚本；全部 PASS 才提交。
6. **提交与推送**：`git status --short` 只暂存 REQ-50 相关文件；`git add ...`；`git commit -m "feat(news): redesign news page with config and hot posts"`；`git push ssh://git@github.com/sfcoolboy/yqwiremesh.git main`（`main -> main`）；`node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <sha>` 等 run success。
7. **生产备份与部署**：部署前 SSH `mysqldump` 备份生产库到 `backup/req50-before-<日期>.sql`；`ssh ubuntu@43.134.238.57 "cd /opt/yqmetals && git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha"`；确认 Liquibase 036 执行成功、`docker ps` 正常、`deployed_sha=<sha>`。
8. **线上 L0**：首页/登录/`/api/admin/login` 401、`/news` 200、H1=1、无横滚、静态资源、容器状态。
9. **线上 L1/L2/L3**：`news-page-online-test.mjs`（O1/O2：后台 NewsConfig、前台列表头图/筛选/Recent/Popular/分页、详情页头图/面包屑/正文/Popular/无表单、截图、最小写入恢复）；`route-sweep-online.mjs` 全路由 × 1920/1440/390；`e2e-l3-online-test.mjs` 真实写入恢复；证据保存。
10. **回写与清理**：`execution.md` 记录提交 SHA、Actions run#、deployed_sha、DB 备份文件、本地/线上 L0–L3 对账表、用例汇总、截图路径、对照差异；`FEATURE-EXECUTION-PLAN.md` 登记 REQ-50；`ADMIN-DESIGN-SPEC.md` 更新 News 页配置/热点字段/菜单；`UI-INTERACTION-SPEC.md` 更新 News 前台改版；更新记忆；停本地 8086/5190；清理测试数据/上传图；提示用户删除临时密码文件。

---

## 已确认与待确认项

### 已确认（2026-12-30 用户回复）
1. 头图搜索区与类目筛选组合生效。
2. Popular Posts 最多显示 3 条热点（按热点排序值升序，同值按发布时间倒序）。
3. 后台入口/菜单位置：新增「News页配置」（`/admin/page-config/news`），其他页面文案移除新闻页签（7→6）。
4. 新闻列表页删除旧顶部类目页签与旧右侧 Search 卡片，仅保留头图搜索区 + 左侧类目下拉 + Submit。
5. 头图默认素材使用我方现有/自制图片，不用竞品图，后台可替换。
6. 旧 `news.*` 文案键保留不删；新配置缺省用新默认值（如线上旧键有自定义值执行前再核对）。
7. 同意新增 `news.is_hot`、`news.hot_sort` 两列（Liquibase 036，上线前备份 + 本地先验证）。

### 最终确认补充（2026-12-30 用户回复）
1. **详情页头图配置**：NewsConfig 增加独立「详情页头图」字段 `news.page.detail.image`，留空/缺省复用列表页头图 `news.page.hero.image`。
2. **详情页 Related News**：移除 Related News 3 列区块，只保留正文 + 右侧 Popular Posts。
3. **详情页 H1/meta**：保留 H1=新闻标题（可见并保持 SEO/无障碍）；标题下方居中展示一行 meta：类目 + 发表日期 + 来源 + 作者（如 `Industry  News Nov 16, 2026  YQ Wiremesh  Sophia`，字体大小样式与现有字体大小/竞品标题一致，居中显示）。
4. **竞品实测基准（2026-12-30 本地采集）**：`docs/competitor-ref/news-sloco-{list,detail}-{1440,390}-{top,full,sections,head}.png`、`news-sloco-measured-{list,detail}-{1440,390}.json`、`news-sloco-summary.json`；竞品 CDN（cdnus.globalso.com）对本机返回 403，截图为页面真实 HTML + 由本地已保存的竞品原 CSS（`docs/competitor-ref/req43-style02.css`）注入后渲染，CSS 加载验证通过（字体/字号/布局 computed 与竞品 CSS 一致），图片使用占位图（仅素材差异，版式/字体/间距/分页为竞品实测值）。
5. **实测关键值**：1440 容器 x=120 w=1200；列表 main padding 60 0 100、左 58%（696）右 37%（444）；栏目标题 37px/行高 55.5 Montserrat_SemiBold #202020 mb20（390 为 28px）；列表卡片 `border:2px solid #e6e6e6`、图文 58%/42%、卡片间距 25px、time 17px #898989 右对齐、h2 21px Montserrat_SemiBold #000 lh1.4、p 17px #898989 lh1.2、Learn more 17px #ff9055 右下 absolute、图片 hover scale(1.1) .35s；Popular 灰底 #f1f1f1 padding 20（390 为 10）、item 间距 21px、h2 18px 蓝底 #0198eb 白字居中 padding 2px 5px、图底 overlay rgba(0,17,37,.67) 内标题 18px #ff9055；分页项 33×33、14px/行高31px、padding 0 8px、1px #ccc、左距 8px、当前页 #ff9055 橙底白字、含 Page x / y；详情头图桌面高 300、390 高 240；`.path_bar` 全宽 #efefef padding 11px 0、18px/38px #ff9055、首项 #202020、`>` 分隔（390 为 12px、路径换行）；正文 `.entry` color #666、p 16px/1.8 padding 8px 0、a #0030FF、table/th/td 竞品规则。
