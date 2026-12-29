# Contact 页问题修复方案（2026-12-29，待确认）

## 1. 一句话结论
修复 Contact 页三项问题：左侧联系方式在后台修改后立即显示最新电话；右侧表单把 Phone / WhatsApp / WeChat 合并为一个联系字段并把 Country / Region 改为与 Leave Your Message 一致的國家下拉；头图数据统计四项之间补上竞品同款竖线分割。涉及 Contact 页前台、后台提示与测试脚本，需要提交并上线。

## 2. 现状核查（证据）
- **电话不显示**：`Settings.vue:222` 保存 `company.phone`；`PublicSettingController.java:23` 已输出 `company.phone`；线上 `/api/settings/public` 实测返回 `company.phone=+86 13722816508`；`/contact` 预渲染 HTML 也包含该值，实时 DOM 已有 3 项（EMAil / PHONE / Business Hours）。根因是 `ContactUs.vue:183` 使用 `useSsrData`，而 `useSsrData.ts:40-41` 在命中旧 `__INITIAL_STATE__` 时直接 `return`，客户端不再刷新设置：用户保存后到自动重建完成前，页面仍显示旧 SSR 数据，电话项因此为空。证据：上线初期线上截图为 2 项（无 Phone），重建后为 3 项。
- **表单字段**：`ContactUs.vue:110/114/118` 分别为 Phone / WhatsApp / WeChat 三个独立输入；`:122` Country / Region 是普通文本框。`PublicFloating.vue:28-31` 的 Leave Your Message 使用 `<select>` + `COUNTRY_OPTIONS`（`PublicFloating.vue:52/61`，`constants/countries.ts` 共 43 项含 Other）；后端 `InquiryController.java:291-293` 仍接收 phone / whatsapp / wechat 三个字段；后台 `Inquiries.vue:287` 已把三者合并展示为「电话 / WhatsApp / WeChat」。
- **统计区竖线**：`ContactUs.vue:347-348` 的 `.number-items` 只有 `border-top`，`.number-item` 无 `border-right` 与居中规则。竞品 `sloco-style02.css:2915-2929` 明确有：非首项 `justify-content:center`、非末项 `border-right:1px solid rgba(255,255,255,.29)`；窄屏（约 ≤1366/950 断点）改为 `width:50%`、`justify-content:flex-start`、`border-right:none`。

## 3. 目标与非目标
- **目标**：① Contact 页在后台更新电话后刷新即可看到（不等待整站重建）；② 右侧表单合并为一个联系字段，国家/地区改为与 Leave Your Message 相同的国家下拉；③ 统计区 1920/1440 四项之间有 1px 半透明竖线，非首项居中对齐；窄屏按竞品去掉竖线；④ 同步测试、后台说明与对照文档。
- **非目标**：不改首页/页脚/About 表单；不改 Protecting 区块；不新增数据库表/字段/迁移；不删除历史询单的 whatsapp/wechat 数据；不改询单接口字段契约；不调整 Contact 左栏布局与字号。

## 4. 备选方案对比
| 方案 | 做法 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| 电话即时显示 A | 仅 ContactUs.vue 客户端挂载后重新拉取公开设置并覆盖 SSR 数据 | 改动最小、只影响 Contact、不破坏全站 SSR 水合 | 多一次 `/api/settings/public` 请求 | **推荐** |
| 电话即时显示 B | 改 `useSsrData` 全局强制刷新 | 全站文案即时 | 影响所有页面水合与性能，回归面大 | 不采用 |
| 电话即时显示 C | 只等待自动重建 | 无代码改动 | 用户保存后数分钟看不到，已被反馈为问题 | 不采用 |
| 表单合并 A | 单个 `Phone / WhatsApp / WeChat` 输入，提交到现有 `phone` 字段，whatsapp/wechat 置空 | 无迁移、后台列表合并列直接显示、历史数据兼容 | 后台详情会把该值显示在「电话」行 | **推荐** |
| 表单合并 B | 新增 `contact` 数据库字段与接口字段 | 语义最清晰 | 需迁移、改实体/接口/后台多处 | 不采用 |
| 国家下拉 A | 复用 `COUNTRY_OPTIONS`（与 Leave Your Message 同源） | 选项完全一致、后续一处维护 | 无 | **推荐** |
| 国家下拉 B | 复用 About 的分组国家表 | 分组更细 | 与用户指定 Leave Your Message 不一致、维护两份 | 不采用 |
| 竖线样式 A | 完全照竞品 CSS 补 `border-right`、`justify-content:center`、窄屏移除 | 与竞品一致 | 无 | **推荐** |

