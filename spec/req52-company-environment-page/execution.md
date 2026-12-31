# REQ-52 Company Environment 页改造 · 执行记录

> 状态：已上线并验收通过（2026-12-31）
> 方案：`spec/req52-company-environment-page/plan.md`
> 代码提交：`7004cbb`（feat(company): REQ-52 Company Environment 页改版）
> 部署：`deployed_sha=7004cbb7111caa56176c00b47b141fe61b50fe25`

## 1. 用户确认结论（三轮）

- 首图复用 `factory_image` `type=page-hero, page=factory`；页面图复用 `factory_image` 加 `category_id`（`type=factory-env`）；不新建图库表。
- 菜单名 **「Company页配置」**（`/admin/page-config/company`，页面组 19 项）；其他页面文案移除工厂页文案（4→3）；类目管理新增「工厂页类目」，并将 FAQ 页「FAQ 类别」迁入类目管理（只迁 UI 不迁表，FAQ页配置 3→2，类目管理 4 页签）。
- **不做底部询盘区**（无询盘键/组件/测试）；页面结构：首图 → 面包屑 → H1 → 分类图片区 → 页脚。
- 图片排版：PC≥641 **双列** gap 20px（奇数最后一张占左列半宽不拉伸），≤640 移动端单列 gap 20px；图片保持原比例 `width:100%;height:auto` 不裁切；无可见说明，caption 仅 alt；点击灯箱。
- 图片管理「工厂图片」页签移除（4→3），合并到「首页配置 → 工厂展示」页签：内嵌工厂图片上传/图片库、编辑说明排序、删除引用、分页/计数 + 勾选首页展示（最多 4 张，保存本区块写 showOnHome）；移除旧 showOnFactory 勾选/tag。
- 迁移 038 创建默认工厂页类目 Manufacturing Facility，复制现有 showOnFactory 旧图为默认类目页面图（旧行保留）。

## 2. 实现摘要

### 后端 / 迁移
- `db.changelog-master.xml` changeSet `038-company-page-env`：`factory_image` 加 `category_id BIGINT NULL` + `idx_factory_image_category`；幂等插入默认类目 Manufacturing Facility（type=FACTORY, slug=manufacturing-facility, sort=1, PUBLISHED）；幂等复制 `type=factory AND show_on_factory=1` 旧图为 `factory-env`（enabled=1, show_on_factory=0, show_on_home=0）。
- `FactoryImage` 新增 `categoryId`。
- 新增 `CompanyPageController`：
  - `GET /api/company-page`（permitAll）：返回 heroImage（无记录/空回退 `/images/about/about-banner.jpg`）+ 仅 PUBLISHED 工厂页类目及各自 enabled factory-env 图片（按 sort/id 升序；空类目不返回）。
  - `GET/PUT /api/admin/page-content/company`：5 键白名单 `company.page.title`、`company.page.breadcrumb.about`、`company.page.empty`、`seo.factory.title`、`seo.factory.description`；未知键/超长 400；审计「更新Company页配置」；入队 SETTING。
  - `GET /api/admin/company-page`：config + hero + 全部 FACTORY 类目（含草稿）及图片。
  - `PUT /api/admin/company-page/hero`：合法 `/uploads/` 或 `/images/` 路径（空=恢复默认）；upsert page-hero/page=factory；审计「更新Company页首图」；入队 IMAGE。
  - `POST/PUT/DELETE /api/admin/company-page/images[/{id}]`：校验 FACTORY 类目、合法 URL、caption≤200、sort 非负；强制 `type=factory-env`；删除仅删引用行；审计「更新Company页配置：新增/更新/删除页面图」；入队 IMAGE。
- `CategoryServiceImpl/CategoryController`：类型白名单 PRODUCT/NEWS/FACTORY；FACTORY 名称必填≤80/sort≥0；工厂页类目禁止改类型；删除带 `factory-env` 图片的类目返回 409「该工厂页类目下仍有 N 张图片…」。
- `ImageReferenceServiceImpl`：`factory-env` 归 `factory` 类、label「Company页图片：caption」；`factory` label「首页工厂图片：caption」。
- `PublicSettingController` 公开 3 个新 `company.page.*` 键；`SecurityConfig` permit `/api/company-page`。

