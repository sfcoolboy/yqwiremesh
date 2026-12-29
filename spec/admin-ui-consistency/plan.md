# 管理后台一致性修复方案（2026-12-29，已确认执行）

## 1. 一句话结论
管理后台页面级操作按钮（除返回、弹窗、行内、搜索区按钮外）统一改为**右下角吸底操作条**（按钮+背景条一起吸底），修复现有编辑页吸底随滚动位移的问题；去掉「FAQ 页配置」中英文间的空格；询单管理表格数据单元格保持 1 行、询单内容最多 3 行并以 `...` 省略。需改前端页面、共享样式与测试，提交并上线。

## 2. 现状核查（证据）
- **规范冲突**：`ADMIN-DESIGN-SPEC.md:189` `A-PAGE-03` 原写「主操作固定在页头右侧」；用户已确认改为统一吸底右下角（返回留在页头；搜索区查询/重置保持原位；重新加载/查看前台放入操作条）。
- **现有吸底位移原因**：`NewsEdit.vue:354`、`PageEdit.vue:303`、`ProductEdit.vue:808` 的 `.footer-actions { position: sticky; bottom: -24px; margin: 0 -24px -24px; ... }` 位于 `.a-stack` 内部（`.a-stack` 在 `components.css:239`），不是 `.a-page` 直接子级；`.a-content`（`layout.css:204`）是滚动容器、`.a-page`（`:207`，移动端 `:243`）还有自身 padding；负 `bottom`/负边距叠加 gap 导致滚动到不同位置时吸附边界与宽度发生位移，并在页底提前脱落。
- **当前操作按钮分布**：
  - 页头右侧：`Settings.vue:4`、`EmailSettings.vue:4`、`Docs.vue:4`、`ImageManager.vue:4-8`、`Categories.vue:4-11`、`News.vue:4-10`、`Products.vue:4-10`、`ProductParams.vue:4-5`、`Roles.vue:4`、`Users.vue:4`、`Navigation.vue:4-5`、`Pages.vue:4`、`CategoryDetailConfig.vue:4-6`、`Faq.vue:4-5`、`DocReader.vue:10-16`。
  - 底部普通行：`HomeContent.vue:160-168`（保存本区块）、`ContactConfig.vue:151-157`（保存 Contact 页配置）。
  - 吸底但会位移：`NewsEdit.vue:61-64`、`PageEdit.vue:78-81`、`ProductEdit.vue:139-144` 的 `.footer-actions`。
  - 搜索表单：`Inquiries.vue:40`、`AuditLogs.vue:20`、`ProductParams.vue:27` 的查询/重置，按确认保持原位。
  - 弹窗确认/取消：各 modal footer；行内编辑/删除/查看/分配：表格行内，保持原位。
  - `Dashboard.vue` 页头为年份筛选下拉；`FactoryImages.vue` 为旧页面且无当前路由，不改。
- **FAQ 空格**：`auth.ts:84`、`Faq.vue:3`、`Roles.vue:393` 均为 `FAQ 页配置`；测试 `admin-menu-page-config-test.mjs:20/25/121/122/135/139`、`req45-menu-online-test.mjs:16/71`。`Settings.vue:329`「FAQ 页文案」不在本期范围。
- **询单表格**：`Inquiries.vue:428-433` 当前 `td/th { white-space: normal; overflow: hidden; text-wrap: balance; }` 会换行；`:432-433` message-cell 无行数限制；`:439` assign-cell 纵向两行；`:434` ip-cell 使用 `word-break: break-all`。

## 3. 目标与非目标
- **目标**：
  1. 新增统一吸底操作条组件/样式，页面级操作按钮统一放右下角、按钮+背景条一起吸底，滚动全程不位移、不遮挡内容；返回按钮留页头。
  2. 修复新闻/页面/产品编辑页现有吸底位移问题，并统一所有有页面级操作的页面。
  3. 「FAQ 页配置」→「FAQ页配置」（菜单/页标题/角色权限/测试）。
  4. 询单表格普通 `td` 单行省略；询单内容最多 3 行省略；分配列单行；保留 title 与详情全文。
