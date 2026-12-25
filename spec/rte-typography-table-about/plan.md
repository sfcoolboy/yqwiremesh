# 执行方案：富文本字号规范 / 表格增强 / About 单页配置

> 状态：**待用户确认，未改业务代码**
> 提出日期：2026-12-25
> 依据：用户 2026-12-25 需求 + `AGENTS.md`（方案先行、易用/实用原则、竞品取样规则）+ `FEATURE-EXECUTION-PLAN.md` + `UI-INTERACTION-SPEC.md` §3.11.1 + `ADMIN-DESIGN-SPEC.md` §17.1

---

## 1. 一句话结论

分三批交付：① 富文本字号按竞品产品详情页实测重排（正文 16、H1 32、H2 24、H3 18、H4 16，字重 700），并给编辑器加 12–40px 字号下拉；② 表格支持列宽拖动、行高拖动+数值输入、单元格/行/列/整表背景、Shift 框选与合并；③ 后台取消“页面管理”，把 About 文案并入「页面配置 › About 页面」，公司数据只读、主图跳图片管理。全部为前端改动，无数据库迁移、无权限码变更。

---

## 2. 现状核查（证据到文件:行号 / 实测值）

### 2.1 富文本与字号

| 项 | 现状 | 证据 |
|---|---|---|
| 前台正文 | 正文 18px；仅定义 h2 20 / h3 18；无 h1、h4 | `frontend/src/style.css:423-432` |
| 编辑器正文 | 14px，h1 28 / h2 23 / h3 19 / h4 16（与前台不一致） | `components/Admin/RichTextEditor.vue:277-280` |
| 字号控制 | 只有标题下拉（p/h1–h4），**无字号下拉** | `RichTextEditor.vue:5`、`:190-195` |
| 富文本使用面 | 产品详情描述、新闻详情、自定义页 | `Public/ProductDetail.vue:86`、`NewsDetail.vue:26`、`CustomPage.vue:14` |
| 存储 | `contentHtml` 存 HTML 字符串，无迁移 | `ProductEdit.vue` / `PageEdit.vue` / `NewsEdit.vue` |
| 渲染净化 | DOMPurify（浏览器）+ 手写正则兜底（SSR） | `utils/sanitize.ts` |

**竞品实测（本次新测，2026-12-25）**

- 页面：`https://www.slocable.com.cn/crimp-free-connector-solar-connector-product/`、`.../slocable-20kw30kw40kw-on-wall-dc-ev-charger-product/`
- 视口：1920 / 1440 / 390，三档完全一致
- 脚本：`scripts/online-test/competitor-product-typography.mjs`
- 结果：`docs/competitor-ref/slocable-product-typography-measured-*.json`
- 截图：`docs/competitor-ref/slocable-product-typography-{1920,1440,390}.png`

| 元素 | 竞品实测 | 说明 |
|---|---|---|
| 正文 `p` | **16px / 400**，margin 16/16 | 稳定 |
| `li` / `td` / `a` | **16px / 400** | 列表 221 条、表格 47 格均一致 |
| `h1` | **32px / 700** | 1 处（页面标题） |
| `h2` | **24px / 700** | 9 处 |
| `h3` | **18.72px / 700** | 6 处（浏览器默认 1.17em） |
| `h4`–`h6` | 未出现 | 无样本 |
| `strong` | 未单独出现 | 无样本 |

**关键发现**：竞品详情正文容器 `.fl-rich-text` **没有任何排版样式**（body 与正文均为 `Times New Roman`、链接为浏览器默认 `rgb(0,0,238)`、表格 `border: 1px outset`），即字号层级来自浏览器默认（32/24/18.72/16）。因此本方案**只取字号与字重**，字体族、链接颜色、表格边框、行高（normal≈1.15）不照抄，按我方规范执行并在偏差表登记（见 §3.3）。

### 2.2 表格