## 5. 用户操作路径
- **改前**：后台「公司信息」保存电话 → Contact 页刷新可能仍无电话直到自动重建完成；Contact 表单需分别填 Phone / WhatsApp / WeChat，国家需手输。
- **改后**：后台「公司信息」修改联系电话并保存 → 刷新 Contact 页立即显示 Phone（无需等重建）；Contact 表单只填一个「Phone / WhatsApp / WeChat」字段，国家/地区从下拉选择（与 Leave Your Message 同一套选项）；后台询单列表「电话 / WhatsApp / WeChat」列显示该字段，询单详情显示在电话行。统计区 1920/1440 四项之间显示竖线，390 折叠为单列不显示竖线。
- **生效方式**：Contact 页客户端刷新即时生效；整站自动重建仍按原机制运行。

## 6. 文件级改动清单
- `frontend/src/views/Public/ContactUs.vue`：引入 `onMounted`、`COUNTRY_OPTIONS`；挂载后 `api.settings.publicGet()` 刷新 `settings`；三个输入合并为一个 `contact` 字段（label `Phone / WhatsApp / WeChat`，placeholder 复用 `global.inquiry.contact.ph` 默认 `Phone / WhatsApp / WeChat (Very important)`）；Country / Region 改 `<select>`（空选项 placeholder 用 `global.inquiry.country.ph`，选项 `COUNTRY_OPTIONS`）；reactive form 改为 name/company/email/contact/country/interestedProduct/message，提交时映射 `phone: form.contact`、`whatsapp: ''`、`wechat: ''`；重置同步；CSS 增加 select 下划线样式/箭头，并补充 `.number-item:not(:first-of-type){justify-content:center}`、`.number-item:not(:last-of-type){border-right:1px solid rgba(255,255,255,.29)}`，≤950 断点改左对齐且 `border-right:none`，≤480 保持 100% 宽。
- `backend/src/main/java/com/yqmetals/controller/PublicSettingController.java`：`PUBLIC_KEYS` 增加 `global.inquiry.contact.ph`，使新占位文案可由后台配置并公开。
- `frontend/src/views/Admin/Settings.vue`：「其他页面文案 › Header 与询单占位 › 询单表单占位」增加 `global.inquiry.contact.ph`（默认 `Phone / WhatsApp / WeChat (Very important)`），保留旧 `phone.ph/whatsapp.ph/wechat.ph` 键兼容；更新分组说明注明 Contact 表单字段与布局固定。
- `frontend/src/views/Admin/ContactConfig.vue`：仅更新 Project Inquiry 分组说明文案（表单字段/校验/提交入库固定，联系字段合并、国家为下拉），不新增可配置字段。
- `scripts/local-test/req37-contact-page-test.mjs`：字段数 8→6、断言单联系字段与 1 个 select（44 个 option：1 占位 + 43 国家）、提交填单字段并选国家、补统计竖线断言。
- `scripts/local-test/contact-page-config-test.mjs`：保持既有配置校验（必要时补 Contact 页刷新即时显示断言）。
- `scripts/local-test/contact-page-fixes-test.mjs`（新增）：注入旧 `__INITIAL_STATE__`/拦截公开设置接口，验证旧电话 SSR + 新接口时页面显示新电话；并测负向/空国家提交。
- `scripts/online-test/contact-page-online-test.mjs`：补统计区竖线、6 字段、联系字段、国家下拉 44 项、线上电话显示断言。
- `docs/req-contact-page-comparison.md`：补充本轮差异说明（表单合并、国家下拉、统计竖线、电话即时刷新）。
- `spec/contact-page/plan.md`：本方案落盘与执行后回写。

