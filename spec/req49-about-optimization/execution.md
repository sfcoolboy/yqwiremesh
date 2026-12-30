# REQ-49 执行记录

- 日期：2026-12-30
- 方案：`spec/req49-about-optimization/plan.md`
- 实现提交：`5659e8d`（feat(req49): refine About layout, add module visibility toggles, move detail config to categories）
- Actions：run#365 success
- 线上 `deployed_sha`：`5659e8dbc2a1ae75fdedd68ca50ffea322f44d25`
- 生产数据库备份：`/opt/yqmetals/backup/req49-before-20261230.sql`（932K，迁移前）
- Liquibase：changeSet `035-category-detail-module-visibility` 已在本地与线上执行成功（总 changeSets 35）

## 已完成改动

1. **About 页**
   - Vision & Mission：深蓝底色 `#0a3f75` + 深色渐变遮罩（`rgba(4,28,54,.82→.68)`），文字移到右栏，左侧新增 2×2 共 4 张圆角图（圆角 18px、约 1.1:1）；后台新增 4 图上传/URL/预览/上下移/删除/恢复默认（最多 4、默认 4，键 `about.page.vision.images`）；移动端 2×2 在文字上方。
   - Trusted by Customers Worldwide：文字块左对齐（`margin-left:0; margin-right:auto`，宽 580）。
   - Manufacturing Strength：图片 hover 放大 `scale(1.08)`（0.45s ease，仅 `@media (hover:hover)`，`prefers-reduced-motion` 关闭）。
   - 删除 `Ready to discuss your project?`（About CTA）：前台 `#about-cta` 模板/CSS/脚本、后台「底部 CTA」分组与校验、前后端白名单中的 `about.page.cta.*` 全部移除；DB 旧键保留；全站页脚 `Subscribe to Our Newsletter`（`PublicSubscribe.vue`/`home.subscribe.*`）未改动并验收仍在。
2. **模块显示开关（共 22 个，均默认开启）**
   - About 7 个可见模块：`about.page.{hero,counter,vision,brand,strength,capabilities,certifications}.visible`；Banner 开关只隐藏 Banner，面包屑始终显示、H1 保留；
   - Contact 4 个可见模块：`contact.{banner,direct,form,protecting}.visible`；Banner 隐藏时保留隐藏 H1 与面包屑；左右栏都关时外框不渲染；
   - 首页 8 个区块：`home.block.{hero,stats,featured,applications,about,news,factory,partners}.visible`；news 同时隐藏展会区与 News & Insights；hero 关闭保留视觉隐藏 H1；「订阅与社交」页签未加开关；
   - 详情配置 3 个模块：`category.process_enabled/packing_enabled/installation_enabled`（默认 1），后台 3 个 Panel 开关，前台 `ProductDetail.vue` 对应区块 `v-if`。
3. **详情配置入口与权限**
   - 删除产品管理列表（`Products.vue`）与产品编辑页（`ProductEdit.vue`）的「详情配置」入口；
   - 类目管理「产品类目」行新增「详情配置」按钮（新闻类目无，按 `category.detailConfig` 显示）；
   - 新增独立权限 `category.detailConfig`（显示名「详情配置」，ACTION，挂 `category.view` 下）；迁移默认授予现有 `category.edit` 角色及 SUPER_ADMIN/ADMIN；
   - 详情配置 GET/PUT 仅 `category.detailConfig`；页面路由守卫要求 `category.view` + `category.detailConfig`；`category.edit` 不再可访问详情配置；仅持有 `product.view/product.edit` 也无权限；
   - 返回按钮改「返回类目管理」→ `/admin/categories`。

## 本地验收（全部串行，8086 + 5190 + 3307）

- `npm run typecheck`：0 错；`mvn -q -DskipTests package`：成功。
- 本地 Liquibase 035：执行成功；`category.detailConfig` 权限存在；本地已有 `processEnabled` 字段。
- `admin-about-page-test.mjs`：**101/101**（含 7 分组、7 开关逐项关闭/恢复、Vision 4 图配置、CTA 移除、Subscribe 仍在、负向校验）。
- `about-visual-layout-test.mjs`：**91/91**（1920/1440/390；Vision 深色遮罩/左 2×2 圆角图/右文、Brand 左对齐、Strength hover 1.08、无 CTA）。
- `req49-extra-test.mjs`：**30/30**（Contact 4 开关、首页 8 开关、详情配置入口/3 开关/前台显示、权限分离、角色权限项、清理恢复）。
- 回归：`admin-menu-page-config-test` 35/35；`admin-p2-functional-test` 30/30；`admin-sticky-actions-test` 147/147；`req41-route-sweep` 81/81；`req47-route-sweep` 84/84；`npm run test:e2e` 14/14。
- 截图：`docs/ours-ref/about-after-{1920,1440,390}-*.png`、`docs/admin-ref/about-config-{1440,390}.png` 已更新。

## 线上验收

- 部署：commit `5659e8d` → Actions run#365 success → 生产备份 `backup/req49-before-20261230.sql` → 服务器 `git pull` + recreate `yq_app` → `deployed_sha=5659e8d`；Liquibase 035 成功；`/api/settings/public` 200、已无 `about.page.cta.*`。
- 线上权限：`/api/admin/roles/permissions` 存在 `category.detailConfig`（parent `category.view`, active true）；管理员 GET `/api/admin/categories/1/detail-config` 200。
- `scripts/online-test/about-page-online-test.mjs`：**47/48**；唯一失败项为 O1「恢复后前台恢复原值」轮询超时（rebuild 耗时超过 540s）；测试结束后已复核线上 `about.page.brand.desc` 与 `/about` 原始 HTML 均恢复为默认值（无 marker），线上配置已恢复。脚本轮询上限已调整为 1200s。
- 线上 `/about`：7 区块存在、`#about-cta`=0、Vision 4 图、无横向溢出、H1=1、字体 MontserratDetail、页脚 Subscribe 仍存在（Playwright O2 断言通过）。

## 遗留/说明

- 线上 O1 恢复前台轮询超时属于重建延迟（非数据错误），已人工复核恢复；下次部署可重跑 `about-page-online-test.mjs` 取得 48/48。
- 线上过程会触发自动重建（约 2-10 分钟），期间偶发 Cloudflare 502 属于已知现象。
- 临时管理员密码文件 `C:\Users\Administrator\AppData\Local\Temp\deveco\online_admin_pass.txt` 建议用户手动删除。