| 项 | 现状 | 证据 |
|---|---|---|
| 表格扩展 | `TableKit.configure({ table: { resizable: false } })` → **列宽不可拖** | `RichTextEditor.vue:144` |
| 列宽序列化 | Tiptap 3.35.3 把列宽写成 `data-colwidth="a,b"`（浏览器不识别） | `@tiptap/extension-table` `dist/index.js:256` |
| 行高 | `TableRow` 类型只有 `HTMLAttributes`，**无 rowHeight** | `@tiptap/extension-table/dist/row/index.d.ts` |
| 单元格背景 | 无 | — |
| 合并/拆分 | 已有 `mergeCells` / `splitCell` 按钮 | `RichTextEditor.vue:69-70` |
| 多选 | `prosemirror-tables` 原生支持 Shift+点击扩选、跨单元格拖选（`CellSelection`） | `prosemirror-tables/dist/index.js:2209-2240` |
| 前台表格样式 | 14px、1px 边框、无背景/尺寸 | `style.css:431-432` |

### 2.3 About 页面

| 项 | 现状 | 证据 |
|---|---|---|
| 菜单 | 顶级「页面管理」`/admin/pages`；「页面配置」含 导航/首页内容/其他页面文案/FAQ | `utils/auth.ts` `ADMIN_MENUS`；`AdminLayout.vue:146` |
| 路由 | `/admin/pages`、`pages/new`、`pages/:id` + 守卫前缀 | `router/index.ts:12,54-56` |
| About 文案 | 在「其他页面文案」`about` 页签：`seo.about.*` + 30 条 `about.*` | `Settings.vue:372-428` |
| About 前台 | 读 `settings` + `page_heroes('about')`，静态结构 | `Public/About.vue:147-176` |
| 公司数据 | `company.*` 在「全局」页签（不属于 About 页签） | `Settings.vue:196-219` |
| About 主图 | 图片管理「页面主图」含 `about` 选项 | `ImageManager.vue:176` |
| 自定义页 | `custom_page` 表 + `/api/admin/pages` CRUD + 公开 `/about/:slug` + sitemap/prerender 收录 | `PageController.java`、`SitemapController.java:75-77`、`frontend/scripts/prerender.mjs:135-137` |
| 线上数据 | 仅测试残留 1 条（`REQ45-P2 页面 77610`） | 既有核查记录 |
| 权限 | `page.view` / `page.manage` 仍在使用（接口级） | `PageController.java:13,28,36,44` |

---

## 3. 目标与非目标

### 3.1 目标

**批次 1｜字号**
1. 前台 `.yq-prose` 与后台编辑器共用一套字号层级（正文 16 / H1 32 / H2 24 / H3 18 / H4 16，标题 700）。
2. 编辑器新增字号下拉 12–40px，默认 16，可用“清除格式”复位；保存为 `span style="font-size:Npx"`。
3. 表格内文字、列表、链接统一 16px；富文本内表格与正文同字号。

**批次 2｜表格**
4. 列宽可拖动（Tiptap 原生手柄），保存后前台按保存宽度渲染。
5. 行高可拖动（自研行边界手柄），并可在工具栏输入数值（24–800px）。
6. 单元格背景色支持 4 个作用域：单元格 / 整行 / 整列 / 整表，可清除。
7. 同一表格内 Shift 点击或拖拽框选多单元格后，可批量设背景、可合并。
8. 合并/拆分按钮补状态与右键菜单；插入/删除行列、删除表格保留。
9. 前台渲染安全保留背景/宽度/高度，≤600 视口表格横向滚动不撑破页面。

**批次 3｜About**
10. 删除顶级「页面管理」菜单与后台路由；保留表、接口、公开路由与 sitemap（历史兼容）。
11. 「页面配置」新增 `About 页面`，承载全部 `about.*` / `seo.about.*` 文案；从「其他页面文案」移除，杜绝双入口。
12. About 页面内提供：公司数据只读摘要 + 跳转「其他页面文案 › 全局」；主图入口跳转「图片管理 › 页面主图」。
13. 权限展示层收口：角色权限弹窗隐藏已停用的「页面管理」，`settings.view/edit` 展示名覆盖 About。

### 3.2 非目标（本批不做）

- 不按竞品改字体族、链接颜色、表格边框样式（竞品此处为无样式默认值，属缺陷）。
- 不做行/列拖拽换位、表格排序、公式、单元格内换行符扩展。
- 不做跨表格批量选背景（用户已确认表述有误，取消）。
- About 不加 GEO 区块（用户确认本批不加）；不做富文本正文（保持现有静态结构）。
- 不改权限码、不迁移角色数据、不删表、不改公开 URL。
- 不删除 `Pages.vue` / `PageEdit.vue` 文件（仅解除路由与菜单引用）。

