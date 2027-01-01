# REQ-53 系统设置/菜单配置/类目弹窗统一/列表页文案页签/侧栏缩进 — 执行记录

> 状态：已上线并完成线上验收（2027-01-01）。方案见 `plan.md`。

## 1. 交付摘要

- **移除「其他页面文案」并拆分迁移**：原 3 页签迁移至：全局文案/公司信息→**系统设置›全局文案/公司信息**；`seo.home.*`→**首页配置**顶部「首页 SEO」面板；产品页 23 个可见字段→**产品管理顶部二级页签「产品列表 / 列表页文案」**（`/admin/products?tab=copy`）。旧 `/admin/settings` 按 `tab` 重定向：`home→/admin/system?tab=company`、`products→/admin/products?tab=copy`、其他→`/admin/system?tab=global`；`/admin/products/page-config`→`/admin/products?tab=copy`。
- **新增「系统设置」**（`/admin/system`，菜单 19 项，系统组首项）：5 页签 Logo配置/菜单配置/公司信息/全局文案/系统维护；新增权限 `system.view`/`system.edit`（Liquibase `039-system-settings-permissions`，总 39，授予 SUPER_ADMIN/ADMIN）；入口 OR `settings.view`；页签各自鉴权（Logo/菜单/系统维护需 `system.view` 写 `system.edit`；公司信息/全局文案需 `settings.view` 写 `settings.edit`）。
- **后台品牌 Logo**：5 字段 `admin.brand.logo` / `admin.brand.name`（≤20，默认源钧泉）/ `admin.brand.sub`（≤30，默认管理后台 v1.0）/ `admin.login.logo`（留空复用左上角）/ `admin.brand.favicon`（默认 `/favicon.svg`）；公开 `GET /api/admin-branding`；侧栏/登录页/标签页即时生效；只作用于后台与登录页，不影响前台官网 Logo。
- **菜单配置**：`admin.menu.config` JSON 存 5 默认分组 + 19 菜单项；可改分组名称/排序、新增分组（≤12）、删除空分组（系统组不可删）、改菜单名称/归属分组/排序；仅影响展示，不改权限/路由守卫；保存即时更新侧栏与面包屑；支持恢复默认；默认合并补全新增菜单。
- **类目管理统一弹窗**：新增 `CategoryEditModal.vue`，4 页签（产品/新闻/工厂页/FAQ 类目）新增/编辑共用骨架与底部「取消/保存」；统一「类别名称」及 maxlength（产品/新闻 160、工厂页 80、FAQ 120）、状态下拉（新建默认草稿）、已发布→草稿统一「下线确认」二次确认；编辑态类型只读；FAQ/工厂页类型说明块；产品类目保留归属导航/GEO/参数排序/分类图片；保留删除确认与 FAQ 关联问答删除拦截。
- **产品列表侧栏缩进修复**：`ProductCatalogSidebar.vue` 树缩进 20px、组标题 padding-left 34、一级分类 `margin-left:42px; padding:4px 8px`、二级 `.is-child` 与子列表引导线；1440/390 实测一级分类比组标题右移 18px（≥15px），无横向溢出。
- **首页 SEO**：`HomeContent.vue` 顶部 `<details>` 面板维护 `seo.home.title/description`，独立保存/恢复默认。

## 2. 后端与迁移

- `SecurityConfig`：`permitAll("/api/admin-branding")`。
- `SettingController`：`GET/PUT /api/admin/settings` 过滤/跳过 `admin.*`（品牌/菜单由系统设置接口单独管理，不触发前台重建）。
- 新增 `SystemSettingController`：
  - `GET /api/admin-branding`（公开）
  - `GET /api/admin/menu-config`（登录即可，合并默认项）
  - `GET /api/admin/system-settings`（`system.view`，返回 brand/menu/defaults/knownMenus/systemInfo）
  - `PUT /api/admin/system-settings/brand`（`system.edit`；字段白名单、名称/副标题长度、站内图片 URL 校验；空名称/副标题回默认；审计「更新系统Logo配置」（无变化后缀））
  - `PUT /api/admin/system-settings/menu`（`system.edit`；groups/items 结构、分组 id `[a-z0-9_-]{1,32}`、label≤20、order 0-9999、≤12 组、系统组必留、未知路径 400、名称非空；审计「更新菜单配置」；不触发重建）
