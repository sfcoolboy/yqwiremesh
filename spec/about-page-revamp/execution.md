# About 页改版执行记录

- 日期：2026-12-29
- 方案：`spec/about-page-revamp/plan.md`（已确认，8 区块对标 slocable.com.cn/about-us/）
- 实现提交：`d2f012f`（feat(about): redesign About page to competitor layout with configurable copy/images）
- Actions：run#349 success
- 线上 `deployed_sha`：`d2f012fc81225338a84be92b631d532ba7fd151e`

## 实现摘要

- 后端 `PageContentController`：新增 `ABOUT_KEYS`、`GET/PUT /api/admin/page-content/about`（`settings.edit`、未知键 400、`validateAboutValue` 数组/长度/必填校验、审计、changed>0 入队重建）。`PublicSettingController` 追加全部 `about.page.*`，保留旧 `about.*`。
- 前端新增 `aboutPageConfig.ts`、`AboutConfig.vue`（8 分组、图片上传预览、数组增删/上下移与上限、只读禁用、吸底操作条、脏检查/离站确认）；`router` `page-config/about` 改指 `AboutConfig.vue`；`Settings.vue` 移除旧 About 页签；`api/index.ts` 新增 `getAbout/saveAbout`。
- 重写 `About.vue`：8 区块、SSR `about.page.settings` + onMounted 重拉、`useHead` SEO/JSON-LD、三视口响应式、移动端 Strength 横向 scroll-snap、CTA 跳 `/contact`。
- 默认素材 `frontend/public/images/about/`：工厂实拍（banner/counter/strength/4 卡）+ 自制 SVG 背景/认证图/ISO Logo；不虚构认证，不使用竞品图片。

## 本地验收（串行）

- `npm run typecheck`：通过；`mvn -q -DskipTests package`：通过。
- `admin-about-page-test.mjs`：**85/85**。
- `about-visual-layout-test.mjs`：**90/90**（1920/1440/390 字体/字号/容器/列数/overflow 断言 + 截图）。
- 回归：`admin-menu-page-config-test.mjs` 35/35；`admin-p2-functional-test.mjs` 30/30；`admin-sticky-actions-test.mjs` 147/147；`req41-route-sweep.mjs` 81/81；`req47-route-sweep.mjs` 84/84。
- 截图：`docs/ours-ref/about-after-{1920,1440,390}-*.png`、`docs/admin-ref/about-config-{1440,390}.png`；竞品参考 `docs/competitor-ref/about_*`。
- 截图对照：Counter 无差异；其余仅内容/素材与全站悬浮按钮不同，版式/字体对齐。

## 线上验收（O1/O2）

- `scripts/online-test/about-page-online-test.mjs`：**46/46**。
  - O1：后台菜单/标题/8 分组/只读公司卡/吸底条/数组默认数/13 张图片预览；UI 将 `about.page.cta.desc` 写为 marker → 公共接口与前台 SSR 出现 marker → API 恢复原值 → 公共接口与前台恢复 → drift=0。
  - O2：1440/390 8 区块、H1=1、无横向溢出、MontserratDetail 字体就绪、图片全部加载、Counter h2 字体/字号/颜色、390 Strength 横向可滚、无 JS 错误；截图 `docs/ours-ref/about-online-{1440,390}-*.png`。
- 线上写入测试为 `about.page.cta.desc` 单键，finally 兜底恢复；最终线上值为默认 `Get expert steel grating and wire mesh solutions from our team.`。

## 已知事项

- 线上重建约需 4-5 分钟；期间偶发 Cloudflare 502/521，测试脚本已加重试与等待。
- 旧 `about.*` 键保留在库中且仍在公开白名单，不再被新前台读取。
- 临时管理员密码文件 `C:\Users\Administrator\AppData\Local\Temp\deveco\online_admin_pass.txt` 建议用户手动删除。
