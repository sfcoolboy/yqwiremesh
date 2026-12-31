# REQ-51 后台配置整合 · 执行记录

> 状态：已上线并验收通过（2026-12-31）
> 方案：`spec/req51-admin-config-optimization/plan.md`
> 提交：`bc26e66`（feat(admin): REQ-51 后台配置整合）
> 部署：`deployed_sha=bc26e662a38b6d5aeedf666fdae2b4d2205b6b0e`

## 1. 用户确认（2026-12-31）

1. 同意颜色控件使用已安装的 Element Plus `el-color-picker` 封装 `AdminColorField`（色块 + 弹窗内色号输入 + 外层 hex 输入 + 预定义色板 + 恢复默认）。
2. 同意 `faq.page.edit`（页面文案管理，ACTION，挂 `faq.view` 下，changeSet 037，授予现持 `faq.manage` 角色 + SUPER_ADMIN/ADMIN）。
3. 国家/地区选项格式：存储多行文本一行一个，留空=默认 43 项，≤200 项/单项 ≤60 字符；**后台界面精简**：标签式一行一项、右上/行尾 × 可移除、可拖动调整顺序、限高滚动框，不用长文本域。
4. 「其他页面文案」暂时保留 4 个页签：全局文案 / 公司信息 / 产品页文案 / 工厂页文案。

## 2. 实现摘要

### 2.1 News 页配置 6 板块开关
- `newsPageConfig.ts`：6 分组（列表页头图与搜索区 / 筛选区 / Recent Posts 列表 / Popular Posts / 详情页头图 / 空状态与 SEO），14 字段 + 6 开关 = 20 可编辑键。
- 开关键：`news.page.hero.visible`、`news.page.filter.visible`、`news.page.recent.visible`、`news.page.popular.visible`、`news.page.detail.hero.visible`、`news.page.detail.popular.visible`；默认 `'true'`、缺省视为开、仅 `'true'/'false'`、只读禁用；Popular 组含「列表页显示」「详情页显示」两项；空状态与 SEO 无开关。
- 前台 `News.vue` / `NewsDetail.vue`：头图关保留 `sr-only` H1；筛选行独立隐藏；仅剩一栏时单栏铺满；详情头图关后面包屑 4 项仍在；详情 Popular 关正文铺满；`recent` 关分页同步隐藏。
- 后端 `PageContentController`：`NEWS_PAGE_KEYS` 增加 6 键，visible 严格校验；`PublicSettingController` 公开接口同步。

### 2.2 首页配置第 1 区块「Header 与询单占位」
- `homeContentBlocks.ts` 新增 `header` 区块置顶（无显示开关、无图片），4 字段：`global.header.brandText` / `global.header.cta` / `global.header.ctaUrl` / `global.inquiry.contact.ph`。
- 品牌文字样式 4 项：`Size`（10–72）、`Color`（hex）、`Weight`（400/500/700）、`Italic`（`normal|italic`）；`styleGroup` 扩展 `withItalic`。
- `PublicHeader.vue` 将样式映射为 CSS 变量（`--brand-size/color/weight/style`）并作用于 `.brand-text` 与 `.logo-mark`；全站生效。
- 隐藏 `global.inquiry.{phone,whatsapp,wechat}.ph`（DB 保留）；`global.inquiry.country.ph` 移入 Contact 页配置。
- 后端 `PageContentController`：`BLOCK_LABELS` + `HOME_BLOCKS.header` + `validateStyleValue` 增加 Italic 校验；`PublicSettingController` 增加 4 样式键。

### 2.3 统一颜色控件（全后台）
- 新增 `frontend/src/components/Admin/AdminColorField.vue`（复用已安装 `element-plus@2.14.7` 的 `ElColorPicker`，零新增依赖）：
  - 色块触发面板；面板底部自带输入框可输入 hex 后点确定；外层常显可编辑 hex 输入（`#fff`/无 `#` 自动规范化为 `#RRGGBB`，非法显示提示且不保存，留空=默认）；预定义色板；恢复默认清空。
- 替换：`HomeContent.vue` 文字样式色 + 普通 `type:'color'` 字段（渐变遮罩等）、`RichTextEditor.vue` 文字颜色/高亮/单元格背景（compact）、`ImageManager.vue` 水印颜色、Header 品牌文字颜色。全后台不再有原生 `<input type="color">`。