## 7. 数据与权限影响
- 数据库：**无迁移、无备份、无字段变更**；历史询单 `phone/whatsapp/wechat` 保持原样。新增询单把合并字段写入 `phone`，`whatsapp/wechat` 为空串/null；后台合并展示列与详情仍兼容历史三字段数据。
- 设置：新增默认键 `global.inquiry.contact.ph`（默认 `Phone / WhatsApp / WeChat (Very important)`），保存走现有 settings 保存逻辑与自动重建队列；不删除旧键。
- 权限/审计：无新增权限点，仍沿用 `settings.edit` 与现有设置保存审计；无需额外数据库操作。

## 8. 测试方案（用例矩阵）
| 用例 | 数据量/步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|
| T1 表单结构 | 打开 `/contact` 1920/1440/390；数 `.contact-form .field`、`input`、`select`、`textarea`、label、option | fields=6；inputs=4；select=1；option=44；label 含 `Phone / WhatsApp / WeChat`；无独立 WhatsApp/WeChat 字段；overflow=0；H1=1 | `req37-contact-page-test.mjs` | 无数据写入 |
| T2 提交 | 填 name/company/email/合并联系电话/select `United States`/message；点提交 | success 可见；表单清空；询单总数 +1；最新询单 `phone` 等于合并值、`whatsapp/wechat` 为空；console/requests 干净 | `req37-contact-page-test.mjs` | 本地测试库记录测试询单（无删除接口），线上不提交询单 |
| T3 国家下拉 | 打开 select；检查首项空、含 Other、选 United States | 44 个 option；首项 value 空；选中后值保持；空国家可提交作为负向用例 | `req37-contact-page-test.mjs` / `contact-page-fixes-test.mjs` | 清理测试询单 |
| T4 统计竖线 | 1920/1440 读取前 3 项 `border-right` 与第 4 项，读非首项 `justify-content`；950/390 复查 | 前 3 项 `1px solid rgba(255,255,255,.29)`；末项 `0px`；非首项 `center`；≤950/390 `border-right-width=0`；截图留痕 | `req37-contact-page-test.mjs` / 线上脚本 | 无 |
| T5 电话即时刷新 | 预置旧 SSR `company.phone` 旧值，接口返回新值，打开 Contact | 刷新后左侧显示新电话（3 项含 PHONE），不依赖重建 | `contact-page-fixes-test.mjs` | 恢复测试设置/拦截恢复 |
| T6 配置回归 | Contact 配置页读写、Protecting、菜单权限 | `contact-page-config-test.mjs` 23/23、菜单专项 35/35、无 JS 错 | 既有脚本 | 快照恢复 settings |
| T7 线上复跑 | 部署后跑公开页与后台可用项 | 线上 1920/1440/390：overflow=0、H1=1、Banner=540、6 字段、44 option、前 3 竖线正确、电话显示；写测试仅在可用凭据下执行并恢复 | `contact-page-online-test.mjs` | 快照恢复/只读 |

## 9. 风险评估与回滚
| 类别 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 旧 SSR 覆盖导致电话仍不更新 | 中 | 用户看不到电话 | 挂载后强制拉取公开设置覆盖；T5 专项验证 |
| 合并字段导致后台详情语义变化 | 低 | 详情 WhatsApp/WeChat 行为空、电话行显示合并值 | 保留三字段接口与历史数据；列表仍合并显示；文档说明 |
| 新增公开设置键遗漏/空串 | 低 | 占位文案回退默认 | `PUBLIC_KEYS` 白名单 + 前台默认值兜底 |
| 移动端竖线/对齐错位 | 低 | 390 视觉差异 | 按竞品断点移除竖线；三视口截图与 DOM 断言 |
| 线上管理员登录 401 | 中 | 线上后台写入走查不可执行 | 本地完整后台走查与恢复；线上只读+公开页复跑，不修改管理员密码 |
| 测试污染询单/设置 | 低 | 真实数据受影响 | 专用测试前缀、快照恢复、finally 清理并断言无残留 |

