# REQ-51 后台配置整合执行方案（News 板块开关 + Header/询单占位迁入首页配置 + 统一颜色控件 + Contact 国家/地区可配 + FAQ 页面文案独立权限）

> 状态：已确认并执行（2026-12-31 用户确认全部 4 点后开始实现）
> 已吸收用户确认：6 个 News 开关；Header 与询单占位作为首页配置第 1 区块并加斜体；隐藏 phone/whatsapp/wechat 占位；country.ph 放 Contact 页配置；国家选项列表后台可编辑；全后台颜色控件统一支持色号输入；FAQ 页面文案独立权限「页面文案管理」+ 独立第 3 页签。

## 1. 一句话结论

一次上线完成五项优化：① News 页配置新增 6 个板块「前台显示」开关（默认开，面包屑始终显示）；② 「Header 与询单占位」迁入「首页配置」第 1 区块，品牌文字开放 字号/颜色/粗细/斜体，隐藏 3 个失效询单占位键；③ 全后台颜色控件统一改用 Element Plus `el-color-picker` 封装（弹窗内可直接输入色号，如 `#FFFFFF`）；④ 「Contact页配置」新增 国家/地区 占位提示 + 可编辑国家/地区选项列表；⑤ 「FAQ 页文案」迁入「FAQ页配置」独立第 3 页签并新增独立权限「页面文案管理」。完成后「其他页面文案」页签 6→4。

## 2. 现状核查（证据）

- **News**：`NewsConfig.vue:12-16` 只渲染分组标题，无开关；`newsPageConfig.ts` 4 组 14 字段；`PageContentController.NEWS_PAGE_KEYS` 14 键；About/Contact/首页已有 `visibleKey` +「前台显示」checkbox 基线（REQ-49 22 开关，面包屑不参与）。
- **Header/询单占位**：`Settings.vue:344-366` 页签 `home-optimization`；`global.header.brandText`→`PublicHeader.vue:191`（`.brand-text` 22px/700/主色，无 logo `.logo-mark` 24px）、`cta`→`:86`、`ctaUrl`→`:193` 生效；`global.inquiry.contact.ph`→`ContactUs.vue:212`、`PublicFloating.vue:59` 生效；`phone/whatsapp/wechat.ph` 在 `Settings.vue:107-109` `UNUSED_KEYS`，无前台引用（已隐藏）；`global.inquiry.country.ph`→`ContactUs.vue:213`、`PublicFloating.vue:60` 生效但后台无入口；国家列表硬编码 `constants/countries.ts`（43 项）。
- **颜色控件**：原生 `<input type="color">` 共 5 处：`HomeContent.vue:84`（styleGroups 颜色，弹窗只有色盘无固定色号输入）、`RichTextEditor.vue:26/30/115`（文字色/高亮/单元格底色）、`ImageManager.vue:267`（水印颜色）；`HomeContent.vue:44-70` 普通字段 `type:'color'`（如行业应用渐变遮罩）当前按文本输入框渲染。页面仅显示只读色值 `<code>`，不能直接输入色号。已有 style 机制：`homeContentBlocks.ts:45-58` 的 `styleGroup`、`Home.vue:329-350` CSS 变量、`PageContentController.java:493-510` 校验（字号 10–72、hex、粗细 400/500/700）。
- **FAQ**：`Settings.vue:281-299` 6 字段全部被 `Public/Faq.vue` 使用（5/6/25/74/75/106/110 行）且 onMounted 重拉；`Admin/Faq.vue` 仅 问答管理/FAQ 类别；`FaqController` 类级 `faq.view`、写 `faq.manage`；线上仅 SUPER_ADMIN/ADMIN 有 `faq.manage` 与 `settings.edit`，SALES 均无。

### 2.1 颜色控件调研结论（2026-12-30 npm registry 实测）

| 控件 | 版本/发布 | 许可 | 周下载 | 体积/依赖 | 结论 |
|---|---|---|---|---|---|
| Element Plus `el-color-picker`（项目已装 `element-plus@2.14.7`，`main.ts:21` 已全局注册、CSS 已引入） | 随项目既有 | MIT | Element Plus 生态成熟 | 0 新增依赖 | 弹窗底部自带 `ElInput` 可直接输入 hex/rgb/hsl（源码 `color-picker-panel...mjs:119`），带预定义色板/清除；**推荐** |
| `vue-accessible-color-picker` | 6.0.0 / 2025-12-19 | MIT | 23,559 | 39KB，peer 需 `colorjs.io ~0.6.0-beta.3` + vue ^3.5 | 可访问性好、内置多格式输入；需新增 2 个依赖且 colorjs 为 beta |
| `@ckpack/vue-color` | 1.6.0 / 2024-07-19 | MIT | 145,302 | 348KB，deps tinycolor2/material-colors | vue-color 的 Vue3 版、面板成熟；需新增依赖，更新较慢 |
| `vue3-colorpicker` | 2.3.0 / 2024-03-02 | MIT | 35,991 | 178KB，多 peer（lodash/tinycolor2/vueuse/popper） | 依赖重，不选 |