### 2.4 Contact 页配置：国家/地区
- `contactPageConfig.ts` 新增分组「询单表单：国家/地区」：`global.inquiry.country.ph`（占位 ≤100 字符）+ `global.inquiry.country.options`（默认 `''`=默认列表）。
- 新增 `frontend/src/components/Admin/CountryListEditor.vue`：标签式一行一项（grip + 可改名输入 + × 移除）、HTML5 拖动排序、新增输入+添加按钮、重复/超长/超量提示、限高 220px 滚动、`n/200` 计数；恢复默认回填内置 43 项。
- `constants/countries.ts`：`COUNTRY_OPTIONS_KEY`、`COUNTRY_PLACEHOLDER_KEY`、`parseCountryOptions`（空→默认 43 项、去重保序、≤200）、`serializeCountryOptions`。
- `ContactUs.vue` 与 `PublicFloating.vue` 下拉改读公开设置列表；提交仍为字符串，可接收任意新增项。
- 后端 `PageContentController`：`CONTACT_KEYS` 增加 2 键；保存时 `normalizeCountryOptions`（trim、去空行、`\n` 连接）+ 校验 ≤200 项、单项 ≤60、重复（大小写不敏感）400、总长 ≤8000、占位 ≤100；`PublicSettingController` 公开接口同步。

### 2.5 FAQ 页配置：页面文案 + 独立权限
- `Admin/Faq.vue` 新增第 3 页签「页面文案」：6 字段（`faq.hero.title`、`faq.hero.desc`、`faq.empty`、`faq.breadcrumb.about`、`faq.seo.title`、`faq.seo.description`），各字段恢复默认 + 吸底「保存页面文案」；无权限只读禁用并显示「只读账号，无页面文案管理权限」。
- 后端 `FaqController` 新增 `GET/PUT /api/admin/faq/page-content`：GET 继承类级 `faq.view`；PUT `faq.page.edit`；6 键白名单、未知键/超长 400；审计「更新FAQ页配置」；changed>0 入队重建。
- Liquibase `037-faq-page-copy-permission`：插入 `faq.page.edit`（页面文案管理/ACTION/parent `faq.view`/sort 36）+ 授予现持 `faq.manage` 角色 + SUPER_ADMIN/ADMIN（Rows affected: 4）。
- `Settings.vue`：移除 FAQ 页文案与 Header 与询单占位页签，6→4 页签。

### 2.6 涉及文件
- 后端：`PageContentController.java`、`PublicSettingController.java`、`FaqController.java`、`db.changelog-master.xml`。
- 前端：新增 `AdminColorField.vue`、`CountryListEditor.vue`；修改 `News.vue`、`NewsDetail.vue`、`PublicHeader.vue`、`ContactUs.vue`、`PublicFloating.vue`、`NewsConfig.vue`、`HomeContent.vue`、`ContactConfig.vue`、`Faq.vue`、`Settings.vue`、`RichTextEditor.vue`、`ImageManager.vue`、`newsPageConfig.ts`、`homeContentBlocks.ts`、`contactPageConfig.ts`、`countries.ts`、`api/index.ts`。
- 测试：新增 `admin-home-header-test.mjs`、`admin-color-field-test.mjs`、`admin-faq-page-test.mjs`、`header-faq-contact-online-test.mjs`；扩展/更新 `admin-news-page-test.mjs`、`news-public-layout-test.mjs`、`contact-page-config-test.mjs`、`admin-about-page-test.mjs`、`admin-p3b-functional-test.mjs`、`req49-extra-test.mjs`、`news-page-online-test.mjs`。

## 3. 本地验证