- **非目标**：
  - 搜索区「查询/重置」保持原位；弹窗按钮、表格行内操作保持原位；Tab/分页/筛选下拉不在操作条；
  - 不改表格 1684px 固定列宽/横向滚动与表头 `th` 体系；
  - 不改保存/发布接口、权限逻辑、重建队列；
  - 不改「FAQ 页文案/FAQ 类别/FAQ 问答」；不改旧 `FactoryImages.vue`；不改 `Dashboard.vue` 年份筛选。

## 4. 备选方案对比
| 方案 | 做法 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| 吸底实现 A | 新增共享 `AdminActionBar`（或 `.a-sticky-actions`）组件/样式，直接挂在 `.a-page` 末尾；`.a-page.has-action-bar` 用 flex column + `min-height:100%`，`.a-stack` flex:1；操作条 `position:sticky; bottom:0;` 无负 bottom/负纵向 margin，仅左右负 margin 铺满内容宽度 | 短页贴底、长页滚动稳定、全站统一、修掉现有位移 | 需改全部有操作页并更新测试 | **推荐** |
| 吸底实现 B | 保留各页自己的 `.footer-actions` 仅改 `bottom:0` | 改动小 | 页面 padding/容器不一致仍会错位，重复样式多 | 不采用 |
| 吸底实现 C | `position:fixed` 全屏底部操作条 | 绝对固定 | 需计算左侧栏/移动端/滚动条宽度，易遮挡或错位，风险高 | 不采用 |
| 操作按钮范围 A | 页面级操作全部吸底；返回留页头；搜索区/弹窗/行内保持 | 符合用户确认，避免误操作 | 需更新大量测试选择器 | **推荐** |
| 操作按钮范围 B | 连查询/弹窗/行内也吸底 | 字面“所有” | 搜索条件和提交分离、弹窗/表格体验差 | 不采用 |
| FAQ 空格 A | 仅「FAQ 页配置」→「FAQ页配置」 | 与 About页配置/Contact页配置一致 | 同步测试 | **推荐** |
| 询单表格 A | td 单行省略 + 内层 `.message-text` 3 行 clamp + 分配列横向 | 完全满足需求且不破坏表格布局 | 需新增专项测试 | **推荐** |

## 5. 用户操作路径
- 后台任意有页面级操作的页面：右上角仅保留返回/状态标签/筛选控件；操作按钮集中在右下角吸底条；主按钮最右，次要/危险按钮在左；滚动页面时操作条位置固定不移动，背景条始终铺满内容区宽度；页面较短时也贴视口底部。
- 列表页：新增/上传/设置/重新加载/查看前台等操作在吸底条；返回按钮仍在页头。
- 配置页（首页配置、Contact页配置、Settings、EmailSettings、About页配置、FAQ页配置）：保存/重新加载/查看前台等进入吸底条；保存成功/失败提示仍在内容区顶部。
- 编辑页（新闻/页面/产品）：页头保留返回；吸底条包含下线/预览/详情配置/保存草稿/保存并发布（更新），滚动稳定；模态确认仍为弹窗底部。
- FAQ：菜单/页头/角色权限均显示「FAQ页配置」。
- 询单管理：普通数据单元格单行省略；询单内容最多 3 行省略；分配列负责人+按钮同行；悬停 title 看全文，点击详情看全文；搜索区查询/重置保持原位。
- 生效方式：部署后刷新后台；纯前端改动，无数据库迁移。

## 6. 文件级改动清单
- **新增共享吸底操作条**：
  - `frontend/src/components/Admin/AdminActionBar.vue`（默认插槽渲染操作按钮，统一 `<div class="a-sticky-actions">` 结构）。
  - `frontend/src/styles/admin/components.css`：新增 `.a-page.has-action-bar`（`display:flex; flex-direction:column; min-height:100%; padding-bottom:0;`）、`.a-page.has-action-bar > .a-stack`（`flex:1 0 auto; padding-bottom:20px;`）、`.a-sticky-actions`（`position:sticky; bottom:0; z-index:30; display:flex; justify-content:flex-end; align-items:center; flex-wrap:wrap; gap:8px; margin:16px -28px 0; padding:12px 28px calc(12px + env(safe-area-inset-bottom)); background:rgba(247,247,245,.96); border-top:1px solid var(--line); box-shadow:0 -6px 18px rgba(0,0,0,.06);`，移动端 `margin:16px -16px 0; padding:10px 16px calc(10px + env(safe-area-inset-bottom));`）。禁止负 `bottom` 与负纵向 margin；背景条与按钮同一 sticky 容器。
