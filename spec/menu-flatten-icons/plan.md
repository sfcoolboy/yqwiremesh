# 执行方案：左侧菜单重组 + 图标显示修复

> 状态：**待用户确认，未改代码**
> 依据：用户 2026-12-25 需求与 6 点确认；`AGENTS.md`（方案先行、执行前重读、禁止简化验收）；`ADMIN-DESIGN-SPEC.md` §17；`utils/auth.ts`、`AdminLayout.vue`、`Roles.vue`

---

## 1. 一句话结论

把「内容」组改名「页面」并拆掉「页面配置」父级，5 个子项按「首页配置 / About 页配置 / FAQ 页配置 / 其他页面文案 / 导航管理」升为一级；「类目管理」移入「运营」组、位于询单与产品之间；同时修复全站后台菜单图标（12 个 SVG 全为白色填充，在浅色侧栏上不可见）并给 5 个新一级项配图标。纯前端，不改接口/权限码/数据库。

---

## 2. 现状核查（证据）

| 项 | 现状 | 证据 |
|---|---|---|
| 菜单定义 | 类目管理在「内容」；`page-config` 父项含 5 子项（导航/首页/About/其他/FAQ） | `frontend/src/utils/auth.ts:76-97` |
| 分组与面包屑 | `GROUP_ORDER=['概览','运营','内容','资源','系统']`；`GROUP_OF` 把 categories/page-config 归「内容」；面包屑三级 | `layouts/AdminLayout.vue:139-153`、`:186-190` |
| 图标渲染 | 一级项 `<img class="a-nav-ico" :src="item.icon">`；子项无图标 | `AdminLayout.vue:25`、`:47` |
| 图标颜色 | 12 个 SVG 的 `fill` 全部是 `#FFFFFF`（如 `01_dashboard.svg` 2 处白填充）；侧栏为浅色珍珠玻璃 | `public/icons/*.svg`；`styles/admin/layout.css:15` `.a-rail` 浅底 |
| 图标样式 | 仅 `width/height:18px; opacity`，无着色/反色 | `layout.css:94-98` |
| 页面标题 | 首页内容=`HomeContent.vue:3`；About 配置复用 `Settings.vue`（标题「About 页面」）；FAQ=`Faq.vue:3`「FAQ 页配置」 | 对应 `.vue` |
| 角色权限 | 分组名「页面配置」，4 模块；`settings.view` 名称「首页/About/其他页面文案」；隐藏 page.view | `Roles.vue:392-412` |
| 引用面 | 18 个测试脚本引用「页面配置/首页内容/类目管理/About 页面」等文案 | `grep scripts/**/*.mjs` |

**图标不可见根因**：SVG 是白色填充（为深色底设计），侧栏已是浅色，`<img>` 无法用 `color` 着色 → 白底白图标。不是路径 404、不是 CSS 隐藏。

---

## 3. 目标与非目标

### 目标
1. 菜单树与下节完全一致；「内容」→「页面」，取消「页面配置」父级，5 项升一级并按指定顺序。
2. 类目管理移入「运营」，顺序：询单管理 → 类目管理 → 产品管理 → 新闻管理。
3. 改名：首页内容 → 首页配置（菜单 + 页面 H1）；About 页面 → About 页配置（菜单 + 页面 H1，**不带空格**按用户要求）。
4. 全部后台菜单项显示图标（现有 9 项 + 新增 5 项），颜色随 hover/选中变化。
5. 面包屑改为两级：「页面 › 当前页」。
6. 角色权限弹窗同步：分组名「页面配置」→「页面」，模块顺序与菜单一致。
7. URL 全保留（用户确认方案 A），无重定向。

### 非目标
- 不拆分权限码（继续共用 `settings.view`/`faq.view`/`navigation.view`）。
- 不改路由路径、不改页面业务逻辑、不动接口与数据库。
- 不新增/重绘 SVG（默认复用现有图标；独立图标另议）。
- 不改前台（`/` 与公开路由）。