- `npm run typecheck`：0 错误。
- `mvn -q -DskipTests package`：成功。
- `npm run build`（`VITE_SSR_API_BASE=http://127.0.0.1:8086/api`）：成功，预渲染 26 路由。
- 本地 Liquibase：总 changeSets 37，037 执行成功。
- 专项测试：
  - `admin-news-page-test.mjs`：97/97（含 6 分组/20 键/6 开关逐项关闭/恢复、只读禁用、负向 visible、审计、drift=0）。
  - `news-public-layout-test.mjs`：153/153（含 1440/390 下 6 开关显隐、单栏铺满、头图关 H1=1、面包屑仍在、无横滚）。
  - `admin-home-header-test.mjs`：39/39（第 1 区块/4 字段/4 样式/颜色控件弹窗输入确定性/恢复默认/全站 computed/审计/负向/drift=0）。
  - `admin-color-field-test.mjs`：11/11（HomeContent 渐变遮罩、RTE 文字/高亮、ImageManager 水印）。
  - `contact-page-config-test.mjs`：37/37（6 分组、默认 43 项、紧凑高度 218px、新增/重复/拖动排序/移除/改名、前后台下拉一致、负向、恢复）。
  - `admin-faq-page-test.mjs`：31/31（037 权限、临时仅 faq.view 账号只读+PUT 403、3 页签、6 字段保存→公开接口→`/about/faq` 标题/介绍/面包屑/SEO→恢复、审计、问答/类别回归、Settings 4 页签、负向）。
- 回归：menu 36/36、about 101/101、p2 30/30、p3b 21/21、sticky 159/159、req49 30/30、req41 route 81/81、req47 route 84/84、e2e 14/14。

## 4. 上线与线上验收

- 推送：`2320684..bc26e66 main -> main`（SSH）；Actions run#379 completed/success。
- 生产备份：`/opt/yqmetals/backup/req51-before-20261231.sql`（967K，容器 `yq_db` mysqldump）。
- 部署：`git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app`；`deployed_sha=bc26e662a38b6d5aeedf666fdae2b4d2205b6b0e`；Liquibase 037 成功（总 37）；`yq_app` 正常；后续内容自动重建将容器切至 `josephin2026/backend:content-latest`（同 sha）。
- 线上验收：
  - `header-faq-contact-online-test.mjs`：34/34（权限与 4 页签、Header 4 字段+4 样式+Element Plus 色号控件、Header 写入→公开接口→前台 computed→恢复、Contact 占位/国家下拉→悬浮询单→恢复、FAQ 3 页签/6 字段/标题与面包屑→恢复、负向 400、管理设置+公开接口 drift=0、恢复后样本截图）。
  - `news-page-online-test.mjs`：115/115（6 分组/6 开关默认全开、4 页签、原有版式+热点全部保留、drift=0；修复预览图加载等待防抖）。
  - `route-sweep-online.mjs`：72/72。
  - `e2e-l3-online-test.mjs`：24/24。
  - `req7-seo-test.mjs`：10 通过 0 失败。
- 排障记录：
  - 线上首次运行 `header-faq-contact-online-test` 时，前台 computed/占位/FAQ 文案 900ms 固定等待不足（公开页面 onMounted 重拉设置经公网往返），改为 `waitForFunction` 等待 marker 后 34/34；本地 API 瞬时未暴露。
  - 线上保存触发自动重建（GitHub Actions 重建容器），首次并行跑 route sweep / e2e 时遇容器切换导致 `/contact` 521 与个别路由抖动；待容器稳定后重跑分别 72/72、24/24；线上回归须避开重建窗口。
  - 线上 `news-page-online-test` 一次图片预览 `naturalWidth=0` 为加载竞态（图片实际 200），加 `waitForFunction(img.complete && naturalWidth>0)` 后稳定 115/115。

## 5. 截图与文档

- 后台截图（干净数据重拍）：`docs/admin-ref/home-header-{1440,390}.png`、`docs/admin-ref/faq-page-config-{1440,390}.png`、`docs/admin-ref/contact-page-config-{1440,390}.png`、`docs/admin-ref/news-config-{1440,390}.png`。
- 线上样本截图（恢复原值后拍摄）：`docs/ours-ref/req51-online-header-contact-1440.png`、`req51-online-contact-{1440,390}.png`、`req51-online-faq-1440.png`。
- 文档回写：`spec/req51-admin-config-optimization/plan.md`（状态→已确认并执行，补记第 3 点界面决策）、`ADMIN-DESIGN-SPEC.md §17.14` + 变更记录、`UI-INTERACTION-SPEC.md` 变更记录、`FEATURE-EXECUTION-PLAN.md` REQ-51 章节、本执行记录。