**选型**：复用已安装的 Element Plus `el-color-picker`（零新增依赖、弹窗内可直接输色号），统一封装 `AdminColorField.vue`。

## 3. 目标与非目标

### 目标
1. **News 开关（6 个，已确认）**：`news.page.hero.visible`（列表头图+搜索，关后保留 sr-only H1）、`news.page.filter.visible`（筛选行）、`news.page.recent.visible`（Recent+分页）、`news.page.popular.visible`（列表 Popular）、`news.page.detail.hero.visible`（详情头图，关后面包屑仍显示）、`news.page.detail.popular.visible`（详情 Popular）。默认 `'true'`、缺省视为开、仅 `'true'/'false'`、只读禁用；「空状态与 SEO」无开关；分组重排 6 组（Popular 组含列表/详情两个开关）。
2. **Header 与询单占位**：作为「首页配置」**第 1 个区块**（全站生效）：字段 品牌文字 / Header 按钮文字 / Header 按钮链接 / 询单占位(contact.ph)；样式分组：字号 / 颜色（新颜色控件）/ 粗细 / **斜体**（默认正体 / 斜体，`font-style: italic`，无独立 italic 字体文件时浏览器合成倾斜）。`.brand-text` 与 `.logo-mark` 同效。
3. **统一颜色控件**：新增 `AdminColorField.vue` 封装 `el-color-picker`：
   - 色块触发器打开 Element Plus 面板（内置可编辑色号输入、预定义色板、清除）；外层同时提供常显**可编辑色号输入框**（支持 `#FFFFFF` / `#fff` / 无 `#`，失焦或回车校验并规范化 `#RRGGBB`，非法标红提示不保存，留空 = 使用默认值）+「恢复默认」。
   - 替换范围（全后台所有颜色控件）：HomeContent 文字样式所有颜色字段 + 普通字段 `type:'color'`（如行业应用渐变遮罩）、`RichTextEditor` 文字颜色/高亮/表格单元格底色（紧凑版）、`ImageManager` 水印颜色、新增 Header 品牌文字颜色。
4. **Contact 国家/地区可配**：
   - 「Contact页配置」新增分组「询单表单：国家/地区」：`global.inquiry.country.ph`（下拉占位提示，默认 `Country (optional)`）+ `global.inquiry.country.options`（国家/地区选项，多行文本，一行一个，默认现 43 项；留空=默认列表）。
   - Contact 表单与悬浮询单的国家下拉改为读取该配置（空/非法回退内置默认）；询单提交仍按原字符串存储，可接受任意新增国家。
   - 校验：去空行、trim、去重保序；单项 ≤60 字符、最多 200 项、总长 ≤8000 字符；非法 400 并返回明确消息；保存走 Contact 页配置接口（审计「更新Contact页配置」，入队重建）。
5. **FAQ 页面文案 + 独立权限**：
   - `Admin/Faq.vue` 新增第 3 页签「页面文案」：页面标题、页面介绍、空状态文案、面包屑：About Us、SEO 标题、SEO 描述（6 字段）+ 恢复默认 + 保存。
   - 新增独立权限「页面文案管理」：`faq.page.edit`（ACTION，挂 `faq.view` 下，sort 36，Liquibase changeSet `037-faq-page-copy-permission`）；默认授予现持有 `faq.manage` 的角色及 SUPER_ADMIN/ADMIN；SALES 无。
   - 接口 `GET /api/admin/faq/page-content`（`faq.view`）/ `PUT`（`faq.page.edit`）：6 键白名单、长度校验、未知键 400、审计「更新FAQ页配置」、changed 入队重建；路由守卫保持 `faq.view`；无 `faq.page.edit` 时页签只读（保存按钮/输入禁用并显示只读提示）。
   - 移除「其他页面文案」中「FAQ 页文案」「Header 与询单占位」页签（6→4：全局文案 / 公司信息 / 产品页文案 / 工厂页文案）。

