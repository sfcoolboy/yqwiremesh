# 产品详情短描述支持分段（2026-12-27）

## 1. 一句话结论
产品短描述支持按 Enter 分段显示；空行保留为 12px 段间距（连续空行只留一次）；不设硬上限，仅对超过 3 段给建议提示。前台/后台预览/SEO 描述同步生效，需要上线。

## 2. 现状核查（证据）
- 字段存储：`products.description` 为 `TEXT`（`backend/src/main/resources/db/migration/V1__baseline.sql`），可保存换行。
- 后台输入：`frontend/src/views/Admin/ProductEdit.vue:34` 使用 `textarea rows=2`，值本身可含 `\n`，但未提示分段。
- 前台渲染：`frontend/src/views/Public/ProductDetail.vue:54` 单个 `<p>{{ heroDescription }}</p>`，`.short-desc` 无 `pre-line`，换行被折叠为空格（实测：多段输入只显示为一段）。
- 后台预览：`ProductEdit.vue:189` `.preview-desc` 同样折叠换行。
- SEO：`ProductDetail.vue` meta/OG 与 `frontend/src/composables/useMeta.ts` 的 Product JSON-LD 直接使用原值，含 `\n` 会进入 meta/JSON-LD。

## 3. 目标与非目标
- 目标：短描述按段显示；空行形成段间距；后台预览与前台一致；SEO 描述压平为单行；历史单行数据不变。
- 非目标：不引入富文本/HTML；不新增数据库字段；不改详情正文；不对段数强制截断。

## 4. 备选方案
| 方案 | 做法 | 好处 | 代价 | 结论 |
|---|---|---|---|---|
| A 按行解析渲染 | 拆分 `\n`，逐段 `<span class="desc-line">`，空行渲染 `.desc-gap` | 行距/空行/响应式可控；SEO 可单独压平 | 需处理连续空行与首尾空行 | 采用 |
| B 仅 CSS `white-space: pre-line` | 保留原始换行 | 改动最小 | 空行高度不可控，无法做到“连续空行只留一次” | 不采用 |
| C 富文本短描述 | Tiptap 编辑 | 表现力强 | 过重，易破坏首屏版式与 SEO | 不采用 |

## 5. 用户操作路径
- 改前：产品编辑 → 基本信息 → 短描述只能显示成一段。
- 改后：同一输入框按 Enter 分段；空行 = 段间距；保存并更新后，前台首屏按段显示；后台「预览」同步显示。
- 生效方式：本地即时；线上随自动重建 2–10 分钟（静态预渲染页）。

## 6. 文件级改动
- 新增 `frontend/src/utils/description.ts`：`parseDescription`（CRLF 归一、trim、连续空行折叠为一个 gap、去首尾 gap）、`descriptionPlainText`、`descriptionParagraphCount`。
- `frontend/src/views/Public/ProductDetail.vue`：`heroDescriptionBlocks` 逐段渲染；`heroDescription` 改为压平文本供 meta；CSS `.desc-line` / `.desc-gap(12px)`。
- `frontend/src/views/Admin/ProductEdit.vue`：textarea `rows=4` + 提示；预览逐段渲染；发布预检新增“短描述段数”（>3 段给建议，不阻断）。
- `frontend/src/composables/useMeta.ts`：Product JSON-LD `description` 使用压平文本。
- 文档：`UI-INTERACTION-SPEC.md` §3.11.2、`ADMIN-DESIGN-SPEC.md` §17.11。
- 测试：`scripts/local-test/product-desc-multiline-test.mjs`、`product-desc-l3-test.mjs`、`scripts/online-test/product-desc-multiline-online-test.mjs`。

## 7. 数据与权限影响
- 无迁移、无备份；`description` 原样存储（含换行）。
- 无新增权限点；沿用 `product.edit` 保存、`product.view` 查看。
- 历史数据：单行文本渲染结果与改前一致；空描述仍不渲染区块并回退默认 SEO 文案。