## 6. 后续修订：国家/地区标签改版（2026-12-31 第二轮，已上线）

- 用户反馈：国家/地区原本一行一个标签太占地方，且部分标签显示不全；确认要求：标签高度保持 30px、一行多个标签自动换行、全量展开直观展示（不设滚动限高）、标签文字始终单行完整显示、双击文字进入重命名并加“绿色圆 + 白色对勾”保存图标（易点击）、× 放标签外右上角。
- 改动（纯后台前端）：重写 `frontend/src/components/Admin/CountryListEditor.vue`：
  - `.country-tags` 改为 `flex-wrap: wrap` 多标签流式布局，按内容全量展开（无 `max-height`、无内部纵向滚动，`overflow-x:auto` 仅作超宽单行名称兜底）；标签高 30px、gap 14/16px、容器 padding 上 12 右 16 防外置 × 裁切；文字 `white-space: nowrap` 完整显示不截断。
  - 重命名：默认纯文本 span；双击文字进入编辑态，输入框按 canvas 测宽自适应；保存按钮 `.tag-save` 为 24px 绿色圆（`#22c55e`，hover `#16a34a`）+ 白色对勾 SVG，点击热区 30px（`::before inset -3px`）；回车/点外部也保存、Esc 取消；空/重复/超长提示且保存禁用；失焦非法则取消并提示。
  - × 外置：`.tag-remove` 18px 白色小圆徽标定位 `top:-8px; right:-8px`（标签右上角外侧），点击热区 28px（`::before inset -5px`），常显浅灰、悬停红；只读隐藏。
  - 拖动：⋮⋮ 把手，原生 HTML5 拖拽；按指针相对目标标签左右半区计算插入位置（`before/after`）并显示插入线，支持跨行拖动；只读/编辑态禁用。
  - 保留新增输入+添加、重复/超长/超数量校验、计数 n/200、只读禁用、恢复默认 43 项；`contactPageConfig.ts` 分组说明与字段提示同步文案。
- 测试：`contact-page-config-test.mjs` 扩展至 **51/51**（1440 多标签同行 4 行/首行 12 个、高 30px、全量展开 `maxHeight:none` 无内滚高 184px、文字单行无截断、× 外置 topOut/rightOut 7px、跨行三向拖动、双击编辑+绿色圆白勾 `rgb(34,197,94)`/白 stroke、输入框自适应宽、重复禁用/Esc 取消、390 16 行且页面无横滚、只读无 ×/不可拖动/不可编辑、保存→公开接口→前台下拉→drift=0）；`npm run typecheck` 0、`npm run build`+prerender 26、`npm run test:e2e` 14/14。
- 上线：提交 `2e23025`；Actions run#384 success；服务器 `git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app`；`deployed_sha=2e2302568d20559654a3ac783639c8c97f95e7bc`；无迁移/无 DB 变更/无需备份。
- 线上冒烟：新增只读脚本 `scripts/online-test/country-tags-online-test.mjs` **12/12**（43 标签、1440 4 行/首行 12、30px、全量展开无内滚高 184、无截断、× 外置每标签都有、双击编辑绿色圆白勾 24×24、Esc 取消、390 16 行无横滚、只读 drift=0、无 JS 错误）；线上截图 `docs/ours-ref/req51-online-country-tags-{1440,390,edit-1440}.png`，后台截图刷新 `docs/admin-ref/contact-page-config-{1440,390}.png`。
- 文档回写：`ADMIN-DESIGN-SPEC.md §17.14` + 变更记录、本执行记录、本地 `FEATURE-EXECUTION-PLAN.md`（.gitignore）追记。

## 7. 遗留/备注

- 生产 News 6 开关保持缺省（前台按开处理）；「其他页面文案」保留 4 页签。
- 线上 `faq.page.edit` 已授予 ADMIN/SUPER_ADMIN 及原持 `faq.manage` 角色；仅 `faq.view` 角色可读不可写（本地临时角色验证）。
- 旧键 `global.inquiry.{phone,whatsapp,wechat}.ph` 保留在 DB 但不再展示/暴露为可配置项。
- 本地 8086/5190 测试服务与临时日志已停止/清理。