### 非目标
- 不重构 Header 布局/高度/导航、Contact 表单、悬浮询单结构；不加 Header 显示开关。
- 不开放字体族/阴影/动画样式；不做斜体字库文件引入（仅 `font-style: italic`）。
- 不删 DB 旧键（`global.inquiry.phone/whatsapp/wechat.ph`、`news.*`、`global.header.*` 旧值保留）；旧 `global.inquiry.country.ph` 保留原值并接管入口。
- 不改 FAQ 问答/类别模型与接口；不改 News 版式内容。
- 不新增除色彩控件外的第三方依赖；不重做富文本/图片水印功能。

## 4. 备选方案对比表

| 编号 | 方案 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| N1 | News 6 个细分板块开关 | 任意板块独立开关 | 改配置+模板+白名单+测试 | **推荐（已确认）** |
| N2 | 按现有 4 分组各 1 开关 | 改动小 | 筛选与 Recent/Popular 无法分开 | 不推荐 |
| H1 | Header 与询单占位迁入首页配置第 1 区块（含 4 样式） | 复用区块编辑/样式/校验/审计 | 区块说明需写「全站生效」 | **推荐（已确认）** |
| H2 | 留在其他页面文案 | 改动小 | 不满足整合 | 不推荐 |
| C1 | 统一 `AdminColorField` 封装 Element Plus `el-color-picker` | 零新增依赖；弹窗内可填色号；全后台一致 | 需替换 5+ 处并做样式适配 | **推荐（已确认）** |
| C2 | 引入 vue-accessible-color-picker | 可访问性强、色号输入框内置 | 新增 colorjs beta 依赖；需统一换主题 | 不推荐 |
| C3 | 仅给原生 input[type=color] 旁加文本框 | 改动最小 | 控件不成熟、交互不统一、面板无色号输入 | 不推荐 |
| G1 | 国家列表存 settings 多行文本（Contact 页配置），后台用紧凑标签式一行一项编辑器（× 移除、拖动排序、受限高滚动框，非长文本域） | 无需新表/管理页；复用 Contact 配置保存/审计/重建；界面精简 | 有数量/长度限制 | **推荐（已确认）** |
| G2 | 新建国家表 + CRUD 管理页 | 可排序/启停 | 迁移/接口/页面/权限/测试成本大 | 不推荐 |
| F1 | FAQ 文案迁入独立第 3 页签 + 独立权限 `faq.page.edit` | 权限独立（页面文案管理），与问答管理解耦 | 需 changeSet 037 + 新接口 + 角色权限回归 | **推荐（已确认）** |
| F2 | 复用 faq.manage | 无迁移 | 不满足「权限独立」 | 不推荐 |

## 5. 用户操作路径

- **News**：News页配置 → 各板块标题右侧勾选「前台显示」→ 保存 → 约 2–10 分钟重建后前台生效；只读禁用。
- **Header**：首页配置 → 第 1 区块「Header 与询单占位」→ 改文案 + 展开文字样式（字号/颜色/粗细/斜体，可用色块或直接输 `#FFFFFF`）→ 保存本区块 → 全站 Header 生效。
- **颜色**：任意颜色项点击色块打开 Element Plus 面板，底部输入框或外层 hex 框输入 `#FFFFFF`/`#fff` → 回车/失焦生效；非法值标红提示；「恢复默认」清空。
- **Contact 国家/地区**：Contact页配置 → 「询单表单：国家/地区」→ 改占位提示、按行编辑国家选项 → 保存 → Contact 表单与悬浮询单下拉即时反映（预渲染页重建后更新）。
- **FAQ**：FAQ页配置 → 「页面文案」页签 → 改 6 字段 → 保存 → `/about/faq` 更新；无「页面文案管理」权限时只读。
- **其他页面文案**：仅剩 4 页签。

## 6. 文件级改动清单