## 8. 测试用例矩阵
| # | 数据/步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|
| 1 | 3 段 + 连续空行 + CRLF | 3 个 `.desc-line`、1 个 gap、顺序正确 | product-desc-multiline-test | 删除产品 |
| 2 | 段落样式 | block、16px、行高 27.2px、gap 12px | 同上 | 同上 |
| 3 | SEO/JSON-LD | 压平单行且无换行 | 同上 | 同上 |
| 4 | 390 视口 | 无横滚、Contact 在描述下方、gap 保留 | 同上 | 同上 |
| 5 | 后台 4 段 | 出现“短描述段数 当前 4 段”建议 | 同上 | 同上 |
| 6 | 后台预览 | 3 段 + 1 gap | 同上 | 同上 |
| 7 | 空白描述（负向） | 不渲染 `.short-desc`、SEO 回退、H1=1 | 同上 | 删除产品 |
| 8 | ADMIN 真实改→存→前台→改回 | 2 段显示、恢复原值 | product-desc-l3-test | 恢复原描述 |
| 9 | SALES 越权 | 无产品菜单、编辑页被重定向 | 同上 | 删除临时账号 |
| 10 | 顶部 120px 基线 1920/1440/390 | 无横滚、H1=1、2 段 | 同上 | 截图留档 |

## 9. 风险评估与回滚
| 类别 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 多段拉高首屏、下推 CTA | 中 | 首屏视觉变化 | 3 段内限制提示；390 断言 CTA 仍可见 |
| 连续空行导致过大留白 | 低 | 版式松散 | 连续空行折叠为 1 个 12px gap；首尾空行忽略 |
| SEO 描述含换行 | 中 | 搜索摘要异常 | meta/JSON-LD 统一压平并用例断言 |
| 历史数据变化 | 低 | 单行显示 | 单行解析结果与原文一致；用例覆盖 |

回滚：前端提交 revert 即可，无数据/配置变更。

## 10. 耗时与消耗
约 3 小时、70k–90k token（含本地 L0–L3、线上验证）。

## 11. 验收标准
- 3 段输入 → 3 个段元素 + 1 个 12px 间距；空白描述 → 0 个区块。
- meta description 与 JSON-LD description 均无 `\n`。
- 后台 4 段出现建议提示且不阻断保存。
- 1920/1440/390 无横向滚动、H1=1、Contact 在描述下方。
- 本地 L1 21/21、L2 路由 84/84 + e2e 14/14、L3 14/14；线上核心用例全过且原描述恢复。

## 12. 上线步骤与线上验证
1. 本地 L0–L3 全过 → `npm run typecheck` + `vite build`。
2. 提交推送 → `check-actions.mjs <sha>` 绿色。
3. 服务器 `git pull` + `docker compose up -d --force-recreate --no-deps app` + 写入 `deployed_sha`。
4. 线上：首页 200、admin 接口 401；用真实产品临时改两段 → 客户端导航查看 → 恢复原值；SALES 临时账号越权检查后删除；390 无横滚。

## 执行结果（2026-12-27）
- 本地 L1：`product-desc-multiline-test` 21/21。
- 本地 L2：`req47-route-sweep` 84/84（26 路由 × 1920/1440/390）；e2e 14/14；`vue-tsc` 与 `vite build` 通过。
- 本地 L3：`product-desc-l3-test` 14/14（ADMIN 改→前台→改回、SALES 越权、访客列表→详情、顶部 120px 三视口截图 `docs/ours-ref/req-desc-top-*.png`）。
- 线上：`product-desc-multiline-online-test` **28/28**（临时两段→预渲染完成后客户端导航验证→恢复原 9 段；SEO/JSON-LD 压平；390；SALES 越权；原描述与临时账号均已恢复/删除）。
- 提交：`d72e476`；Actions run#309 绿色；`deployed_sha=d72e476`。
