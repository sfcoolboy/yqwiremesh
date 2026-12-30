# REQ-50 执行记录

- 日期：2026-12-30
- 方案：`spec/req50-news-page-optimization/plan.md`
- 实现提交：`28bc28f`（feat(news): redesign news page with config and hot posts）
- Actions：run#371 success
- 线上 `deployed_sha`：`28bc28f9d14a937d0c00f383cc9e6ecdc2cbfda9`
- 生产数据库备份：`/opt/yqmetals/backup/req50-before-20261230.sql`（960,988 字节，30 张表，迁移前 `2026-12-30 11:11:52 UTC`）
- Liquibase：changeSet `036-news-hot-fields` 已在本地 3307 与线上执行成功（总 changeSets 36，Rows affected: 1）；`news.is_hot TINYINT(1) DEFAULT 0`、`news.hot_sort INT DEFAULT 0`

## 已完成改动

1. **前台 `/news` 列表页**
   - 重写 `Public/News.vue`：头图区（背景图 + overlay + kicker/H1/描述 + 搜索输入/按钮）、筛选行（左类目下拉 = News + 全部已发布新闻类目；右 Submit）、两栏内容（左 Recent Posts 58% + 分页；右 Popular Posts 37%）、无旧类目页签、无旧右侧 Search 卡片、无询单表单。
   - 搜索关键词与类目筛选组合生效，仅点击 Submit 应用，URL 同步 `category/q/page`，重置第 1 页；每页 12 条按 `publishDate` 倒序。
   - Popular Posts 仅 `isHot=true`，按 `hotSort` 升序、同值按 `publishDate` 倒序，最多 3 条，无热点显示空提示。
   - `PublicPagination.vue` 新增 `variant="news"`：33×33 项、`#ff9055` 橙底白字当前页、`Page x / y`，`pages>1` 才显示。
   - 卡片图片加载失败时占位图兜底（`failedImages`）；Learn more 箭头 `▸`。
2. **前台 `/news/:slug` 详情页**
   - 重写 `NewsDetail.vue`：顶部仅头图图片（高 300 / 390 高 240，`news.page.detail.image` 缺省回退列表头图）、灰底 `#efefef` 面包屑（padding 11px 0、18px/38px、`#ff9055` 链接、首项 `#202020`、`>` 分隔、390 12px 换行，层级 Home > News > 类目 > 标题）、H1 标题 + 居中 meta 一行（类目/日期/来源/作者）、`.entry` 正文（16px/1.8 #666、蓝链 #0030FF、表格 th #eee/td 边框 #ccc）、右侧 Popular Posts；无表单、无 Search 卡、无 Related News。
3. **后台「News页配置」**
   - 新增 `Admin/NewsConfig.vue`（`/admin/page-config/news`，`settings.view` 入口，`settings.edit` 保存/上传）：4 分组（列表页头图与搜索区、详情页头图、列表栏目与筛选文案、空状态与 SEO）、14 字段、吸底操作条、上传预览、只读账号禁用。
   - 后端 `GET/PUT /api/admin/page-content/news`：仅接受 `news.page.*` + `seo.news.*` 14 键白名单，未知键 400，长度/类型校验；审计 `更新News页配置`，有变更入队重建；公开接口白名单新增 `news.page.*`；旧 `news.*` 键保留。
   - 「其他页面文案」页签 7→6（移除 News 页签）；`APPPAGE` 侧栏在「页面」组 Contact页配置后新增 News页配置（`AdminLayout.vue`、`utils/auth.ts`、`router/index.ts`）。
4. **新闻热点管理**
   - `News.java` 加 `isHot/hotSort`；`NewsController` 列表/详情返回并支持 PUT 更新，非负整数校验（负数 400）。
   - `Admin/News.vue` 新增 热点/热点排序 列（行内设为/取消热点、排序输入失焦保存、非法值拦截）；`Admin/NewsEdit.vue` 新增热点复选框与热点排序输入 + 校验；`news.edit` 可改，`news.view` 只读。
   - `NewsConfig.vue` 详情页头图预览留空时回退列表页头图。