### 前端
| 文件 | 改动 |
|---|---|
| `frontend/src/components/Admin/AdminColorField.vue`（新增） | 封装 `el-color-picker`（`color-format="hex"`、预定义色板、清除）+ 外层可编辑 hex 输入（`#RGB/#RRGGBB` 校验规范化、非法提示）+ 恢复默认；props：modelValue/defaultColor/disabled/compact；emit update:modelValue |
| `frontend/src/composables/newsPageConfig.ts` | +6 visible 默认 `'true'`；分组支持 `visibleKey`/`extraVisibleKeys`；分组重排 6 组；可编辑键 14→20 |
| `frontend/src/views/Admin/NewsConfig.vue` | 标题栏「前台显示」checkbox（只读禁用）；Popular 组双开关标注；快照/保存/恢复含 visible |
| `frontend/src/views/Public/News.vue` / `NewsDetail.vue` | 4+2 开关控制显隐；hero 关渲染 sr-only H1；单栏铺满规则；详情头图关不影响面包屑 |
| `frontend/src/composables/homeContentBlocks.ts` | 新增 `header` 区块（第 1 个：字段 brandText/cta/ctaUrl/contact.ph；styleGroups：字号/颜色/粗细 + 斜体 `Italic`（select 默认/斜体）；无 visibleKey/无 images） |
| `frontend/src/components/PublicHeader.vue` | 读取 字号/颜色/粗细/斜体 样式键 → `.brand-text` 与 `.logo-mark`（缺省 22/24px、主色、700、正体） |
| `frontend/src/views/Admin/HomeContent.vue` | styleGroups 颜色字段换 `AdminColorField`；普通字段 `type:'color'` 也用 `AdminColorField`；斜体字段 select 渲染支持 |
| `frontend/src/components/Admin/RichTextEditor.vue` | 文字颜色/高亮/表格单元格底色 3 处改紧凑版 `AdminColorField` |
| `frontend/src/views/Admin/ImageManager.vue` | 水印颜色改 `AdminColorField` |
| `frontend/src/composables/contactPageConfig.ts` | 新增分组「询单表单：国家/地区」：`global.inquiry.country.ph`（text）、`global.inquiry.country.options`（textarea，每行一个，hint 上限说明，默认列表）；默认值拼接 43 项 |
| `frontend/src/views/Admin/ContactConfig.vue` | 加载/快照/保存支持国家选项文本域与客户端校验（行数/长度/去重提示） |
| `frontend/src/views/Public/ContactUs.vue` / `components/PublicFloating.vue` | 国家下拉选项由 settings 解析（空/非法回退 `COUNTRY_OPTIONS`）；保留占位选项 |
| `frontend/src/constants/countries.ts` | 保留为默认常量，增加 `parseCountryOptions(raw)` 公共解析/校验函数（供后台/前台共用） |
| `frontend/src/views/Admin/Settings.vue` | 删除 `faq`、`home-optimization` 页签；剩 4 页签；`UNUSED_KEYS` 保留 |
| `frontend/src/views/Admin/Faq.vue` | 新增第 3 页签「页面文案」（6 字段 + 恢复默认 + 保存；`canEditPage = hasPermission('faq.page.edit')`；只读提示/禁用） |
| `frontend/src/api/index.ts` | FAQ 页面文案 GET/PUT 封装 |
| `frontend/src/utils/auth.ts`（如需 permission 分组展示） | 角色权限弹窗分组/展示名补充「页面文案管理」（如由权限树自动生成则无改动） |

### 后端
| 文件 | 改动 |
|---|---|
| `backend/.../PageContentController.java` | `HOME_BLOCKS` 增 `header` 白名单（4 字段 + brandTextSize/Color/Weight/Italic）与区块审计标签；`NEWS_PAGE_KEYS` 增 6 visible + visible 校验；`CONTACT_KEYS` 增 `global.inquiry.country.ph`、`global.inquiry.country.options` 及校验（去空/去重/≤200 项/单项≤60/总长≤8000）；Italic 校验 `normal/italic`（空=normal） |
| `backend/.../PublicSettingController.java` | `PUBLIC_KEYS` 增 6 News visible、`global.header.brandTextSize/Color/Weight/Italic`、`global.inquiry.country.ph`、`global.inquiry.country.options` |
| `backend/.../FaqController.java` | 新增 `GET /api/admin/faq/page-content`（faq.view）与 `PUT`（faq.page.edit）：6 键白名单、长度校验、未知键 400、审计「更新FAQ页配置」、changed 入队重建 |
| `backend/src/main/resources/db/changelog/db.changelog-master.xml` | changeSet `037-faq-page-copy-permission`：插入权限 `faq.page.edit`（页面文案管理 / ACTION / parent `faq.view` / sort 36），授予现有 `faq.manage` 角色 + SUPER_ADMIN/ADMIN |