---

## 4. 备选方案对比

| 决策点 | 方案 A（推荐） | 方案 B | 结论 |
|---|---|---|---|
| 字号取值 | 严格按竞品：16 / 32 / 24 / **18.72** / 16 | 取整：16 / 32 / 24 / **18** / 16 | 推荐 B：18.72 为浏览器 1.17em 的副产物，18px 渲染更干净且视觉差 0.72px；若要求“像素级一致”则用 A。默认按 B 执行，偏差登记。 |
| 列宽持久化 | 单元格同时输出 `data-colwidth` + 内联 `style="width:Npx"` | 前台渲染前用 JS 把 `data-colwidth` 转成 `<col>` 宽度 | 推荐 A：HTML 自描述，SSR/预渲染/邮件复制都一致，无需运行时改写。 |
| 行高实现 | 自研行边界拖动手柄 + 工具栏数值输入 | 只做数值输入 | 用户已确认“两者都做”，按 A。 |
| 背景实现 | 扩展 TableCell/TableHeader 的 `backgroundColor` 属性 | 用 Highlight 标记包裹单元格内容 | 推荐 A：语义正确、可整行整列遍历、前台样式可控；B 无法表示整表。 |
| About 复用 | `Settings.vue` 增加 `onlyTab` 属性，同组件两处挂载 | 新建 `AboutSettings.vue` 复制模板 | 推荐 A：零模板重复，保存逻辑只加一层“只提交本页字段”过滤；B 会产生 60+ 行重复。 |
| 自定义页处理 | 前端摘除入口，接口/表/公开路由保留 | 连表与接口一起删 | 推荐 A：零数据风险，历史 URL 与 sitemap 不受影响。 |

---

## 5. 用户操作路径（改前 → 改后）

| 场景 | 改前 | 改后 |
|---|---|---|
| 调正文字号 | 只能选 标题1–4 或正文，字号固定 | 产品/新闻/页面/FAQ 编辑页工具栏出现「字号」下拉：默认 16，可选 12–40；选中文字即时生效；「清除格式」回 16 |
| 调列宽 | 拖动无效 | 鼠标移到列边框出现竖线手柄，拖动即时改变；提供「平均列宽 / 重置列宽」 |
| 调行高 | 无法设置 | ① 鼠标移到行下边界出现横向手柄，上下拖动；② 工具栏「行高」输入数值回车生效 |
| 设单元格背景 | 无 | 工具栏「表格背景」色板 + 作用域（单元格/整行/整列/整表）+「清除背景」；也可右键单元格打开同一菜单 |
| 多选后批量操作 | 只能单格 | Shift+点击另一单元格 → 框选区域高亮；此时设背景/合并按整片生效 |
| 维护 About 文案 | 页面配置 › 其他页面文案 › About 页文案（8 个页签中的一个） | 页面配置 › **About 页面**（唯一入口），含 SEO + 公司介绍/优势/能力/工厂/表单文案 |
| 改公司产能等 | 其他页面文案 › 全局 › 公司信息（GEO） | About 页面只读展示 + 按钮「前往公司信息」跳 `/admin/settings?tab=global` |
| 换 About 主图 | 图片管理 › 页面主图（需自行找） | About 页面按钮「更换主图」跳 `/admin/image-manager?tab=hero`（页面主图页签） |
| 管理 About 子页 | 页面管理 › 新建/编辑/删除 | 入口消失；已有 URL 仍可访问（历史兼容） |

---

## 6. 文件级改动清单

### 批次 1（字号）

| 文件 | 改动 |
|---|---|
| `frontend/src/style.css` | `.yq-prose` 正文 16/1.75；补 h1 32/700、h4 16/700；h2 24、h3 18；表格/列表/链接 16；p 间距 16 |
| `frontend/src/components/Admin/RichTextEditor.vue` | 正文 16px；标题尺寸与前台一致；新增 `FontSize` 扩展（基于 TextStyle，输出 span style font-size，校验 12–40 整数 px）；工具栏字号下拉（默认 16、含“默认”项）；`unsetAllMarks`/清格式同步复位字号 |
| 新增 `frontend/src/components/Admin/RichTextEditorFontSize.ts`（或同文件内定义） | FontSize mark 扩展：parse `<span style=font-size>`、render 仅输出 font-size |
| `frontend/src/utils/sanitize.ts` | style 白名单化：只保留 `font-size`（12–40px）等允许属性（本批先加 font-size，批次 2 扩展） |
| `UI-INTERACTION-SPEC.md` §3.11.1 | 更新为本次实测（含 18.72 原始值与取整说明、偏差表） |
| `ADMIN-DESIGN-SPEC.md` §17.1 | 编辑器字号下拉、默认 16、范围 12–40 |