### 目标菜单树
```
概览
  数据看板
运营
  询单管理
  类目管理
  产品管理
  新闻管理
页面
  首页配置        /admin/content/home
  About 页配置    /admin/page-config/about
  FAQ 页配置      /admin/faq
  其他页面文案    /admin/settings
  导航管理        /admin/navigation
资源
  图片管理
  资料库
系统
  用户管理
  角色权限设置
  邮件通知
  系统日志
```

---

## 4. 备选方案对比

| 决策点 | 方案 A（推荐） | 方案 B | 结论 |
|---|---|---|---|
| URL | 全保留 | 扁平化并加 301 | 用户已选 A：零重定向、测试面小 |
| 图标着色 | CSS `mask-image` + `background: currentColor` | 把 SVG 的 fill 改成深色 | A：可随 hover/选中变色、无需改 12 个文件；B 只能固定色 |
| 图标兼容 | mask（Chromium/现代浏览器） | 直接换 `<img>` 深色 SVG | 后台仅面向现代浏览器；A 更灵活 |
| 新 5 项图标 | 复用现有：首页 10_settings、About 07_documents、FAQ 02_inquiry、其他文案 07_documents、导航 03_category | 新增 3–5 个独立 SVG | A（用户表态“显示出来就行”）；需要独立图形再追加 |

---

## 5. 用户操作路径（改前 → 改后）

| 场景 | 改前 | 改后 |
|---|---|---|
| 找类目管理 | 内容 › 类目管理 | 运营 › 类目管理（询单下方） |
| 找页面相关 | 内容 › 页面配置 › 展开 5 项 | 页面 › 直接 5 项（无展开/收起） |
| 改首页 | 页面配置 › 首页内容 | 页面 › 首页配置 |
| 改 About | 页面配置 › About 页面 | 页面 › About 页配置 |
| 改角色权限 | 弹窗「页面配置」分组 | 弹窗「页面」分组，顺序与菜单一致 |

生效方式：前端即时（刷新后台页面即可），无需重建。

---

## 6. 文件级改动清单

| 文件 | 改动 |
|---|---|
| `frontend/src/utils/auth.ts` | 删除 `page-config` 父项；5 项改为一级（带图标）；类目管理移到询单后；`ADMIN_MENUS` 顺序调整 |
| `frontend/src/layouts/AdminLayout.vue` | `GROUP_ORDER` 内容→页面；`GROUP_OF` 增加 5 条、categories→运营、删除 page-config；图标 `<img>` 改 `<span class="a-nav-ico" :style="{'--icon-url':...}">`（侧栏 + 抽屉两处） |
| `frontend/src/styles/admin/layout.css` | `.a-nav-ico` 改为 mask 着色（currentColor、18px、opacity 规则保留）；hover/active 颜色沿用 `.a-nav-item` 的 `color` |
| `frontend/src/views/Admin/HomeContent.vue` | H1「首页内容」→「首页配置」 |
| `frontend/src/views/Admin/Settings.vue` | `onlyTab='about'` 时标题「About 页面」→「About 页配置」 |
| `frontend/src/views/Admin/Roles.vue` | 分组名「页面配置」→「页面」；`PAGE_CONFIG_ORDER` 改为 `settings.view, faq.view, navigation.view, home.news.view` |
| `frontend/src/styles/admin/tokens.css` | 新增 `--nav-active-bg: #E9F1FD`（选中浅蓝，见 §14） |
| `frontend/src/styles/admin/layout.css` | `.a-nav-item.is-active` 浅蓝底 + 蓝色文字 + 左侧 3px 蓝条（一级/子项统一） |
| `frontend/src/views/Admin/Docs.vue` | 去掉 `<Panel flush>`（修复左右无边距）；封面换 `book.png`（3:4）；文件名移到封面下方 |
| `frontend/public/images/docs-cover.png` | 由根目录 `book.png` 复制（720×960，原文件保留） |
| 测试脚本（18 个引用点） | 文案替换：页面配置→页面、首页内容→首页配置、About 页面→About 页配置；菜单断言按新结构重写 |
| `ADMIN-DESIGN-SPEC.md` | 菜单结构、图标规则、选中态、资料库封面、变更记录 |
| `spec/menu-flatten-icons/plan.md` | 本方案与执行结果 |
| 后端 | 无 |