### 测试 / 文档
| 文件 | 改动 |
|---|---|
| `scripts/local-test/admin-news-page-test.mjs` | 字段 20、6 开关、只读禁用、逐项开关显隐（1440/390）、sr-only H1、面包屑仍在、单栏布局、非法 visible 400、drift=0、截图更新 |
| `scripts/local-test/news-public-layout-test.mjs` | 补 1440/390 开关显隐断言 |
| `scripts/local-test/admin-home-header-test.mjs`（新增） | 首页配置第 1 区块 Header；4 字段 + 4 样式（含斜体）；颜色弹窗/hex 输入；全站 Header computed（`/`、`/news`、`/about`）；隐藏占位不出现；非法样式 400；审计；恢复 |
| `scripts/local-test/admin-color-field-test.mjs`（新增或并入） | `AdminColorField`：弹窗内输入 `#FFFFFF`、外层 hex 输入 `#fff`/无#、非法值拦截、预定义色板、恢复默认；覆盖 HomeContent 样式、Header、RichTextEditor 文字色/高亮/单元格、ImageManager 水印、渐变遮罩字段 |
| `scripts/local-test/contact-page-config-test.mjs`（扩展） | 国家/地区占位 + 选项列表保存→公开接口→Contact 表单/悬浮询单 option 数量与文本→非法（超 200 项/单项超长）400→留空回退默认→恢复 drift=0；原 Contact 开关回归 |
| `scripts/local-test/admin-faq-page-test.mjs`（新增） | changeSet 037 生效；独立权限（仅 faq.view 临时角色只读+PUT 403；faq.page.edit 可保存）；6 字段保存→公开接口→`/about/faq` hero/空状态/面包屑/SEO→恢复；审计「更新FAQ页配置」；问答管理回归 |
| 回归脚本 | `admin-menu-page-config-test.mjs`（页签 6→4、权限项/角色权限弹窗如涉及）、`admin-about-page-test.mjs`、`admin-p3b-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`admin-p2-functional-test.mjs`、`req41/47-route-sweep`、`npm run test:e2e` |
| `scripts/online-test/news-page-online-test.mjs` | 字段/开关断言同步；只读核对线上开关（默认开） |
| `scripts/online-test/header-faq-contact-online-test.mjs`（新增） | 线上：Header 区块只读 + 品牌样式/斜体最小写入→前台 computed→恢复；FAQ 页面文案页面文案管理权限只读 + 最小写入→前台/SEO→恢复；Contact 国家选项只读 + 最小写入 marker 列表→Contact/悬浮下拉→恢复；快照恢复 drift=0；截图 `docs/ours-ref/req51-online-*` |
| 文档 | `spec/req51-admin-config-optimization/execution.md`；回写 `ADMIN-DESIGN-SPEC.md`（News 开关、Header 区块/品牌样式、统一颜色控件、Contact 国家/地区、FAQ 第 3 页签 + 页面文案管理权限、Settings 4 页签、changeSet 037）、`UI-INTERACTION-SPEC.md`（News 显隐、Header 品牌样式、国家下拉可配）、`FEATURE-EXECUTION-PLAN.md`；截图 `docs/admin-ref/{news-config-*,home-header-*,faq-page-config-*,contact-country-*,color-field-*}`、`docs/ours-ref/req51-*` |

## 7. 数据与权限影响

- **数据库迁移**：仅 Liquibase changeSet `037-faq-page-copy-permission`（`sys_permission` + `sys_role_permission` 插入）；上线前 `mysqldump` 备份。
- **新增权限**：`faq.page.edit`（显示名「页面文案管理」，ACTION，parent `faq.view`，sort 36）；授予现持有 `faq.manage` 的角色 + SUPER_ADMIN/ADMIN；SALES 不授予；角色权限弹窗自动出现于 FAQ 分组。
- **新增 settings 键**：`news.page.{hero,filter,recent,popular,detail.hero,detail.popular}.visible`（默认 `'true'`）；`global.header.brandTextSize/Color/Weight/Italic`（默认空 = 22/24、主色、700、normal；校验 10–72 / `#RRGGBB` / 400|500|700 / normal|italic）；`global.inquiry.country.options`（默认空 = 内置 43 项；≤200 项、单项 ≤60、总长 ≤8000）；`global.inquiry.country.ph` 复用旧键（后台新入口）。
- **保留不删**：`global.inquiry.phone/whatsapp/wechat.ph`、`news.*`、旧 `global.header.*` 等；不回填历史 DB。
- **权限/接口**：News 开关 `settings.view/settings.edit`；首页 Header 区块 `settings.view/settings.edit`；颜色控件仅 UI 变化（后端校验沿用 *Color hex 与现有内容校验）；Contact 国家配置 `settings.view/settings.edit`；FAQ 页面文案 GET `faq.view` / PUT `faq.page.edit`。
- **审计**：News 沿用「更新News页配置」；Header 「首页配置修改 区块 Header 与询单占位」；Contact 沿用「更新Contact页配置」；FAQ 新增「更新FAQ页配置」；changed>0 入队重建。
- **公开接口**：`PUBLIC_KEYS` 增加上述 6 visible + 4 Header 样式 + 2 Contact 国家键；预渲染 `__INITIAL_STATE__` 自动携带。

## 8. 测试方案（用例矩阵）