### 前端
- 重写 `Public/Factory.vue`：容器复用 `--yq-container` 但页面内无 24px 水平 padding（1464/1200/1004/382）；首图 `height: clamp(240px, 20.833vw, 400px)` + cover、无叠字；面包屑（#efefef、18/38、≤1280 16px、首项 #202020/其余 #ff9055、`>` 分隔、容器左对齐）；H1 32/700/48 #212121 居中 margin 30px 0；分类标题用 h2 20/700/30 #666 左对齐（保页面 H1 唯一）；PC 双列 gap 20 / ≤640 单列 gap 20、原比例、奇数最后半宽左对齐、灯箱（点击/Esc/前后/遮罩）；空状态 `company.page.empty`；无询盘区；`useSsrData` + onMounted 实时重拉设置与数据；`useHead` 用 `seo.factory.*`。
- 新增 `Admin/CompanyConfig.vue`（`/admin/page-config/company`，标题 Company页配置）：首图卡片（上传/图片库/恢复默认/保存首图）、页面文案与 SEO 5 字段（恢复默认/吸底保存）、按类目分组页面图管理（新增/编辑弹窗：类目/排序/上传/图片库/说明；编辑/删除引用；草稿标签；跳转类目管理）；只读禁用；未保存离开 ConfirmDialog；吸底操作条。
- 新增 `components/Admin/FactoryImageManager.vue` 并嵌入 `HomeContent.vue` 工厂展示区块：type=factory 图片列表（分页 8/页、计数、缩略图、说明、排序、首页展示 checkbox、编辑、删除引用）、添加工厂图片弹窗（上传/图片库、说明、排序）；勾选最多 4 张、保存本区块写 showOnHome；CRUD 即时保存并保留勾选；按钮按 image.* 权限显示；保留 `.factory-count`；HomeContent factory 区块单栏铺满、不显示旧图片占位。
- `ImageManager.vue`：移除工厂图片 tab（4→3：导航 Logo/页面单图/所有图片）及 factory 弹窗/showOnFactory 逻辑；所有图片筛选 label「首页工厂图片」；页面单图关联页面增 `factory`（Company 页顶部大图，1920×400 提示，与 Company页配置共用）。
- `Categories.vue`：4 页签（产品类目/新闻类目/工厂页类目/FAQ 类目）；工厂页类目隐藏无关字段/锁定类型/校验；FAQ 类目复用 api.faq 接口（名称/Slug/排序/状态、下线二次确认、删除被关联问答拦截、审计、空状态）；支持 `?type=FACTORY|FAQ`；入口/页签按 category.view / faq.view 权限显示。
- `Faq.vue`：移除 FAQ 类别页签与模态（3→2：问答管理/页面文案）；保留类别读取用于筛选与新增问答；空状态提示去「类目管理 → FAQ 类目」。
- `Settings.vue`：移除工厂页文案页签（4→3：全局文案/公司信息/产品页文案）。
- `router/index.ts`、`utils/auth.ts`、`layouts/AdminLayout.vue`、`Admin/Roles.vue`：新增 `/admin/page-config/company` + 菜单「Company页配置」（页面组/19 项）；类目管理菜单/路由支持 category.view 或 faq.view 任一；settings.view 展示名更新；`api/index.ts` 新增 companyPage 接口。

## 3. 本地测试结果

- `npm run typecheck`：0 错误；`mvn -q -DskipTests package`：成功；`npm run build`（`VITE_SSR_API_BASE=http://127.0.0.1:8086/api`）：成功，预渲染 26 路由。
- 本地 3307 Liquibase：`038-company-page-env` 成功（总 changeSets 38）；默认类目 Manufacturing Facility + 3 张本地复制图（测试环境旧图数）。
- 新脚本：
  - `admin-company-page-test.mjs` **71/71**（菜单19项/Company位置、类目4页签、工厂页类目CRUD/草稿隐藏/409、FAQ类目CRUD/下线确认/删除拦截/FAQ页2页签/仅faq.view账号入口与403、只读账号与403、Company配置5字段+负向、首图上传/保存/恢复默认、页面图3+2分组排序/上传+图片库/编辑/删除/引用统计/负向、首页工厂展示合并（上传+图片库/4张上限第5禁用/保存/前台展示/删除/快照恢复）、图片管理3页签/factory选项/无showOnFactory、审计、drift=0）。
  - `factory-public-layout-test.mjs` **78/78**（1920/1440/1024/390：容器宽/首图高/面包屑条高与对齐/颜色字号/H1 32/700/48/分类标题样式/双列(列宽 gap 20 奇数半宽)/390单列 gap20/原比例/alt/无破图无横滚/灯箱/Esc/空状态/草稿隐藏/drift=0）。