### 批次 2（表格）

| 文件 | 改动 |
|---|---|
| `RichTextEditor.vue` | `TableKit` 开 `resizable: true`（`handleWidth: 6`、`cellMinWidth: 60`、`lastColumnResizable: false`）；扩展 `TableCell`/`TableHeader`（`backgroundColor`、列宽输出内联 width）；扩展 `TableRow`（`rowHeight`）；新增命令 `setCellBackground(scope,color)`、`clearCellBackground`、`setRowHeight`、`resetColumnWidths`；工具栏/右键菜单与状态；行高拖动手柄（ProseMirror 插件：行下边界 mousedown → 拖动 → 更新 rowHeight） |
| 新增 `frontend/src/components/Admin/table-utils.ts` | `TableMap`/`cellsInRect` 遍历（整行/整列/整表）、颜色校验、行高钳制（24–800） |
| `frontend/src/style.css` | `.yq-prose` 表头背景、单元格背景、宽度/高度沿用内联；`table-layout` 兼容；≤600 横向滚动容器 |
| `frontend/src/utils/sanitize.ts` | style 白名单扩展：`background-color`/`width`/`height`/`text-align`，值校验（颜色、px、枚举），拒绝 `url(`、`expression`、`position`；SSR 正则兜底同步 |
| `ADMIN-DESIGN-SPEC.md` §17.2（新增） | 表格工具栏与交互口径、色板、手柄尺寸、右键菜单项 |
| 无后端改动 | `contentHtml` 原字段存储 |

### 批次 3（About）

| 文件 | 改动 |
|---|---|
| `frontend/src/utils/auth.ts` | 删除 `/admin/pages` 顶级项；`/admin/page-config` children 增加 `About 页面` → `/admin/page-config/about`（权限 `settings.view`，排在导航/首页内容之后） |
| `frontend/src/router/index.ts` | 删除 `/admin/pages` 守卫前缀与 `pages`/`pages/new`/`pages/:id` 三条路由；新增 `page-config/about` 路由（`props: { onlyTab: 'about' }`） |
| `frontend/src/views/Admin/Settings.vue` | 增加 `onlyTab` 属性：页签仅保留指定项、标题/描述随之切换、`save()` 只提交本页签字段；`tabs` 中移除 `about` 页签；`UNUSED_KEYS` 清理 About 相关键；支持 `?tab=` 直达 |
| `frontend/src/views/Admin/AboutSettings` 部分（同文件内条件块） | About 页专属：只读公司数据卡（`company.annual.capacity`/`factory.area`/`certifications`/`products`）+「前往公司信息」；「更换主图」按钮；「查看前台 About」链接 |
| `frontend/src/views/Admin/Roles.vue` | `PAGE_CONFIG_LABELS['settings.view']` 改为「首页/About/其他页面文案」；权限弹窗与只读弹窗过滤 `page.view` 分组（已停用，仅保留接口） |
| `AdminLayout.vue` | `GROUP_OF` 无需改（`/admin/page-config` 已在内容组）；面包屑自动三级 |
| `ADMIN-DESIGN-SPEC.md` | 菜单结构、About 页面入口、变更记录 |
| 后端 | 无（`PageController`、`CustomPageService`、sitemap、prerender 全部保留） |

---

## 7. 数据与权限影响