- Liquibase `039-system-settings-permissions`：新增 `system.view`（MENU，`/admin/system`，sort 60）与 `system.edit`（ACTION，parent `system.view`，sort 61），授予 SUPER_ADMIN/ADMIN（本地/线上迁移成功，总 changeSets 39，rows affected 7）。

## 3. 前端改动

- 新增 `composables/pageCopyConfig.ts`（GLOBAL_COPY_CARDS/COMPANY_COPY_CARDS/HOME_SEO_FIELDS/PRODUCT_COPY_CONFIG/COPY_UNUSED_KEYS）、`composables/adminUiConfig.ts`（默认品牌/菜单配置、normalize/resolve、load、applyFavicon）、`components/Admin/PageCopyPanel.vue`、`views/Admin/SystemSettings.vue`、`views/Admin/ProductPageConfig.vue`、`components/Admin/CategoryEditModal.vue`。
- 删除 `views/Admin/Settings.vue`。
- `utils/auth.ts`：ADMIN_MENUS 移除 `/admin/settings`、系统组加 `/admin/system` 系统设置（permissions `system.view|settings.view`），菜单总数仍 19；Roles 权限展示名更新。
- `router/index.ts`：`/admin/system` 路由与特判守卫（`system.view` 或 `settings.view`）；`/admin/settings` 重定向；`/admin/products/page-config` 重定向；移除 `/admin/settings` 前缀权限项。
- `layouts/AdminLayout.vue`：侧栏品牌/分组/菜单/面包屑改由 `adminUiConfig` 解析；`列表页文案` 页签面包屑「运营 › 产品管理 › 列表页文案」。
- `views/Admin/Login.vue`：登录页图标 `loginLogo` 或复用 `railLogo`，默认 YQ。
- `views/Admin/Products.vue`：二级页签「产品列表 / 列表页文案」（仅 `settings.view` 可见；`?tab=copy`；无权限回退列表）；`AdminActionBar` 新增产品仅在列表页签；`ProductPageConfig` 用 PageCopyPanel 保存。
- `views/Admin/HomeContent.vue`：首页 SEO 面板。
- `views/Admin/Categories.vue`：4 页签统一使用 `CategoryEditModal`；FAQ 类目复用 FAQ 接口；仅 `faq.view` 仍只见 FAQ 页签且无写按钮。
- `views/Admin/AboutConfig.vue` / `ContactConfig.vue`：公司信息入口 → `/admin/system?tab=company`；`HomeContent` 工厂图片提示改「图片管理 → 页面单图」。
- `styles/admin/{layout,pages}.css`：`.a-brand-mark.has-logo img`、`.a-login-mark.has-logo img`。
- 修复：`resetMenuDefaults` 不重置 dirty 快照（恢复默认后可保存）；系统设置品牌/菜单保存按钮统一放入页面级吸底操作条。

## 4. 本地验证

- `npm run typecheck`：0 错误；`mvn -q -DskipTests package`：成功；`npm run build`（`VITE_SSR_API_BASE=http://127.0.0.1:8086/api`）：成功，预渲染 26 路由。
- 新增测试：
  - `admin-system-settings-test.mjs` **56/56**：权限/菜单/品牌/公司/全局文案/维护/重定向/仅 system.view 与仅 settings.view 角色/只读/非法参数 400/菜单改名面包屑/品牌上传即时生效/登录页复用 Logo/首页 SEO/drift=0。
  - `product-page-config-test.mjs` **25/25**：二级页签/23 可见字段/隐藏 UNUSED/保存写入与公开接口/前台 `/products` 标题/刷新持久/只读/仅 product.view 回退/drift=0。
  - `category-modal-unify-test.mjs` **26/26**：4 类型新建/统一底部按钮/默认草稿/FAQ 与工厂页说明与 maxlength/FAQ 与产品类目下线二次确认/FAQ 页新增复用统一弹窗。
  - `product-catalog-indent-test.mjs` **11/11**：1440/390 一级分类比组标题右移 18px、字号 14/13、无横滚。