- 回归：menu 37/37、about 101/101、news 97/97、faq 32/32、p3b 21/21、req49 30/30、image-pagination 10/10、image-cleanup-batch 19/19、req41 route 81/81、req47 route 84/84、e2e 14/14。

## 4. 上线与线上验收

- 推送 `b6c3fe1..7004cbb main`；Actions run#387 success；生产备份 `/opt/yqmetals/backup/req52-before-20261231.sql`（1000K）；部署 `git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app`；`deployed_sha=7004cbb7111caa56176c00b47b141fe61b50fe25`；Liquibase 038 成功（总 38）；`yq_app` healthy（后续自动重建切 content-latest 同 sha）。
- 线上公开接口：hero 回退 `/images/about/about-banner.jpg`；默认类目 Manufacturing Facility 5 张图（复制自 5 张旧工厂图，全部加载成功）。
- 线上验收：
  - `company-page-online-test.mjs` **49/49**：菜单19项/Company位置、其他页面文案3页签、图片管理3页签、类目管理4页签/FAQ类目、FAQ页2页签、Company页配置；1920/1440/390 布局（容器1464/1200/382、首图400/300/240 cover、面包屑颜色字号对齐、H1、分类标题、PC双列/390单列 gap20、原比例、无破图无横滚、无询盘、灯箱）；文案 marker+临时类目2图写入→公开/前台实时→清理/恢复 drift=0；恢复后样本截图。
  - `news-page-online-test.mjs` **115/115**；`header-faq-contact-online-test.mjs` **34/34**（更新页签后；首次因自动重建容器切换超时，稳定后重跑通过）；`route-sweep-online.mjs` **72/72**；`e2e-l3-online-test.mjs` **24/24**；`req7-seo-test.mjs` **10/10**（首次容器重建窗口 521，稳定后重跑通过）。
- 截图：`docs/competitor-ref/company-environment-{1920,1440,390}.png`；`docs/ours-ref/factory-req52-{1920-top,1440-top,1440-full,390-top,390-full}.png`；`docs/ours-ref/factory-online-req52-{1920,1440,390}.png`；`docs/admin-ref/company-config-{1440,390}.png`、`company-categories-{1440,390}.png`、`categories-faq-{1440,390}.png`、`home-factory-images-{1440,390}.png`、刷新 `faq-page-config-{1440,390}.png`。
- 排障记录：面包屑 `<ol class="env-layout env-path-list">` 的 `.env-path-list{margin:0}` 曾覆盖 `.env-layout{margin:0 auto}` 导致左对齐，改为 `margin:0 auto` 并补测试（PLAY 78/78）；FactoryImageManager 弹窗 z-index 1000 覆盖 ImagePicker(200) 导致图片库选择被拦截，改为 200；AdminLayout `GROUP_OF` 缺 `/admin/page-config/company` 曾落入「系统」分组，补为「页面」；本地 3307 旧种子图 URL 缺失导致本地截图破图，仅本地测试数据改为静态素材后重拍（不影响代码/生产；生产 5 张旧图 URL 均可用）；自动重建容器切换窗口曾致线上回归偶发 521/超时，停稳后重跑全部通过。

## 5. 遗留/备注

- 旧 `factory.*` settings 键与旧 `factory_image type=factory` 行保留（首页工厂展示仍用 type=factory）；旧 `/api/factory-images/for-factory` 接口保留兼容但新页不读；旧 `showOnFactory` 字段不再有 UI。
- FAQ 类目仍存 `faq_category` 表/既有接口/权限；只迁 UI 入口至类目管理；仅 faq.view 账号菜单/路由可进类目管理但只显示 FAQ 类目页签且无写按钮。
- `FEATURE-EXECUTION-PLAN.md` 属 .gitignore（本地已回写，不入库）。
- 本地 8086/5190 已停、临时日志/临时脚本已清理；上线备份 `req52-before-20261231.sql` 位于服务器。