| 项 | 影响 |
|---|---|
| 数据库 | **无迁移**（字号/表格都在 `contentHtml` 内；About 仍写 `app_setting` 同键） |
| 历史内容兼容 | 旧表格无宽度/高度/背景 → 按浏览器默认渲染；旧正文 18px 内容在 16px 基准下按新规范显示（无数据改写） |
| 权限码 | `page.view`/`page.manage` 保留（接口仍校验），仅前端不再展示入口与权限分组 |
| 角色数据 | 不变；持有 `page.view` 的角色侧栏不再出现页面管理，`firstAllowedPath()` 回退到第一个有权限菜单 |
| 自定义页数据 | 1 条测试残留：**先导出备份**（`adminList` 结果落盘到 `backup/`），经用户确认后再删除；未确认则保留 |
| 审计日志 | 无新增写接口；About 文案保存沿用 `SettingController` 既有重建记录；表格/字号属内容字段，保存走既有产品/新闻/页面更新接口（已有审计） |
| 预渲染 | About 文案键不变 → 预渲染输出不变；自定义页仍由 `prerender.mjs`/sitemap 收录，仅后台不可见 |
| 前台 URL | 全部不变 |

---

## 8. 测试用例矩阵

### 8.1 批次 1（`scripts/local-test/rte-typography-test.mjs`，约 14 条）

| # | 用例 | 断言 |
|---|---|---|
| 1 | 产品详情正文 | 计算样式 `font-size:16px`、`line-height:28px`（1.75） |
| 2 | h1/h2/h3/h4 | 32/24/18/16，`font-weight:700` |
| 3 | 新闻详情 / CustomPage | 同批次同值（3 处页面各 1 条） |
| 4 | 编辑器默认字号 | `.rte-prosemirror` 计算样式 16px |
| 5 | 字号下拉范围 | 选项 12–40 且默认 16 |
| 6 | 设 20px | 选中段落 → 下拉 20 → HTML 含 `font-size:20px` → 保存 → 前台计算 20px |
| 7 | 非法字号 | 源码模式写入 `font-size:999px` → 保存后前台被钳制为 16px 或剔除 |
| 8 | 清除格式 | 字号复位 16、加粗/颜色清除 |
| 9 | 源码模式往返 | 设字号 → 源码 → 返回可视化，值不丢 |
| 10 | 表格内文字 | 16px |
| 11 | 三视口 | 1920/1440/390 字号一致 |
| 12 | 预渲染 | 构建产物 HTML 中 `.yq-prose` 存在且 H1 唯一 |
| 13 | 回归 | `admin-editor-ui-test` 20/20、P2 31/31 |
| 14 | 负向 | 空内容保存、仅图片内容保存不报错 |

### 8.2 批次 2（`scripts/local-test/rte-table-test.mjs`，约 20 条）

| # | 用例 | 断言 |
|---|---|---|
| 1 | 插入 3×3 | 3 行 3 列 + 表头 |
| 2 | 列宽拖动 | 拖第 1 列 +80px → HTML 含 `data-colwidth` 且首格 `style` 宽度 +80 → 前台计算宽度 +80（±2px） |
| 3 | 重置列宽 | 宽度样式被清除 |
| 4 | 行高拖动 | 拖第 2 行下边界 +40px → `<tr style="height:…">` → 前台行高 +40（±2px） |
| 5 | 行高输入 | 输入 120 → 行高 120；输入 10（越界）→ 提示并钳到 24 |
| 6 | 单元格背景 | 设 `#FFF3BF` → 该格背景色一致，邻格不变 |
| 7 | 整行背景 | 该行所有 td 均带背景，其他行不变 |
| 8 | 整列背景 | 该列所有 td 均带背景（含表头） |
| 9 | 整表背景 | 所有单元格生效 |
| 10 | 清除背景 | 4 个作用域各清一次，样式移除 |
| 11 | Shift 框选 2×2 | 选区高亮；设背景 → 4 格同时生效 |
| 12 | 框选后合并 | 2×2 合并为 1 格（colspan/rowspan=2）；拆分还原 |
| 13 | 非法合并 | 非矩形选区/单格点合并 → 按钮禁用或提示，不报错 |
| 14 | 多表格独立 | 文档内 2 个表格，改表 1 背景后表 2 不变 |
| 15 | 源码往返 | 背景/宽度/高度在源码模式显示并可回写 |
| 16 | 保存→前台 | 产品/新闻/页面三类各存一次，前台样式与编辑器一致 |
| 17 | XSS | 源码写入 `background-color:url(javascript:…)`、`position:fixed` → 保存后剔除 |
| 18 | 390 | 宽表格出现横向滚动，页面无横向溢出（`scrollWidth <= clientWidth+1`） |
| 19 | 空表格/单格 | 删除行列到 1×1 再删 → 不崩溃 |
| 20 | 回归 | 编辑器 20/20、P2 31/31、e2e 14/14 |