5. **测试与文档**
   - 新增 `scripts/local-test/admin-news-page-test.mjs`、`news-public-layout-test.mjs`、`scripts/online-test/news-page-online-test.mjs`、竞品采集/探针脚本。
   - 同步回归断言：`admin-menu-page-config-test.mjs`（菜单 18 项、页面组 5 项）、`admin-about-page-test.mjs`、`admin-p3b-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`frontend/tests/public-layout.spec.ts`（News 新版式）。
   - 修复既有线上脚本 `e2e-l3-online-test.mjs` 过期断言（读密码文件、About 字段改 `about.page.brand.desc`、SALES 权限按现行角色、API 5xx/HTML 重试）。

## 本地验收（串行，8086 + 5190 + 3307）

- `npm run typecheck`：0 错；`mvn -q -DskipTests package`：成功；`npm run build`（vue-tsc + vite build + prerender）：26 路由预渲染成功。
- 本地 Liquibase 036：`news.is_hot/hot_sort` 已存在且默认 0（3307）。
- `admin-news-page-test.mjs`：**73/73**（菜单/分组/14 字段/只读禁用/上传/白名单/公开接口/前台/审计/详情头图回退/未知键与长度与负数 400/热点列表与编辑页/页签 6/后台截图）。
- `news-public-layout-test.mjs`：**117/117**（1440/1920/390 版式字体尺寸、搜索/筛选组合、每页 12 条与分页、Popular 排序与空提示、详情面包屑/正文/meta/无表单无 Related、图片全部加载、无 JS 错误、快照恢复 drift=0、临时数据清理）。
- 回归：`admin-menu-page-config-test` 36/36；`admin-about-page-test` 102/102；`admin-p2-functional-test` 30/30；`admin-p3b-functional-test` 21/21；`admin-sticky-actions-test` 159/159；`req41-route-sweep` 81/81；`req47-route-sweep` 84/84；`npm run test:e2e` 14/14。
- 截图：`docs/competitor-ref/news-sloco-{list,detail}-{1440,390}-{full,top,sections,head}.png` + `news-sloco-measured-*.json`（竞品 CDN 403，用本地竞品原 CSS 注入渲染并验证 CSS/字体就绪后截图；图片为占位图）；`docs/ours-ref/news-req50-{1920,1440,390}-{list,detail}-*.png`；`docs/admin-ref/news-config-{1440,390}.png`、`news-list-hot-1440.png`。
- 线上脚本本地彩排：`news-page-online-test.mjs`（SITE_BASE=5190）116/116。

## 线上验收

- 部署：commit `28bc28f` → push SSH `main -> main` → Actions run#371 success → 生产备份 `backup/req50-before-20261230.sql` → 服务器 `git pull` + `docker compose pull app` + recreate `yq_app` → `deployed_sha=28bc28f9d14a937d0c00f383cc9e6ecdc2cbfda9`；容器 revision label 一致；Liquibase `036-news-hot-fields` 执行成功；`yq_app Up`。
- 线上 L0/L1：`/news`、`/news/:slug` 200、H1=1、无横滚、无 JS 错误；首页/产品/About/Contact 访客 200（见 e2e L3）。
- `news-page-online-test.mjs`：**114/114**（O1 后台 News 页配置菜单/4 分组/14 字段/预览加载/其他页面文案 6 页签无 News；最小写入：改头图标题 marker → 保存 → 管理/公开接口=marker → 前台头图标题=marker → 恢复原值 drift=0 → 前台恢复；审计 `更新News页配置`；公开新闻含 `isHot/hotSort`、前台 Popular 与公开热点一致；O2 1440/390 列表与详情全部版式/字体/间距/面包屑/正文/meta/无表单无 Related/图片加载/无 JS 错误；截图 `docs/ours-ref/news-online-req50-*`；快照恢复 drift=0）。
- `route-sweep-online.mjs`：**72/72**（sitemap 23 路由 × 1920/1440/390）。
- `e2e-l3-online-test.mjs`：**24/24**（产品正文 RTE 表格写入→前台读回→恢复、About 文案写入→前台可见→恢复、SALES 权限走查、访客 5 路由、无 JS 错误、临时账号清理）。
- `req7-seo-test.mjs`：**10/10**（非 www 301、www 200）。
- 截图：`docs/ours-ref/news-online-req50-{1440,390}-{list-full,hero,list,detail-full,detail-top,path}.png`。
- 竞品对照：1440 容器 1200、左 696/右 444、标题 37px #202020、卡片边框/图文比例/字号/颜色/Learn more、Popular 灰底与蓝条/overlay、分页样式、详情头图 300/240、面包屑灰条/橙链/首项深色、正文 16px/1.8 #666、meta 居中均与竞品实测一致；差异仅为素材图（竞品占位图）、头图区文字/搜索（我方设计增强）、生产无热点时 Popular 显示空提示。线上实测生产已发布新闻 3 条（≤12），按规则不显示分页。

## 遗留/说明

- 生产当前无热点且已发布新闻 3 条：线上热点写入/排序/恢复未在生产数据上执行（按方案「热点只读或最小写入恢复」允许只读），热点全链路由本地 L7/L8 与线上只读一致性断言覆盖。
- 直接访问 `/news` 走预渲染 HTML 的 `__INITIAL_STATE__`，新闻热点/列表变更需自动重建（约 2–10 分钟）后更新；站内 SPA 跳转 `/news` 实时取数。头图文案/搜索区文案在 `onMounted` 实时重拉，保存后即时生效。
- 竞品 CDN（cdnus.globalso.com）对本机 403，竞品截图为本地原 CSS 注入 + 占位图，已在 plan 与截图中标注。
- 临时管理员密码文件 `C:\Users\Administrator\AppData\Local\Temp\deveco\online_admin_pass.txt` 建议用户手动删除。