| 编号 | 场景 | 数据 | 步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|---|
| N-L1 | News 开关齐全/默认/只读 | 6 开关 | 登录→NewsConfig | 字段 20、分组 6、6 checkbox 默认勾选、只读禁用、空状态与 SEO 无开关 | `admin-news-page-test.mjs` | 快照恢复 drift=0 |
| N-L2 | 列表开关逐项关闭 | 4 × 1440/390 | 逐项取消保存→公开接口→前台 | hero 关：头图隐藏、筛选仍在、`h1=1`(sr-only)；filter 关仅筛选行消失；recent 关左栏+分页隐藏、Popular 铺满；popular 关右栏隐藏、Recent 铺满；无横滚 | 同上 + `news-public-layout-test.mjs` | 恢复 |
| N-L3 | 详情开关关闭 | 2 × 1440/390 | 关闭→详情页 | 头图关：banner 隐藏、面包屑 4 项仍在、`h1=1`；popular 关：右栏隐藏、正文铺满 | 同上 | 恢复 |
| N-L4 | 负向 | — | 非法 visible/未知键/只读 | 400 / 403 | `admin-news-page-test.mjs` | 无写入 |
| H-L1 | Header 区块与字段 | 4 字段 + 4 样式 | 首页配置首区块 | 位置为第 1 区块；字段 4 + 样式 4（含斜体）；无 phone/whatsapp/wechat；无区块显示开关/无图片 | `admin-home-header-test.mjs` | 快照恢复 |
| H-L2 | 品牌文字样式生效 | 4 样式 | 字号 30/颜色 `#112233`/粗细 500/斜体→保存→访问 `/`、`/news`、`/about` | 公开接口=值；`.brand-text`/`.logo-mark` computed fontSize 30px、color rgb(17,34,51)、fontWeight 500、fontStyle italic；恢复回原值 drift=0 | 同上 | 恢复 |
| H-L3 | Header 文案 | 4 字段 | marker 保存→前台 | 品牌文字/按钮/链接、Contact 表单与悬浮询单占位=marker；恢复 | 同上 | 恢复 |
| H-L4 | 负向/审计 | — | 非法 Size(9/73/abc)、Color、Weight、Italic、未知键 | 400；审计含「首页配置修改 区块 Header 与询单占位」 | 同上 | 无写入 |
| C-L1 | 颜色控件统一 | 全控件 | 分别打开 HomeContent 样式色、渐变遮罩色、Header 色、RTE 文字色/高亮/单元格底色、水印颜色 | 弹窗内输入 `#FFFFFF` 生效；外层输入 `#fff`→`#FFFFFF`；非法值提示且不保存；预定义色板可选；恢复默认清空；保存后前台/正文/水印渲染对应色 | `admin-color-field-test.mjs` | 快照恢复 |
| G-L1 | Contact 国家/地区 | 占位 + 列表 | Contact页配置改占位/列表（新增 2 国、删 1 国、重排）→保存→公开接口→Contact 与悬浮询单 | 公开接口=值；两处 select option 数量/顺序/文本一致；占位文案=新值；留空=默认 43 项；恢复 drift=0 | `contact-page-config-test.mjs` | 恢复 |
| G-L2 | 国家负向 | — | 201 项 / 单项 61 字 / 未知键 | 400 + 明确消息且不落库 | 同上 | 无写入 |
| F-L1 | FAQ 权限与迁移 | changeSet 037 | 本地启动 Liquibase；临时角色仅 faq.view 登录 FAQ页配置；管理员编辑 | `faq.page.edit` 存在且授予 ADMIN/SUPER_ADMIN；仅 faq.view 时第 3 页签只读、PUT 403；有权限保存成功；审计「更新FAQ页配置」 | `admin-faq-page-test.mjs` | 删除临时角色 |
| F-L2 | FAQ 页面文案前台 | 6 字段 | 改 6 字段 marker→保存→公开接口→`/about/faq` | hero 标题/介绍、清空数据时空状态、面包屑 About Us、SEO title+description 全部=marker；恢复 drift=0；问答/类别 CRUD 回归通过 | 同上 | 恢复 |
| R-L1 | 页签/菜单/角色回归 | — | Settings、菜单、角色权限弹窗、吸底 | 其他页面文案 4 页签无 FAQ/Header；菜单 18 项不变；权限弹窗 FAQ 组含「页面文案管理」；吸底正常 | `admin-menu-page-config-test.mjs` 等 | — |
| R-L2 | 构建/路由/e2e | — | typecheck、mvn、build+prerender、route sweep、req41/47、e2e | 全绿：`h1=1`、无横滚、无 JS 错误 | 既有脚本 | — |
| O1/O2 | 线上验收 | — | `news-page-online-test.mjs` + `header-faq-contact-online-test.mjs` + `route-sweep-online.mjs` + `e2e-l3-online-test.mjs` + `req7-seo-test.mjs` | 线上只读全项；Header 样式/FAQ 文案/Contact 国家 最小写入→前台→恢复 drift=0；截图 `docs/ours-ref/req51-online-*` | 线上脚本 | finally 快照恢复 |