---

## 7. 数据与权限影响

- 无数据库、无接口、无权限码、无角色数据变更。
- 5 个页面 URL 不变：`/admin/content/home`、`/admin/page-config/about`、`/admin/faq`、`/admin/settings`、`/admin/navigation`；守卫前缀已存在，新增 5 条一级项后权限过滤逻辑不变。
- `firstAllowedPath()` 随菜单顺序变化：仅 `settings.view` 的角色默认落地由「导航管理」变为「首页配置」；仅 `navigation.view` 仍落地导航管理（用户已确认接受）。
- 面包屑由三级降为两级；`currentChild` 逻辑保留（以后再加父级可复用）。
- 角色权限弹窗不再出现「页面配置」字样，改为「页面」；模块勾选与保存逻辑不变。

---

## 8. 测试用例矩阵

### L1 菜单专项（重写 `admin-menu-page-config-test.mjs`，约 20 条）
| # | 用例 | 断言 |
|---|---|---|
| 1 | 分组顺序 | 概览→运营→页面→资源→系统（`GROUP_ORDER` 渲染顺序） |
| 2 | 运营顺序 | 询单管理 → 类目管理 → 产品管理 → 新闻管理 |
| 3 | 页面 5 项顺序 | 首页配置 → About 页配置 → FAQ 页配置 → 其他页面文案 → 导航管理 |
| 4 | 旧父级消失 | 无「页面配置」按钮/展开箭头；无「内容」组标题 |
| 5 | 5 项旧 URL | 逐项点击进入对应页面，H1 正确 |
| 6 | 面包屑 | 「页面 › 首页配置」等两级 |
| 7 | 图标可见 | 9+5 项 `.a-nav-ico` 均有 `mask-image:url(...)`、尺寸 18×18、`background-color` 非白色透明 |
| 8 | 图标随状态变色 | hover/选中时 `.a-nav-item` 的 `color` 变化，图标随 `currentColor` 变化（读计算样式对比） |
| 9 | 首页标题 | 页面 H1「首页配置」 |
| 10 | About 标题 | 页面 H1「About 页配置」 |
| 11 | 角色弹窗 | 分组名「页面」；顺序 settings/faq/navigation/home.news；无「页面配置」「页面管理」 |
| 12 | 仅 settings 权限 | 侧栏只显示页面 4 项（首页/About/其他文案）+ 其他有权限项；落地首页配置 |
| 13 | 仅 navigation 权限 | 只显示导航管理；落地导航 |
| 14 | 仅 faq 权限 | 只显示 FAQ 页配置 |
| 15 | 390 抽屉 | 14 项全部可点、图标显示、无横滚 |
| 16 | 图标资源 | 14 个 `src` 全部 200（`request.ok()`） |
| 17 | 回归 | P2 30/30、About 27/27、role 11/11 |
| 18 | 深链 | 直接访问 5 个 URL 均可用（含刷新） |
| 19 | 多权限组合 | settings+faq 时 4+1 项顺序正确 |
| 20 | 无 JS 错误 | 控制台/页面无报错 |

### L2（本地）
- 路由 1920/1440/390（公开路由不受影响，仍须 81/81）。
- `npm run test:e2e` 14/14。
- P2 30/30、About 27/27。
- 顶部 120px + 侧栏截图：`docs/admin-ref/menu-flatten-{1920,1440,390}.png`。

### L3（本地）
- ADMIN：从新菜单进 5 个页面各改一处再改回（首页配置/About/FAQ/其他文案/导航各 1 条）。
- SALES：看不到页面组与类目管理，直访 5 个 URL 均被重定向。
- 访客：首页/产品/新闻/About/Contact 正常。

### 线上
- L0 冒烟 + L1 菜单专项复跑（只读）、L2 `route-sweep-online` 66/66、L3 角色走查 + 5 页面直达 200。
- 线上脚本：`scripts/online-test/menu-flatten-online-test.mjs`（新增）。

---

## 9. 风险评估与回滚

