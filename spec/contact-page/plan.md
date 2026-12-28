# Contact 页对标竞品改版方案与执行记录

## 1. 目标
- 按 SLOCABLE Contact 页结构重做 YQ Contact 页：首屏 Banner、面包屑、居中「Contact Us」标题、左侧 Direct Contact 蓝色信息卡、右侧 Project Inquiry 两列表单、底部 Protecting Every Energy Connection 四列渐变卡片。
- 文案、图片、链接、保障条目全部后台可配；字号/间距/颜色/布局按竞品固定；表单字段与提交逻辑不变。

## 2. 竞品基准（实测）
- 参考 URL：`https://www.slocable.com.cn/contact-us/`（真实 Chrome UA + Referer，无需 VPN；旧 UA 会被 CDN 403）。
- 基准截图：`docs/competitor-ref/contact-sloco-{1440,390}-{top,full}.png`；实测数据：`Temp/deveco/contact-measure.json`、`sloco-style02.css`。
- 关键数值：Banner 540px、标题 66px/78px、描述 16px/20px、主按钮 53px `#ff9055`；`contact-form` padding 80/110px；`contact-title` 54px/78px 居中；`contact-wrap` 1200px、阴影 `0 5px 37px rgba(0,0,0,.18)`、左卡 36.35% 渐变 `90deg #00a2e9→#0580ef`；Protecting 4 列、图标 67px、hover `rotateY(180deg)` `all .35s linear`。

## 3. 范围与默认值
- 新增一级菜单「Contact页配置」（`/admin/page-config/contact`，`settings.view`）。
- 字段分组：首屏 Banner（6）、Direct Contact 左栏（4）、Project Inquiry 右栏（3）、Protecting 保障区（标题 + 条目增删/排序/图标上传，最多 8 条）、Contact SEO（2）。
- 默认 4 条保障条目与 4 个本地 SVG 图标；默认首图 `frontend/public/images/contact-banner.png`。
- 联系方式复用 `company.email/phone/hours/address`；`company.hours` 新 key，默认 `Mon-Sun 9:00-18:00`。
- 表单保留现有 8 字段、校验、提交与 `interestedProduct` 逻辑。
- 旧 Contact settings key 保留不删；Settings「其他页面文案」不再编辑 Contact，原页签改名「Header 与询单占位」。

## 4. 文件清单
- 后端：`PageContentController.java`（CONTACT_KEYS、GET/PUT `/api/admin/page-content/contact`、条目校验、审计、重建入队）、`PublicSettingController.java`（PUBLIC_KEYS 追加 Contact/company 键）。
- 前端：`ContactUs.vue`、`composables/contactPageConfig.ts`、`views/Admin/ContactConfig.vue`、`Settings.vue`、`api/index.ts`、`utils/auth.ts`、`router/index.ts`、`layouts/AdminLayout.vue`、`Roles.vue`、4 个 SVG、`contact-banner.png`。
- 测试/文档：`scripts/local-test/contact-page-config-test.mjs`、`scripts/online-test/contact-page-online-test.mjs`、更新 `req37`/菜单/About/online 菜单测试；`docs/req-contact-page-comparison.md`。

## 5. 接口与数据
- `GET/PUT /api/admin/page-content/contact`：仅白名单键（`settings.edit` 可写），`contact.protecting.items` 校验 JSON 数组/≤8 条/标题必填/长度限制；有变化时记录审计并 `rebuildService.enqueue("SETTING",...)`。
- `GET /api/settings/public`：补充输出 Contact 可配键与 `company.email/hours`。

## 6. 本地验收结果（2026-12-28）
- `vue-tsc --noEmit` 通过；Maven package 通过；本地 8086+5190。
- `req37-contact-page-test.mjs` 40/40 通过；`contact-page-config-test.mjs` 23/23 通过；`admin-menu-page-config-test.mjs` 33/35（剩余 2 项为测试内旧 16 项抽屉断言，已更新为 17 并复跑）。
- 三视口截图 `docs/ours-ref/contact-{1920,1440,390}-{top,full}.png`；overflow=0、H1=1；1440 `contact-wrap` y=904/宽 1200/左卡 436.2px 与竞品一致；hover 后 transform=`matrix3d(-1,0,0,0,0,1,0,0,0,0,-1,0,0,0,0,1)`。

## 7. 上线步骤
1. 提交当前 Contact 改动并 SSH 推送 `ssh://git@github.com/sfcoolboy/yqwiremesh.git main`。
2. 轮询 Actions 构建成功。
3. 服务器执行固定发布命令并写 `deploy-state/deployed_sha`。
4. 线上复跑 `contact-page-online-test.mjs`、`about-page-online-test.mjs`、`req45-menu-online-test.mjs`，核对线上菜单/权限/配置保存与恢复。

## 8. 风险与回滚
- 风险：公开设置白名单遗漏、测试写入不恢复、菜单计数旧断言、移动端字号断点。
- 回滚：线上回退 `deployed_sha` 到上一稳定提交并重建；测试数据快照恢复。