- **迁移页面操作按钮到吸底条**（根元素加 `has-action-bar`，`AdminActionBar` 作为 `.a-page` 直接子级放在 `.a-stack` 之后；页头仅保留返回/状态标签/筛选/只读提示；搜索表单查询/重置、modal footer、行内操作保持不变）：
  - `HomeContent.vue`：吸底条 [重新加载（secondary）、保存本区块（primary `.btn-save`）]；删除底部 `.save-row`；`saveSuccess .ok`/`saveError` 移到 `.a-stack` 顶部；页头仅留只读标签；更新「点下方保存」文案为「点右下角保存本区块」。
  - `ContactConfig.vue`：吸底条 [查看前台 Contact、重新加载、保存 Contact 页配置（primary `.btn-save`）]；删除 `.save-row`；`.ok`/错误移到顶部；页头仅留只读标签。
  - `Settings.vue`、`EmailSettings.vue`：保存按钮移至吸底条；页头清空操作区。
  - `Docs.vue`：上传文件夹移至吸底条；页头保留标题说明。
  - `ImageManager.vue`：水印设置、上传按钮移至吸底条；页头只留标题。
  - `Categories.vue`：状态筛选保留页头；产品参数设置、添加类目移至吸底条。
  - `News.vue`、`Products.vue`：状态筛选留页头；添加新闻/添加产品移至吸底条。
  - `ProductParams.vue`：返回类目列表留页头；新增参数移至吸底条；搜索区查询/重置保持。
  - `Roles.vue`、`Users.vue`、`Pages.vue`：新建角色/新增用户/新增页面移至吸底条。
  - `Navigation.vue`：新增导航分组、新增一级导航移至吸底条。
  - `CategoryDetailConfig.vue`：返回产品管理留页头；保存配置移至吸底条。
  - `Faq.vue`：新增类别/新增问答（随 tab 切换）移至吸底条；标题改「FAQ页配置」。
  - `DocReader.vue`：返回资料库按钮（`.reader-back`）留页头；下载当前资料移至吸底条。
  - `NewsEdit.vue`、`PageEdit.vue`、`ProductEdit.vue`：删除旧 `.footer-actions` 负偏移吸底；返回列表留页头；吸底条统一放 [下线][预览/详情配置][保存草稿][保存并发布/更新]（按权限/状态显隐）；无可见按钮时不渲染空条；保存错误提示保持内容区。
  - `Inquiries.vue`、`AuditLogs.vue`、`Dashboard.vue`：无页面级操作条或仅搜索/筛选，不改按钮位置。
- `frontend/src/utils/auth.ts:84`、`frontend/src/views/Admin/Faq.vue:3`、`frontend/src/views/Admin/Roles.vue:393`：「FAQ 页配置」→「FAQ页配置」。
- `frontend/src/views/Admin/Inquiries.vue`：
  - 模板：普通 td 加 `title`（姓名/公司/邮箱/国家/感兴趣产品/联系电话/IP；邮箱 a 加 title）；询单内容改为 `<td class="message-cell" :title="q.message"><span class="message-text">{{ q.message || '—' }}</span></td>`；分配列沿用结构。
  - CSS：`.a-table-fixed td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-wrap: nowrap; }`；`td .a-link` 限宽省略；`.ip-cell` 去掉 `word-break: break-all`；`.message-cell { white-space: normal; }`；`.message-text { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; text-overflow:ellipsis; white-space:normal; word-break:break-word; line-height:1.5; max-height:4.5em; }`；`.col-assign { white-space: nowrap; }`；`.assign-cell { flex-direction: row; align-items:center; gap:4px; min-width:0; }`；`.assign-name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }`；`.assign-btn { flex:none; }`。