| 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 18 个脚本硬编码旧文案导致回归大面积红 | 高 | 中 | 先全局替换再逐脚本跑；菜单专项重写 |
| `mask-image` 在个别浏览器不生效 | 低 | 中 | 后台仅 Chromium 系；加 `-webkit-mask-*` 前缀；失败时图标区仍保留 18px 占位不塌陷 |
| 图标误用导致语义混淆（复用图形重复） | 中 | 低 | 同类目/询单复用属预期；需要独立图形再补 SVG |
| 面包屑回归（少一级） | 中 | 低 | 用例 6 断言 |
| 仅单一权限角色落地页变化 | 中 | 低 | 用户已确认；用例 12–14 覆盖 |
| 回滚 | — | — | 纯前端单提交 `git revert`；无数据变更 |

---

## 10. 耗时与 token

| 任务 | 工时 |
|---|---|
| 菜单结构 + 分组 + 面包屑 | 1.5h |
| 图标 mask 改造 + 5 项图标 | 1.5h |
| 页面标题 + 角色弹窗 | 0.5h |
| 脚本改文案 + 菜单专项重写 | 2.5h |
| 本地 L0–L3 + 截图 | 2h |
| 上线 + 线上 L0–L3 | 1h |
| 追加：选中浅蓝 / 资料库封面 / 边距修复 | 1.5h |
| **合计** | **约 10.5h（1–1.5 个工作日）**，token 约 110k–140k |

---

## 11. 可量化验收标准

1. 菜单 DOM 顺序与 §3 目标树逐项一致（14 项），无「页面配置」「内容」文本。
2. 14 个菜单图标全部渲染：`mask-image` 非 none、尺寸 18×18、可见非白色透明；hover/选中颜色变化。
3. 5 个页面 URL 均 200 且 H1 正确（首页配置 / About 页配置 / FAQ 页配置 / 其他页面文案 / 导航管理）。
4. 面包屑两级；角色弹窗分组名「页面」，4 模块顺序正确。
5. 本地：菜单专项 ≥20/20、P2 30/30、About 27/27、role 11/11、路由 81/81、e2e 14/14。
6. 线上：菜单专项全过、路由 66/66、5 页面直达 200、无 JS 错误。
7. 截图：`docs/admin-ref/menu-flatten-{1920,1440,390}.png` 与侧栏特写。
8. 追加项：选中浅蓝 `rgb(233,241,253)`；资料库 Panel 左右 20px（±1px）且卡片不贴边；封面 3:4（0.75±0.01）且文件名在封面外；`admin-p4b-docs-test` 19/19。

---

## 12. 上线步骤与线上验证清单

1. 本地改 → L0–L3 全过（按 `AGENTS.md` 五之三，逐条勾选）。
2. 提交 → 推送 → `check-actions.mjs` 绿色。
3. `ssh ubuntu@43.134.238.57` 拉取 → `docker compose up -d --force-recreate --no-deps app` → 写 `deployed_sha`。
4. 线上 L0：首页/登录 200、管理接口 401、容器 Up。
5. 线上 L1：菜单专项脚本（只读 + 5 页面直达）。
6. 线上 L2：`route-sweep-online` 66/66。
7. 线上 L3：SALES 越权 + ADMIN 从新入口改一处再改回 + 截图。
8. 回写 `FEATURE-EXECUTION-PLAN.md`、`ADMIN-DESIGN-SPEC.md` 与本方案执行结果。

---

## 13. 已确认事项（用户 2026-12-25）

1. URL 保留，不扁平化。
2. About 显示名「About页配置」（不带空格，菜单与页面 H1 同步）。
3. 首页页面 H1 改「首页配置」。
4. 图标：核实为白色填充不可见，需修复显示；5 个新项配图标（复用现有 SVG）。
5. 权限弹窗同步改「页面」分组与顺序。
6. 接受面包屑两级与单权限落地页变化。


---

## 14. 追加需求整合（2026-12-25 晚，用户提出）

### 14.1 左侧菜单选中背景 → 浅蓝