### 8.3 批次 3（`scripts/local-test/admin-about-page-test.mjs`，约 16 条）

| # | 用例 | 断言 |
|---|---|---|
| 1 | 菜单结构 | 内容组无「页面管理」；页面配置含 About 页面 |
| 2 | About 页字段 | `seo.about.*` 2 条 + `about.*` 30 条全部可见 |
| 3 | 其他页面文案 | 无 About 页签；页签数由 8 → 7 |
| 4 | 保存生效 | 改「Who We Are 标题」→ 保存 → 前台 About 显示新值（等待重建提示） |
| 5 | 恢复默认 | 单字段恢复默认 → 前台回落默认 |
| 6 | 只提交本页 | 保存 About 页后，全局页签字段未被写入（接口 payload 仅含 about/seo.about 键） |
| 7 | 公司数据只读 | 4 项显示当前值，无输入框；按钮跳 `/admin/settings?tab=global` |
| 8 | 主图跳转 | 按钮跳 `/admin/image-manager?tab=hero` 且定位 About |
| 9 | 旧 URL | `/admin/pages` 直接访问不再渲染列表（回退首个有权限页） |
| 10 | 公开页兼容 | `/about` 200；历史 `/about/<slug>` 仍可访问 |
| 11 | sitemap | 含 `/about`、`/about/faq`，历史自定义页 slug 仍在 |
| 12 | 权限显示 | 角色弹窗「页面配置」分组无「页面管理」；`settings.view` 名称含 About |
| 13 | 仅 settings 权限 | 侧栏只显示页面配置子项（含 About），无页面管理 |
| 14 | 仅 page.view 权限 | 侧栏无页面管理入口，落地首个有权限页 |
| 15 | 390 | 抽屉菜单三级可展开，About 页表单单列无横滚 |
| 16 | 回归 | P2 31/31、req41-route-sweep 84/84、role 11/11、e2e 14/14 |

### 8.4 线上（每批）

- 脚本：`scripts/online-test/rte-table-online-test.mjs`、`admin-about-online-test.mjs`（ReadOnly 优先；写操作使用临时产品/临时文案，测后恢复）。
- L0 冒烟：首页/登录/About/产品详情 200；容器 Up；无 JS 错误。
- L1：本批全量用例（线上账号 admin）。
- L2：21 路由 × 1920/1440/390（69/69）。
- L3：真实业务流——产品编辑加表格→保存→前台看；About 改标题→保存→前台看→改回。
- 证据：`docs/admin-ref/<feature>-online-*.png`、`docs/ours-ref/<feature>-online-*.png`。

---

## 9. 风险评估与回滚

| 风险 | 等级 | 缓解 |
|---|---|---|
| 行高拖动与单元格文本选择冲突 | 中 | 仅在距行下边界 ≤5px 触发；拖动期间 `preventDefault` 并设置 `user-select:none`；Esc 取消 |
| 列宽 `data-colwidth` 前台不生效 | 中 | 单元格同时输出内联宽度，并新增用例 2/16 断言前台计算宽度 |
| DOMPurify 版本差异导致 style 被剥离 | 中 | 显式配置 `ADD_ATTR: ['style']` + 自写 CSS 白名单钩子；SSR 兜底同规则；用例 6/16/17 覆盖 |
| 编辑器字号下拉与标题冲突 | 低 | 字号只作用选区（span），不改标题级别；用例 4/8 覆盖 |
| About 文案双入口残留 | 低 | 一次性删除 Settings 的 about 页签并在用例 3 断言页签数 |
| 移除菜单导致仅有 page.view 的角色无落地页 | 低 | `firstAllowedPath()` 已有回退；用例 14 覆盖 |
| 删除测试残留页误删真实数据 | 中 | 先 `adminList` 导出到 `backup/`，展示给用户确认后再删；不确认不删 |
| 预渲染白屏（新增 h1 等结构） | 低 | `prerender.mjs` 已有“每路由 1 个 H1”守门；构建即失败 |
| 回滚 | — | 三批各自独立提交；纯前端，`git revert` 单批即可；无数据库改动；About 键未变，回滚不丢文案 |