- **测试更新**：
  - 操作条选择器：`admin-p3b-functional-test.mjs`、`admin-p3c-merge-test.mjs`、`req41-home-content-admin-test.mjs`、`req42-ui-contract-test.mjs`、`_req42_probe.mjs`、`contact-page-config-test.mjs`（改为 `.a-sticky-actions .btn-save`/`.ok`）。
  - 编辑页保存/预览/草稿选择器：`admin-p2-functional-test.mjs`、`req45-admin-p2-online-test.mjs`、`product-preview-parity-test.mjs`、`product-preview-parity-online-test.mjs`、`req47-batchC-test.mjs`、`req47-batchC-online-test.mjs`、`rte-table-test.mjs`、`rte-typography-test.mjs`、`webp-upload-frontend-test.mjs`、`e2e-l3-online-test.mjs`、`upload-format-online-test.mjs`、`p5-product-editor-check.mjs`、`_probe-gallery-save.mjs` 等（优先用可见文本/role定位，必要时 `.a-sticky-actions`）。
  - FAQ 标签：`admin-menu-page-config-test.mjs`、`req45-menu-online-test.mjs` 及 README 相关断言。
  - 新增：`scripts/local-test/admin-sticky-actions-test.mjs`（逐页检查吸底条存在/按钮归属/滚动几何稳定/不遮挡）、`scripts/local-test/admin-inquiries-cells-test.mjs`（询单单元格单行/3 行省略/分配列单行/详情全文/截图）。
- **文档**：`ADMIN-DESIGN-SPEC.md` 更新 `A-PAGE-03` 与 `A-PAGE-04`（操作条位置、返回/搜索/弹窗/行内例外）；`spec/admin-ui-consistency/plan.md` 记录执行结果。

## 7. 数据与权限影响
- 数据库：**无迁移、无备份、无字段变更**；询单数据不改。
- 权限：沿用 `canEdit`/`canManage`/`canCreate` 权限与禁用条件；`faq.view` 权限码和角色数据不变，仅显示名改「FAQ页配置」；只读账号隐藏/禁用操作按钮且不渲染空操作条。
- 审计/重建：沿用现有保存/发布审计与重建触发；测试写入 settings 用快照恢复，询单表格测试用 route mock（不写入生产数据）。

## 8. 测试方案（用例矩阵）
| 用例 | 数据量/步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|
| T1 吸底操作条全量审计 | 登录后访问所有含页面级操作页（列表/配置/编辑共约 20 页） | 每页操作按钮位于 `.a-sticky-actions`；`.a-page` 有 `has-action-bar` 且操作条为 `.a-page` 直接子级；页头无主操作按钮（返回除外）；搜索区查询/重置仍在表单；无可见操作时无空操作条 | `admin-sticky-actions-test.mjs` | 无写入 |
| T2 吸底几何稳定性 | 对 NewsEdit/PageEdit/ProductEdit/HomeContent/ContactConfig 在 1440×900 与 390×844 下滚动到顶部/中部/底部；量测操作条 boundingRect 与按钮可见性 | 操作条 `left/right/width/bottom` 在滚动位置 0/50%/底部误差 ≤1px；按钮始终可点；操作条不遮挡最后一个字段/分页（底部可滚出留白 ≥操作条高度）；390 按钮换行不溢出；无 JS 错 | `admin-sticky-actions-test.mjs` | 无写入或快照恢复 |
| T3 首页配置保存 | 9 区块各改 1 字段+展会标题；点吸底条保存本区块 | 顶部 `.ok` 出现；接口/刷新回读一致；产品/展会页签操作条仍显示；重新加载在操作条；离开确认有效 | `req41-home-content-admin-test.mjs`、`admin-p3b`、`admin-p3c` | 快照恢复 settings |
| T4 Contact 配置保存 | 改字段保存、只读账号、5 分组/4 条目 | 吸底条 `.btn-save` 可用/禁用正确；`.ok`；前台回显；只读禁用；查看前台/重新加载在操作条；截图 | `contact-page-config-test.mjs` | 快照恢复 17 键 |
| T5 编辑页操作条 | 新闻/页面/产品编辑页未发布+已发布；点击保存草稿/保存并发布/预览/下线 | 返回留页头；保存类按钮在吸底条；预览/详情配置/下线可点；滚动中操作条稳定；保存回读正确 | 既有编辑页测试更新 + T2 | 测试数据恢复/清理 |
| T6 FAQ 标签 | 菜单、页标题、角色权限弹窗 | 三处均为 `FAQ页配置`；`FAQ 页配置` 0 残留；`FAQ 页文案/类别/问答` 不变 | `admin-menu-page-config-test.mjs`、`req45-menu-online-test.mjs` | 无 |
| T7 询单表格单行/3 行 | Playwright route mock 4 条询单（超长姓名/公司/邮箱/国家/产品/电话/IP/8 行 message/长负责人）+真实列表冒烟；1920/1440/390 | 普通 td `nowrap/overflow hidden/ellipsis`；`.message-text` `webkitLineClamp=3`、长消息 `scrollHeight > clientHeight` 且高度≤3 行；分配列横向单行；title 含全文；详情弹窗显示全文；sticky 列正常、无横滚/JS 错 | `admin-inquiries-cells-test.mjs` | mock 无写入；截图 `docs/admin-ref/inquiries-cells-{1440,390}.png` |
| T8 线上回归 | 部署后复跑操作条审计/滚动几何、FAQ 标签、询单只读探针、公开页回归；有临时管理员凭据时走后台保存→恢复 | 线上断言通过；无凭据项明确 SKIP；前后台配置无残留 | 更新后的 online 脚本 | 快照恢复 |