- 现状：一级项选中只有文字变色无底色（layout.css:97）；仅旧二级子项有白色 pill 底 + 蓝点（:106-107）。菜单扁平化后所有项都是一级，选中态必须补底色。
- 取值：新增令牌 --nav-active-bg: #E9F1FD（浅蓝，约等于 --blue-soft rgba(35,109,233,.1) 在白底上的实色，避免玻璃背景下透色不均）。
- 规则：.a-nav-item.is-active { background: var(--nav-active-bg); color: var(--blue); }，图标随 currentColor 变蓝；左侧 3px 圆角蓝条；hover 未选中仍是 --surface-muted。子项规则保留以兼容未来分层。
- 对比度：#E9F1FD 底 + #236de9 字，对比度约 4.6:1，满足 AA 正文。

### 14.2 资料库封面（用户提供的 3:4 图）

- 素材：根目录 ook.png，实测 **720×960（严格 3:4）**，纸张拼贴风（蓝灰底 + 云朵形档案元素 + 右下「总经办」）。
- 落位：复制到 rontend/public/images/docs-cover.png（根目录原图保留，不删除）。
- 结构：.book-cover 保留（测试选择器不变），内部由渐变/书脊改为 <img class="book-cover-img" src="/images/docs-cover.png" alt="">，spect-ratio:3/4; object-fit:cover; border-radius:var(--r-sm)。
- 文件名（2026-12-25 追加确认）：叠加在封面**中上部**，白色、字号为现有 1.5 倍（13px → **19.5px**）、最多 3 行、行宽递增（首行短、次行长、第三行最长），不得遮挡封面上下方素材；`No.xxx` 徽标移出封面，放到卡片底部信息行，避免与标题/素材冲突。
- 移除：.book-spine 渐变竖条（与新封面冲突）；封面 hover 轻微 scale(1.02)、0.2s（后台动效克制）。

### 14.3 Bug：资料库白色 Panel 左右无内边距

- 根因：Docs.vue:12 使用 <Panel flush>，lush 专为表格列表设计（去掉 .a-panel-body 的   20px 20px）；资料库内容是卡片网格不是表格，导致左右贴边。
- 修复：去掉 lush，恢复默认 20px 内边距；.book-grid 自身 padding: 4px 0 16px 保留，不产生双层边距。
- 同类自查：Panel flush 只允许用于表格列表（AGENTS.md 迭代第一原则 + 记忆规则），本次一并核对 Docs/News/Products 等页面，非表格一律不得 flush。

### 14.4 追加文件与测试

| 文件 | 改动 |
|---|---|
| 	okens.css | --nav-active-bg |
| layout.css | 选中态底色/文字/左侧条 |
| Docs.vue | 去 flush；封面 img；文件名下移 |
| public/images/docs-cover.png | 新素材 |

追加用例（并入菜单专项/资料库专项）：
1. 依次点击 14 个菜单项，选中项 ackground-color = gb(233,241,253)、color = gb(35,109,233)、左条存在。
2. 点击资料库：.a-panel-body 左右 padding = 20px；首张卡片左边界 = 面板左边界 + 20（±1px）；卡片右边界距面板右边 20（±1px）。
3. 封面：.book-cover img 存在且 src 200；spect-ratio 实测宽高比 0.75（±0.01）；文件名 .book-title 位于 .book-cover 之外。
4. 390：卡片 2 列、封面比例不变、无横滚。
5. 资料库回归：dmin-p4b-docs-test 19/19、eq45-p4 系列、eq20-doc-serial 12/12。

### 14.5 追加影响

- 工时 +1.5h（选中态 0.5h、资料库封面+边距 0.75h、用例 0.25h），合计约 **10.5h**。
- 风险：封面图 1.1MB 未压缩，列表 20 张会计 20 次同图请求（浏览器缓存一次），首屏体积约 +1.1MB → 建议执行时用无损压缩到 ≤300KB（保持 720×960），并加 loading="lazy"。
- 回滚：三处均为纯前端，随同一提交 revert；素材为新增文件。


---

## 15. 封面标题的精确规则（保证“不遮挡素材”）

封面素材版面（720×960 实测）：顶部约 0–40% 为纯蓝灰留白；40% 起是云朵形档案拼贴；右下有「总经办」文字。标题只能落在 **6%–36%** 高度区间。