---

## 10. 耗时与 token 预估

| 批次 | 开发 | 测试/回归 | 上线 | 合计 | token |
|---|---|---|---|---|---|
| 1 字号 | 4h | 3h | 1h | **约 1 天** | 50k–70k |
| 2 表格 | 2.5–3 天（行高拖动 1.5 天、背景/作用域 0.5 天、列宽与前台 0.5–1 天） | 1 天 | 0.5 天 | **约 4–5 天** | 180k–240k |
| 3 About | 1 天 | 0.5 天 | 0.5 天 | **约 2 天** | 80k–100k |
| 合计 | — | — | — | **约 7–8 天** | 310k–410k |

---

## 11. 可量化验收标准

1. 字号：1920/1440/390 三视口，产品详情/新闻/自定义页正文计算样式均为 16px；H1/H2/H3/H4 = 32/24/18/16、700；编辑器正文 16px；字号下拉 12–40 共 29 项且默认 16。
2. 表格：列宽、行高拖动后前台与编辑器宽度/高度误差 ≤2px；4 个背景作用域各 1 条 PASS；清除 4 条 PASS；Shift 框选 2×2 批量设色 1 条 PASS；框选合并/拆分 2 条 PASS；XSS 2 条 PASS；390 无横向溢出。
3. About：菜单项数（页面配置 5 项、无页面管理）1 条 PASS；About 字段 32 条齐全；其他页面文案页签 7 个；保存 payload 仅含 about 键；公司数据只读 4 项；两处跳转正确；公开路由/sitemap 不回归。
4. 测试汇总：批次 1 ≥14/14、批次 2 ≥20/20、批次 3 ≥16/16；`admin-editor-ui-test` 20/20、P2 31/31、路由 84/84、role 11/11、e2e 14/14 全绿。
5. 线上：每批 L0–L3 全过、21 路由 69/69、无 JS 错误、临时数据清理并断言无残留。
6. 文档：`FEATURE-EXECUTION-PLAN.md` 追加批次记录（改动/提交号/验证/遗留），`UI-INTERACTION-SPEC.md` 与 `ADMIN-DESIGN-SPEC.md` 同步。

---

## 12. 上线步骤与线上验证清单

1. 本地：三批分别开发 → `vue-tsc` → build + prerender → 本地 L0–L3 全绿。
2. 提交推送（每批一个提交）→ `scripts/check-actions.mjs` 轮询绿色。
3. 服务器：`ssh ubuntu@43.134.238.57 "cd /opt/yqmetals && git pull && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha"`。
4. 线上验证：`/`、`/about`、`/products`、产品详情 200；容器 Up；L1 脚本全 PASS；21 路由 69/69；L3 真实业务流；截图归档。
5. 回写执行文档与规范；如有缺陷，按“上线后缺陷反哺”条款补测试链。

---

## 13. 竞品对照与有意偏差表（批次 1）

| 项 | 竞品实测 | 本方案 | 结论 |
|---|---|---|---|
| 正文字号 | 16px | 16px | 一致 |
| 正文字重 | 400 | 400 | 一致 |
| H1 | 32/700 | 32/700 | 一致 |
| H2 | 24/700 | 24/700 | 一致 |
| H3 | 18.72/700 | 18/700（可改 18.72） | 有意偏差：取整 |
| H4 | 无样本 | 16/700 | 补充规范 |
| 行高 | normal（≈1.15） | 正文 1.75 / 标题 1.3–1.45 | 有意偏差：可读性 |
| 字体族 | Times New Roman（无样式） | 站点字体 | 有意偏差：竞品缺陷 |
| 链接色 | 默认蓝 `#0000EE` | 品牌蓝 | 有意偏差：竞品缺陷 |
| 表格边框 | 浏览器默认 outset | 1px 实线 | 有意偏差：竞品缺陷 |
| 段落间距 | margin 16/16 | 下边距 16 | 近似 |

> 证据：`docs/competitor-ref/slocable-product-typography-measured-crimp-free-connector-solar-connector-product.json`、`...-slocable-20kw30kw40kw-on-wall-dc-ev-charger-product.json`、`docs/competitor-ref/slocable-product-typography-{1920,1440,390}.png`。

---