- 更新回归：
  - `admin-menu-page-config-test` 38/38、`admin-company-page-test` 71/71、`admin-about-page-test` 101/101、`admin-news-page-test` 97/97、`admin-faq-page-test` 32/32、`admin-p3b-functional-test` 21/21、`admin-sticky-actions-test` 153/153、`contact-page-config-test` 51/51。
  - `req41-route-sweep` 81/81；`npm run test:e2e` 14/14。
  - 说明：本地测试库 Contact 配置曾因一次错误 API_BASE 的失败运行被 UI 写入污染（基线国家/保护条目变化），已从生产只读同步恢复原值后重跑 Contact 51/51；生产未写入该数据。
- 本地截图（CSS/字体就绪后）：
  - `docs/admin-ref/system-{logo,menu,company,global,maintenance}-{1440,390}.png`、`system-menu-applied-1440.png`
  - `docs/admin-ref/product-page-config-{1440,390}.png`、`category-modal-unified-1440.png`
  - `docs/ours-ref/products-catalog-indent-{1440,390}.png`

## 5. 上线与线上验收

- 提交 `72e93c7a2784bf0a895edf5af81de08ce14f7d6f`；推送 `40c7b98..72e93c7 main`；Actions build.yml run#392 success。
- 生产备份 `/opt/yqmetals/backup/req53-before-20270101.sql`（1,047,472 bytes，容器 `yq_db` mysqldump）。
- 部署：`git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app`；`deployed_sha=72e93c7a2784bf0a895edf5af81de08ce14f7d6f`；Liquibase `039-system-settings-permissions` 成功（总 39，rows 7）；`yq_app` Up。
- 线上测试：
  - `system-settings-online-test.mjs` **30/30**：权限/品牌接口/未登录 401/5 分组 19 项/非法参数 400 未改动/5 页签/390 无横滚/列表页文案 23 字段/旧链接重定向/菜单改名即时生效+持久/公司信息 marker 落库/审计/前台侧栏缩进/drift=0（settings/menu/brand）。
  - `news-page-online-test.mjs` 115/115；`header-faq-contact-online-test.mjs` 34/34；`route-sweep-online.mjs` 72/72；`e2e-l3-online-test.mjs` 24/24；`req7-seo-test.mjs` 10/10。
  - e2e-l3 线上测试修复：等待谓词改为 `document.body && document.body.innerText.includes(text)`（路由切换瞬间 body 为 null 会导致测试自身谓词抛错，非应用缺陷）。
  - 线上截图：`docs/ours-ref/system-online-req53-{logo,menu,company,global,maintenance,product-copy}-1440.png`、`system-online-req53-global-390.png`、`products-catalog-indent-online-1440.png`。
- 测试坑记录：
  - 线上 `apiJson` GET 未带 `?ts=` 可能命中边缘缓存，关键回读均带时间戳；菜单卡片 `filter({hasText:'运营'})` 会匹配所有含 `<option>运营</option>` 的卡片，改用固定分组序 `.nth(1)`/精确选择；
  - 线上 PageCopyPanel 加载较慢，写入前等待输入框回显基线值且保存按钮启用；
  - 线上侧栏缩进测量需选择可见元素（`offsetParent !== null`），避免取到折叠分组隐藏链接 x=0；
  - 首页新增 `details.home-seo-panel.style-panel` 后，旧测试 `.style-panel summary` 需排除 `.home-seo-panel`。

## 6. 已知限制与后续 Backlog

- 产品列表「列表页文案」实际可见字段为 23（原隐藏 UNUSED 规则保留：`products.hero.kicker`/`products.categories.title`/`products.view`/`productCategory.kicker/specs.title/explore.title/factory.link/about.link`/`productDetail.back`），方案中「24」为估算口径，实现与原 Settings 隐藏规则一致。
- 系统设置后续安全/上传/备份等扩展条目按 plan.md Backlog BL-01..BL-08 另行立项（本次不实现数据库恢复/清库等危险操作）。
- 本地 8086/5190 已停；临时脚本 `_req53_shots.mjs` 已删。