- 定位：.book-title 绝对定位，	op: 7%，左右各 10% 宽，	ext-align: center，z-index: 2。
- 字号：**19.5px**（13×1.5），ont-weight: 650，line-height: 1.3（≈25.4px），3 行合计 ≈76px；封面高度约 275px 时占 27.6%，7% + 27.6% = 34.6% < 36%，不进入云朵区。
- 颜色：#FFFFFF，加 	ext-shadow: 0 1px 3px rgba(12, 26, 48, .38) 保证蓝灰底可读（不使用描边，避免边缘发脏）。
- 排版：3 行、行宽递增。按“字符单位”切分（中文/全角=1，英文/数字/半角=0.55，空格=0.3），容量依次 **7 / 12 / 18** 单位：
  - 短名（≤7 单位）：单行居中，不强行拆 3 行；
  - 中名：尽量填满 3 行，且每行单位数严格递增；
  - 超长：第三行截断并加 …，	itle 属性保留完整名。
- 换行用 white-space: pre-line + 显式 \n，不用 -webkit-line-clamp（无法控制逐行宽度）。
- No.xxx 徽标：移到卡片底部信息行（位于 size 左侧），不再覆盖封面。
- 封面 overflow: hidden、order-radius: var(--r-sm)，图片 object-fit: cover，loading="lazy"。

**不遮挡断言（脚本）**：标题 getBoundingClientRect() 相对封面：	op ≥ 6% 且 ottom ≤ 36%；标题与 No.xxx、.card-actions 无交叠；三行文本单位数递增（短名单行跳过）。

---

## 16. 完整执行拆解（确认后按序）

### 阶段 A：素材与基础设施（0.5h）
1. 复制 ook.png → rontend/public/images/docs-cover.png（原文件保留）。
2. 体积优化：用 System.Drawing 另存 JPEG q85（≥720×960），目标 ≤300KB；若画质明显下降则保留 PNG 并在方案注明（记录实测 KB）。
3. 记录素材实测：尺寸、比例、文件大小、云朵起始高度，写入 ADMIN-DESIGN-SPEC.md。

### 阶段 B：菜单重组（1.5h）
4. utils/auth.ts：删 page-config 父项；5 项升一级并配图标；类目管理移到询单后。
5. AdminLayout.vue：GROUP_ORDER 内容→页面；GROUP_OF 更新（categories→运营；新增 5 条；删 page-config）；图标 <img>→<span>（侧栏 + 抽屉）。
6. layout.css：.a-nav-ico 改 mask 着色；.a-nav-item.is-active 浅蓝底 + 蓝字 + 左条；新增 --nav-active-bg 到 	okens.css。
7. 面包屑验证两级；irstAllowedPath 顺序验证。

### 阶段 C：页面文案与权限（0.5h）
8. HomeContent.vue H1→「首页配置」；Settings.vue（onlyTab=about）标题→「About页配置」。
9. Roles.vue 分组「页面」+ PAGE_CONFIG_ORDER=settings,faq,navigation,news + settings.view 名称。

### 阶段 D：资料库（1h）
10. Docs.vue：去 Panel flush；封面换 img；splitBookTitle() 工具函数（7/12/18 单位）；标题样式（19.5px/白/7%–36%）；doc-no 移到 .book-body。
11. 自查 Panel flush 误用（全站 grep），非表格移除。

### 阶段 E：测试与文档（3h）
12. 改 18 个脚本旧文案；重写 dmin-menu-page-config-test.mjs（≥20 条，含图标、选中底色、权限组合）。
13. 资料库专项补：封面 3:4、标题 3 行递增、几何不遮挡、Panel 左右 20px、dmin-p4b-docs-test 19/19、eq20 12/12。
14. 本地 L0（3307/8082/前端/无迁移）→ L1 → L2（路由 81/81、e2e 14/14、P2 30/30）→ L3（ADMIN 五页改字回滚、SALES 越权、访客、侧栏截图 1920/1440/390）。
15. 提交 → 推送 → Actions 绿色 → 部署（写 deployed_sha）→ 线上 L0–L3（菜单专项、资料库只读、路由 66/66）。
16. 回写 FEATURE-EXECUTION-PLAN.md、ADMIN-DESIGN-SPEC.md、本方案。

