# Contact 页竞品对照与验收记录

## 基准
- 竞品：`https://www.slocable.com.cn/contact-us/`（截图 `docs/competitor-ref/contact-sloco-1440-top.png`、`contact-sloco-1440-full.png`、`contact-sloco-390-top.png`、`contact-sloco-390-full.png`）。
- 本站：`docs/ours-ref/contact-1920-top.png`、`contact-1440-top.png`、`contact-1440-full.png`、`contact-390-top.png`、`contact-390-full.png`。

## 1440 对照要点
| 项目 | 竞品 | 本站 |
|---|---|---|
| Banner | 高度 540，标题 66/78，描述 16/20，主按钮 53px `#ff9055` | 一致 |
| 面包屑 | 灰底 `#f4f5f6`，Home > Contact Us | 一致 |
| 页面标题 | `contact-title` 54px/78px 居中，`Contact Us` | 一致（`contact-wrap` y=903/904） |
| 左卡 | 36.35%，padding 70/62/51，渐变 `90deg #00a2e9→#0580ef` | 一致 |
| 右卡 | padding 70/74，标题 48px `#0e273d` | 一致 |
| Protecting | 全宽渐变，标题 54px，4 列 25%，图标 67px，hover rotateY(180deg) | 一致，图标本地 SVG |
| 移动端 | 390 无横滚，标题/统计/卡片单列收拢 | overflow=0，H1=1 |

## 当前差异说明
- 竞品表单字段与我方现有字段不同，按用户确认保留我方 8 字段与提交逻辑，因此右卡整体高度短于竞品。
- 竞品电话/邮箱/营业时间为竞品信息；本站按 YQ 配置显示（本地 `company.phone` 未填，左栏电话项按条件隐藏，配置后在后台「公司信息」填写即可显示）。
- 默认保障条目文案与图标使用 YQ 自有内容，不复用竞品版权素材。

## 2026-12-29 修复轮
- 联系电话：Contact 页挂载后重新拉取公开设置覆盖旧 SSR 数据，后台「公司信息」保存电话后刷新即可显示，不再依赖自动重建完成；旧 SSR 数据测试 `contact-page-fixes-test.mjs` 8/8 通过。
- 表单：Phone / WhatsApp / WeChat 合并为 1 个「Phone / WhatsApp / WeChat」字段，提交写入现有 `phone`（whatsapp/wechat 置空）；Country / Region 改为与 Leave Your Message 同源的 `COUNTRY_OPTIONS` 下拉（1 占位 + 43 项 = 44 option）；表单字段 8→6。
- 统计区：1920/1440 前 3 项 `border-right:1px solid rgba(255,255,255,.29)`、末项无、非首项居中；390/窄屏按竞品移除竖线并左对齐。

## 上线验收（2026-12-29）
- 部署提交 `1b79e90`，`deployed_sha=1b79e9069d80d9d77cf2caca8a612f8154e62b17`。
- 线上 `contact-page-online-test.mjs` 51/51 通过：三视口 6 字段/4 input/1 select/44 option、统计前 3 竖线、390 无竖线、左侧显示公司电话、后台 Contact页配置与写入回显、恢复完成。
- 线上截图：`docs/ours-ref/contact-online-1440-top.png`、`contact-online-1440-full.png`、`contact-online-390-full.png`、`contact-online-admin-1440.png`。

## 后台一致性
- 新增「Contact页配置」一级菜单；Banner/Direct/Project/Protecting/SEO 分组字段与提示已同步；Protecting 4 条默认值与图标、首图默认值均落盘；后台截图 `docs/admin-ref/contact-page-config-1440.png`、`contact-page-config-390.png`。