## 9. 风险评估与回滚
| 类别 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 吸底条仍随滚动位移/脱落 | 中 | 操作条错位遮挡 | 统一组件直接挂 `.a-page`；禁止负 bottom/负纵向 margin；`bottom:0` + flex 撑满；T2 滚动几何断言 |
| 吸底条遮挡底部内容/分页 | 中 | 最后字段或分页点不到 | `.a-page.has-action-bar` padding-bottom 0 + `.a-stack` 预留底边距；操作条在流末尾；T2 断言最后元素可滚动可见 |
| 大量测试依赖旧选择器 | 高 | 回归失败 | 全仓搜索 `.save-row/.footer-actions/页头保存` 并更新；新增审计脚本；本地全套复跑 |
| 390 操作条按钮多行占高 | 中 | 可视区域变小 | flex-wrap + 紧凑 padding；390 截图/几何断言；按需隐藏只读/禁用 | 
| 询单 line-clamp 破坏表格 | 低 | 列错位 | 只对内层 `.message-text` 设 `-webkit-box`，td 保持 table-cell；三视口截图 |
| FAQ 文案变更旧断言失败 | 中 | 测试失败 | 同步更新菜单/权限测试 |
| 线上管理员凭据需重新提供 | 中 | 后台写入验收受限 | 用户写临时密码文件，接口登录后使用并删除；无凭据则线上只读 + 记录 SKIP |
| 范围蔓延/误改接口 | 低 | 其他页面受影响 | 仅改前端页面/共享样式/测试；不改后端与数据库 |

- **回滚**：纯前端模板/CSS/文案与测试，`git revert` 本轮提交即可；无数据迁移/配置结构变化；线上阻断按上一 `deployed_sha` 回滚容器。

## 10. 耗时与消耗预估
约 3–3.5 小时，约 60k–90k tokens（因操作条覆盖约 20 个后台页面并同步大量测试）；超预估或范围扩展时停下重新对齐。

## 11. 验收标准（可量化）
- 吸底条：所有有页面级操作的页面根节点含 `has-action-bar`，按钮位于 `.a-sticky-actions`；返回按钮仍在页头；搜索区查询/重置/弹窗/行内操作未迁移；无可见操作时不显示空条。
- 滚动几何：1440×900 与 390×844 顶部/中部/底部滚动后操作条 `left/right/width/bottom` 误差 ≤1px，按钮可见可点，最后内容不被永久遮挡；无页面横向滚动。
- FAQ：菜单/页标题/角色权限三处均 `FAQ页配置`，相关断言 0 处 `FAQ 页配置`。
- 首页/Contact：吸底条 `.btn-save` 保存后顶部 `.ok` 出现、接口回读一致、只读禁用；`req41`、`admin-p3b`、`admin-p3c`、`contact-page-config-test` 全过。
- 询单：普通 td 单行省略；message 3 行 clamp 且长消息实际截断；分配列单行；详情全文；1920/1440/390 overflow=0、H1=1、无 JS 错；截图 `docs/admin-ref/inquiries-cells-1440.png`/`-390.png`。
- 本地 `vue-tsc --noEmit` 通过；新增及更新测试全过；CI smoke 全过；线上部署后公开页回归全过。