## 9. 风险评估与回滚

| 风险 | 概率 | 影响 | 缓解 |
|---|---|---|---|
| 情况头图关导致 H1 丢失 | 中 | 高 | sr-only H1；逐视口断言 `h1=1`；面包屑始终显示 |
| 只关一栏出现空栏 | 中 | 中 | 单栏铺满规则 + 1440/390 宽度断言 |
| `el-color-picker` 与珍珠玻璃后台风格/尺寸不统一、SSR 报错 | 中 | 中 | 封装组件统一 scoped 样式；`AdminColorField` 仅管理端使用（非预渲染路由）；typecheck + build 验证；admin 截图走查 |
| 颜色规范化导致历史值变化（如 `#fff` → `#FFFFFF`、空值回默认） | 低 | 低 | 规范化只对合法 hex 且保存时生效；空值保持空（=默认）；恢复默认=清空；测试覆盖 |
| RichTextEditor 内改控件破坏编辑工具条 | 中 | 中 | 紧凑版封装 + RTE 现有用例/本地回归；必要时保留原触发样式仅换面板 |
| 国家列表过长/注入/换行异常 | 低 | 中 | 后端校验 200/60/8000；前端 `textContent` 渲染 option（Vue 插值安全）；非法 400 |
| 新增权限未授予导致管理员无法编辑 | 低 | 高 | changeSet 037 按 `faq.manage` 持有角色 + SUPER_ADMIN/ADMIN 授予；本地验证后再上线；线上验证 200 |
| 参考旧 `?tab=faq`/`?tab=home-optimization` 链接失效 | 低 | 低 | `activeTab` 回退 `global`；旧键保留；文档说明 |
| 线上重建延迟误判 | 中 | 低 | 沿用 1200s 轮询与重试；优先 SPA/公开接口断言 |
| 本地测试库历史 visible 空串 | 低 | 低 | 缺省/空串归一为 `'true'`（REQ-49 做法） |

**回滚**：代码单提交 `git revert <sha>` 或回退上一 `deployed_sha` → Actions 绿 → 服务器 recreate + 同步 `deployed_sha`；新增 settings 键旧代码忽略无害；权限 changeSet 037 可保留（未被引用无副作用）或另行回退授权行。

## 10. 耗时与消耗预估

| 阶段 | 预计 |
|---|---|
| 前端（News 开关、Header 区块/样式、AdminColorField 及 5 处替换、Contact 国家、FAQ 页签、Settings 清理） | 2.5h |
| 后端（白名单/校验、FaqController、changeSet 037） | 0.75h |
| 本地测试（扩展 3 个 + 新增 3 个 + 回归/构建/截图） | 2h |
| 线上部署/备份/线上验收/文档/记忆/清理 | 1.5h |
| 合计 | 约 6.75h（含重建等待） |

## 11. 验收标准（可量化）

1. NewsConfig 字段 20、6 个开关默认开/只读禁用、分组 6、空状态与 SEO 无开关；6 开关逐项关闭后 1440/390 显隐正确、无横滚、头图关 `h1=1`、详情头图关面包屑 4 项仍在、只关一栏另一栏铺满；非法 visible/未知键 400；恢复 drift=0。
2. 首页配置第 1 区块为「Header 与询单占位」：4 字段 + 4 样式（字号/颜色/粗细/斜体）；保存后公开接口=值，全站 `/`、`/news`、`/about` 的 `.brand-text`/`.logo-mark` computed 字号/颜色/粗细/斜体一致；恢复 drift=0；审计正确；3 个失效询单占位在后台任何页面不出现。
3. 颜色控件统一：ElColorPicker 弹窗内可直接输入 `#FFFFFF` 生效；外层 hex 框支持 `#fff`/无# 并规范化；非法值提示不保存；恢复默认清空；覆盖 HomeContent 样式颜色+渐变遮罩字段、RTE 3 色、ImageManager 水印色、Header 品牌色，保存后前台/正文/水印颜色正确。
4. Contact页配置新增「询单表单：国家/地区」：占位提示 + 选项列表保存后公开接口与 Contact 表单、悬浮询单下拉一致；留空回退默认 43 项；非法（>200 项/单项>60 字/未知键）400 且不落库；恢复 drift=0。
5. FAQ 页配置第 3 页签「页面文案」6 字段 + 独立保存；权限 `faq.page.edit`（页面文案管理）经 changeSet 037 存在并授予 ADMIN/SUPER_ADMIN；仅 faq.view 角色只读且 PUT 403；保存后公开接口与 `/about/faq` hero/空状态/面包屑 About Us/SEO title+description 全更新；恢复 drift=0；审计「更新FAQ页配置」；问答管理回归通过。
6. 「其他页面文案」仅 4 页签（全局文案/公司信息/产品页文案/工厂页文案），无 FAQ/Header 页签；菜单 18 项与顺序不变。
7. 本地 `npm run typecheck` 0 错、`mvn -q -DskipTests package` 成功、`npm run build`（含 prerender）成功；新增/扩展脚本与既有回归全过（e2e 14/14、菜单/About/P2/P3b/吸底/路由）。
8. 线上：提交 SHA、Actions success、备份存在、`deployed_sha` 一致、changeSet 037 已执行；`news-page-online-test`、`header-faq-contact-online-test`、`route-sweep-online`、`e2e-l3-online-test`、`req7-seo-test` 全过，写入恢复 drift=0；截图与文档/记忆回写完成。