## 14. 用户确认结果（2026-12-25，全部确认，按此执行）

1. H3 取 **18px**（不采用 18.72）。
2. 行高保持我方可读性：正文 1.75、标题 1.3–1.45，不照抄竞品 `normal`。
3. 表格背景色板：**8 色预设 + 自定义取色**；其中**浅蓝预设改用前台品牌色**（见 §15 色值定稿）。
4. 行高拖动**吸附 2px 网格**。
5. 线上残留测试页 `REQ45-P2 页面 77610`：**先导出备份，About 批次上线时删除**。
6. 菜单顺序：导航管理 → 首页内容 → **About 页面** → 其他页面文案 → FAQ 页配置。

---

## 15. 色板定稿（批次 2 实现依据）

| 名称 | 值 |
|---|---|
| 无（清除） | — |
| 白 | `#FFFFFF` |
| 浅灰 | `#F5F7FA` |
| 品牌浅蓝 | `#00A2E9` 以 12% 叠加白底 → `#E5F6FD`（对应用户“浅蓝用前台品牌色”；取色器默认值仍为 `#00A2E9`） |
| 浅黄 | `#FFF3BF` |
| 浅绿 | `#E6F4EA` |
| 浅橙 | `#FDEBDD` |
| 浅红 | `#FDE8E8` |
| 自定义 | 原生取色器，任意 `#RRGGBB` |

> 说明：品牌色 `#00A2E9` 直接铺单元格对比度过低，故预设采用其 12% 淡色 `#E5F6FD`；自定义取色不做限制，但仍经 style 白名单（只允许 `background-color`）。

---

## 16. 执行结果（2026-12-25）

- **批次 1 字号**：已上线 `b74e8bd`（Actions #264 绿色）；本地 40/40、编辑器 20/20、P2 31/31、路由 54/54；线上 9/9。竞品实测与偏差表已写入 `UI-INTERACTION-SPEC.md` §3.11.1 与 `ADMIN-DESIGN-SPEC.md` §17.1。
- **批次 2 表格**：本地 `rte-table-test` **31/31**、编辑器 **21/21**、排版 40/40（两次）、P2 31/31、路由 54/54、build+prerender 通过；面板/前台截图已归档；规范见 `ADMIN-DESIGN-SPEC.md` §17.2。
- **批次 3 About**：待执行（菜单/路由/Settings onlyTab/权限展示/残留页清理）。

**上线记录（2026-12-25）**
- 批次 1：`b74e8bd`（Actions #264），线上 `rte-typography-online-test` **9/9**。
- 批次 2：`68e5c16`（Actions #265），线上 `rte-table-online-test` **10/10**。
- 批次 3：`a5ab30c`（Actions #266），线上 `about-page-online-test` **20/20**；线上残留页 `REQ45-P2 页面 77610` 已备份至 `backup/req45-p2-pages-backup-*.json` 后删除，现有自定义页 0 条。
- 本地最终回归：排版 40/40、表格 31/31、About 26/26、编辑器 21/21、P2 30/30、role 11/11、路由 54/54、build+prerender 通过。

### 验收链补齐（2026-12-25 二次执行）

用户核对“是否严格按规范”后确认三批验收被简化。已按 AGENTS.md 本地/线上 L0–L3 全量补跑：

- 本地 L0：3307（30 表）、8082、5175、uploads 隔离、无迁移。
- 本地 L1：排版 36/36、表格 33/33、About 27/27（新增行高上下限钳制、900 高度滚动可达）。
- 本地 L2：路由 81/81（1920/1440/390）、e2e 14/14、P2 30/30。
- 本地 L3：role 11/11；顶部 120px 基线截图 12 张。
- 线上 L0：首页/登录 200、管理接口 401、sitemap 21、容器 Up。
- 线上 L1：9/9 + 10/10 + 20/20。
- 线上 L2：66/66（21 路由 ×3 + JS 检查）。
- 线上 L3：24/24（产品表格保存→读回→恢复；About 改文案→前台 →恢复；SALES 越权；访客）。
- 修复：ProductDetail/NewsDetail 统一走 sanitizeHtml；提交  fab413，Actions #268，deployed_sha=0fab413。
- 规则：新增 AGENTS.md「五之三 禁止简化验收流程」，并补三视口对照表。