## 12. 上线步骤与线上验证清单
1. 本地 `npm.cmd run typecheck`、Maven `package`、新增/更新测试与 Playwright smoke；停本地 8086/5190。
2. `git add` 本轮文件 → `git commit` → `git push ssh://git@github.com/sfcoolboy/yqwiremesh.git main`，确认 `main -> main`。
3. `node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <新sha>` 直到 `completed/success`（退出码 0）。
4. 服务器执行 `cd /opt/yqmetals && git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`，确认 `deployed_sha` 为新提交。
5. 线上复跑吸底操作条审计/滚动几何、FAQ 标签、询单表格只读探针与核心公开页回归；有临时管理员密码则执行后台保存→恢复；记录 SKIP/通过明细。
6. 回写 `spec/admin-ui-consistency/plan.md`、`ADMIN-DESIGN-SPEC.md`、执行/对照文档与项目记忆，记录提交号、测试汇总、截图路径。

## 13. 执行记录（2026-12-29）
- 提交：`3ad8836`（主体）+ `8509252`（CategoryDetailConfig 面板按钮补迁入吸底条）；部署：服务器已拉取并重建 app，`deploy-state/deployed_sha=8509252aa03ffedb622ca3aa9d1b08d15cc4cccb`；Actions run#344/run#345 success。
- 实现：新增 `AdminActionBar.vue` 与 `.a-page.has-action-bar`/`.a-sticky-actions` 共享吸底样式（直接挂 `.a-page`，`position:sticky; bottom:0`，无负 bottom/负纵向 margin）；20 个后台页操作按钮迁入吸底条；编辑页旧 `.footer-actions` 已移除；FAQ 标签改「FAQ页配置」；询单表格普通 td 单行省略、`.message-text` 3 行 clamp、分配列横向单行；用户提示「右上角」改为「右下角」。
- 本地验收：`vue-tsc --noEmit` 通过；Playwright 全量 smoke 14/14；`admin-sticky-actions-test.mjs` 153/153（覆盖 21 个路由 + 4 页 ×2 视口滚动几何 left/right/width/bottom 漂移 ≤1px、底部不遮挡）；`admin-inquiries-cells-test.mjs` 32/32（mock 4 条含 8 行长消息，1920/1440/390，单行/3行省略/分配列单行/详情全文）；`req41-home-content-admin-test.mjs` 21/21；`admin-p3b-functional-test.mjs` 21/21；`admin-p3c-merge-test.mjs` 24/24；`contact-page-config-test.mjs` 23/23；`admin-menu-page-config-test.mjs` 35/35。
- 截图：`docs/admin-ref/sticky-actions-{1440,390}.png`、`docs/admin-ref/inquiries-cells-{1440,390}.png`。
- 线上：`contact-page-online-test.mjs` 51/51 通过（含后台 Contact 配置写入/回显/恢复）；线上后台一致性验收 68/68 通过（18 个后台路由吸底条结构、FAQ 标签菜单/页标题/权限、1440/390 滚动零位移、线上真实询单 16 条 + mock 长消息 3 行截断/分配列单行/title 全文、Contact 吸底 UI 保存→公开接口→前台显示→恢复）；线上配置已恢复为 `contact.direct.title=We're ready when you are.`。
- 遗留：页面级操作条已覆盖当前路由页面；`Pages.vue`/`PageEdit.vue`/`FactoryImages.vue` 为当前无路由的旧页面（前两者已顺手改齐，FactoryImages 未改）；`CategoryDetailConfig.vue` 内 Panel 级「添加工艺步骤/添加包装项/添加问答」按钮已补迁入吸底操作条（与保存配置同条）。