## 12. 上线步骤与线上验证清单

1. 用户最终确认本方案后重读 `AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`。
2. 按第 6 节实现；`spec/req51-admin-config-optimization/execution.md` 同步草稿。
3. 本地静态：`npm run typecheck` 0 错；`mvn -q -DskipTests package` 成功；`npm run build`（`VITE_SSR_API_BASE=http://127.0.0.1:8086/api`）预渲染成功；本地 3307 Liquibase 跑通 037 并核验权限。
4. 本地起后端 8086（3307）+ Vite 5190；串行运行新增/更新测试与既有回归全 PASS；截图 `docs/admin-ref/*`、`docs/ours-ref/req51-*`。
5. 仅暂存 REQ-51 相关文件；`git commit -m "feat(admin): add news section switches, header styles, color field and config consolidation"`；SSH 推送；`node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <sha>` 等 success。
6. 生产备份 `mysqldump` → `/opt/yqmetals/backup/req51-before-<日期>.sql`；服务器 `git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`；确认容器 revision、`deployed_sha`、Liquibase 037 成功、`docker ps` 正常。
7. 线上 L0：`/`、`/news`、`/news/:slug`、`/about/faq`、`/contact`、`/admin/login` 200/401、H1=1、无横滚、容器正常。
8. 线上 L1/L2/L3：`news-page-online-test.mjs`；`header-faq-contact-online-test.mjs`；`route-sweep-online.mjs`；`e2e-l3-online-test.mjs`；`req7-seo-test.mjs`；所有写入快照恢复 drift=0；截图 `docs/ours-ref/req51-online-*`。
9. 回写 execution.md、FEATURE-EXECUTION-PLAN、ADMIN-DESIGN-SPEC、UI-INTERACTION-SPEC + 记忆；停本地 8086/5190、清理测试数据；提示删除临时密码文件。

## 已确认与待确认项

### 已确认（2026-12-30 用户）
1. News 开关按 6 个细分板块实现（列表头图/筛选/Recent/Popular、详情头图/详情 Popular），默认开。
2. 「Header 与询单占位」作为首页配置第 1 区块；品牌文字样式含 字号/颜色/粗细/**斜体**。
3. 颜色控件全后台统一升级为带色号输入的成熟控件（本方案选用已安装的 Element Plus `el-color-picker` 封装 `AdminColorField`）。
4. 隐藏 `global.inquiry.phone/whatsapp/wechat.ph`（DB 保留）；`global.inquiry.country.ph` 加入 Contact 页配置；**国家/地区选项列表后台可编辑**。
5. FAQ 页面文案迁入 FAQ 页配置独立第 3 页签；权限独立为「页面文案管理」（`faq.page.edit`）。

### 已确认（2026-12-31 用户）
1. 颜色控件选型：同意使用已安装 Element Plus `el-color-picker` 并封装 `AdminColorField`（色块 + 弹窗内色号输入 + 外层常显 hex 输入 + 预定义色板 + 恢复默认）替代原生 `<input type="color">`。
2. 权限码与授权：`faq.page.edit`（显示名「页面文案管理」，ACTION，挂 `faq.view` 下，changeSet `037`），默认授予现持 `faq.manage` 角色 + SUPER_ADMIN/ADMIN。
3. 国家/地区选项格式：存储仍为多行文本「一行一个国家/地区」，留空=使用默认 43 项，上限 200 项/单项 60 字符；**后台界面要求精简紧凑**，采用标签式一行一项（每项带 × 移除、可拖动调整顺序，限高滚动不拉长页面）。
4. 「其他页面文案」暂时保留 4 个页签（全局文案/公司信息/产品页文案/工厂页文案）。