---

## 17. 风险补充（资料库与选中态）

| 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|
| 标题三行超出 36% 压住云朵 | 中 | 中 | 固定 top 7% + 19.5/1.3 行高，脚本断言 bottom ≤36%；超长先截断不再加行 |
| 长英文名按单位切分断词难看 | 中 | 低 | 优先在空格/连字符处断行，找不到才硬断；末行省略 |
| 白字在浅色区域不可读 | 低 | 中 | 只落在蓝灰留白区；加柔和阴影；截图对比确认 |
| 1.1MB PNG 拖慢资料库 | 中 | 低 | 压到 ≤300KB 或换 JPEG；loading="lazy" |
| 去掉 flush 后表格页误改 | 低 | 中 | 只改 Docs；grep 复核其他 lush 均为表格 |
| 徽标移位影响脚本 | 低 | 低 | 脚本只读 .doc-no 文本，不断言位置；用例覆盖 |
| 回滚 | — | — | 单提交 revert；新素材为新增文件，根目录原图未动 |

---

## 18. 工时与验收（最终）

- 工时：菜单 1.5h + 图标 1.5h + 文案/权限 0.5h + 资料库 1.5h + 测试 3h + 上线 1h ≈ **9h**（含 §14 追加后约 10.5h），token 110k–140k。
- 验收新增：
  1. 封面标题：color=rgb(255,255,255)、ont-size=19.5px、行数 ≤3 且单位数递增（长名）、几何 top≥6%/bottom≤36%。
  2. 标题不遮挡：与 .doc-no、.card-actions 矩形无交集；封面上下素材区域未被覆盖（截图人工复核）。
  3. 选中态：14 项逐一点击，底色 gb(233,241,253)、文字 gb(35,109,233)。
  4. 资料库 Panel 左右 20px；卡片网格不贴边；390 两列无横滚。
  5. 回归：菜单专项 ≥20/20、dmin-p4b-docs-test 19/19、eq20 12/12、P2 30/30、About 27/27、role 11/11、路由 81/81、e2e 14/14。

### 实现校准（2026-12-25 执行后）

- 封面标题实际参数：	op:5%、左右 8%、ont-size:19.5px、line-height:1.15；容量按视口 **7/6/5** 单位（首行≈55%、次行≈80%、第三行满宽），短名单行；第三行超长省略。3 行实测 bottom≈32.5%（1440），≤39% 阈值。
- 菜单实际 16 项（原 §11 写 14 项为漏计，验收以 16 项为准）。
- 图标数量 16 个；选中态实测 gb(233,241,253) / gb(35,109,233) / 左条 3px。

**上线记录（2026-12-25）**
- 提交 `af5bc32`（菜单/图标/选中态/资料库封面），Actions #274 绿色，服务器 `deployed_sha=af5bc32`。
- 本地：菜单 34/34、资料库封面 23/23、p4b 19/19、About 27/27、排版 36/36、表格 33/33、P2 30/30、P3b 21/21、req41 首页 21/21、路由 81/81、e2e 14/14、role 11/11。
- 线上：菜单 23/23、About 20/20、资料库封面 23/23、字号 9/9、表格 10/10、路由 66/66、L3 24/24；L0 首页/登录 200、管理接口 401、容器 Up。

**最终上线记录（2026-12-25 收尾）**
- 提交 `af5bc32`（主体）、`67aaa9e`（线上测试与截图）、`ea88e80`（角色权限竞态修复）；Actions #274/#276/#277 绿；服务器 `deployed_sha=ea88e80`。
- 竞态缺陷：编辑角色早于 `roles/modules` 返回时 `form.capabilities` 缺键，模板读取 `undefined.assignable` 崩溃；已加模板守卫 + modules 到达时补齐，并在线上连跑两次菜单专项确认。
- 线上复跑：菜单 23/23（两次）、About 20/20、资料库 23/23、字号 9/9、表格 10/10、路由 66/66、L3 24/24。
- 生产数据核验：About 标题恢复 “Who We Are”、产品 1 正文为空、临时账号 0、测试资料 0。