- **回滚**：代码回退本轮提交即可（纯前端 + 一个公开键白名单）；数据无迁移无需回滚；设置键保留空值回退默认，不破坏历史询单。线上如阻断，按上一 `deployed_sha` 回滚重建。

## 10. 耗时与消耗预估
约 1.5–2 小时，约 30k–50k tokens；执行中发现超预估或需求扩展时停下重新对齐。

## 11. 验收标准（可量化）
- 本地：`vue-tsc --noEmit` 通过；`req37-contact-page-test.mjs` 全过（6 字段、4 input、1 select、44 option、竖线断言、提交入库），`contact-page-fixes-test.mjs` 全过，`contact-page-config-test.mjs` 23/23，菜单专项 35/35；三视口 overflow=0、H1=1、无 JS 错误。
- 视觉：1920/1440 前 3 项 `border-right: 1px solid rgba(255,255,255,.29)`、末项 0，非首项 `justify-content:center`；390 无竖线；截图保存 `docs/ours-ref/contact-*`。
- 线上：Actions success、容器 healthy、`deployed_sha` 更新；线上复跑公开断言全过，Contact 左侧显示 `company.phone` 最新值，表单结构与竖线符合上述数值；线上后台写入仅在凭据有效时执行并恢复。

## 12. 上线步骤与线上验证清单
1. 本地执行 `npm.cmd run typecheck`、Maven `package`、更新后的本地测试与截图；停本地 8086/5190。
2. `git add` 仅本轮文件 → `git commit` → `git push ssh://git@github.com/sfcoolboy/yqwiremesh.git main`，确认输出 `main -> main`。
3. `node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <新sha>` 直至 `completed/success`（退出码 0）。
4. 服务器执行：`cd /opt/yqmetals && git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`，确认 `deployed_sha` 为新提交。
5. 线上复跑 `scripts/online-test/contact-page-online-test.mjs`（更新版）及相关只读检查，核对 1920/1440/390 数值、竖线、6 字段/44 选项、电话显示；若 admin 凭据可用，走一次后台保存→前台可见→恢复。
6. 回写 `spec/contact-page/plan.md`、对照文档与项目记忆，记录提交号、测试汇总、截图路径与未执行项原因。

## 13. 执行记录（2026-12-29）
- 提交：`a916fbb`（代码/测试/文档）、`1b79e90`（修复前端 smoke 断言，最终部署提交）。
- Actions：`build.yml @ 1b79e90` run#342 `completed/success`。
- 部署：服务器 `/opt/yqmetals` 已拉取并重建 app，`deploy-state/deployed_sha=1b79e9069d80d9d77cf2caca8a612f8154e62b17`。
- 本地验收：`vue-tsc --noEmit` 通过；Maven package 通过；`req37-contact-page-test.mjs` 77/77；`contact-page-fixes-test.mjs` 8/8；`contact-page-config-test.mjs` 23/23；菜单专项 35/35；前端 smoke `public-layout.spec.ts` Contact 用例 1/1。
- 线上验收：`contact-page-online-test.mjs` 51/51 通过（含三视口结构/竖线/电话、后台 Contact配置页 5 分组/4 条目、写入 marker 200、公开接口与前台回显、finally 恢复）；线上 `contact.direct.title` 已恢复为 `We're ready when you are.`，`company.phone=+86 13722816508` 保持。
- 线上管理员登录：由用户写入临时密码文件后接口 `/api/auth/login` 200；未修改管理员密码；脚本支持 `ADMIN_PASSWORD`/临时文件。
- 截图：`docs/ours-ref/contact-online-{1440-top,1440-full,390-full}.png`、`contact-online-admin-1440.png`。
- 已知差异：`global.inquiry.contact.ph` 线上未保存空值，前台使用默认 `Phone / WhatsApp / WeChat (Very important)`；本地测试库保留测试询单（无删除接口）。
