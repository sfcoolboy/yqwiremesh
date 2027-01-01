# REQ-53 其他页面文案整合 + 系统设置（Logo/菜单配置）执行方案

> 状态：已确认并开始执行（2026-12-31 第三轮确认：弹窗方案确认、产品管理页内页签改名为「列表页文案」、顺带修复产品列表页左侧分类与子类无缩进问题；执行全流程闭环）
> 涉及：后台菜单/文案归属重构、新增「系统设置」、权限迁移 039

## 1. 一句话结论

移除「其他页面文案」菜单，将其 3 个页签按归属拆分：**全局文案 → 系统设置 › 全局文案**；**公司信息 → 系统设置 › 公司信息**（其中 `seo.home.*` 迁到 **首页配置 › 首页 SEO**）；**产品页文案 → 产品管理 › 产品页配置子页**；同时在「系统」组新增 **系统设置**（`/admin/system`，5 页签：**Logo配置 / 菜单配置 / 公司信息 / 全局文案 / 系统维护**），支持配置后台左上角图标、后台名称/副标题/登录页图标/favicon、所有菜单的分组/名称/排序（持久化、恢复默认、实时生效），并新增独立权限 `system.view/system.edit`（迁移 039）；菜单总数保持 19 项，旧 `/admin/settings` 自动重定向。

## 2. 现状核查（证据）

### 2.1 「其他页面文案」3 个页签实际内容（`frontend/src/views/Admin/Settings.vue:125-277`）
- **全局文案**（34 个可见字段，`UNUSED_KEYS` 隐藏旧键）：Header 文案 7（nav.home/products/factory/news/about、menu、leaveMessage）、Footer 文案 13（Products/Company/Services/Contact 栏目标题、Services 4 项、tel/emailLabel/email、allProducts、copyright）、通用/悬浮询单 14（breadcrumb.home、loading、more、readMore、backToTop、inquiry.title/name.ph/company.ph/email.ph/message.ph/submit/sending/success/error）。
  - 使用位置：`PublicHeader.vue`、`PublicFooter.vue`、`PublicFloating.vue`、各 Public 页面（面包屑/加载/更多等）；`PublicSettingController` 公开键；均保存于 settings 表、经 `PUT /api/admin/settings` 保存并触发重建。
- **公司信息**（12 个可见字段）：SEO `seo.home.title/description`（`Home.vue` 使用）+ 公司与联系信息 `company.email/phone/hours/address`（`company.markets` 现有隐藏）+ GEO `company.name/trading.name/certifications/annual.capacity/factory.area/products`（`useMeta.ts`、`LlmsController`、`AboutConfig.vue` 只读展示）。
  - 现状重复入口：`ContactConfig.vue:15-24` 显示只读联系方式并链接 `/admin/settings?tab=home`；`AboutConfig.vue:17-24` 显示只读 capacity/area/certifications/products 并链接 `/admin/settings?tab=global`（tab 已错位）。
- **产品页文案**（24 个可见字段）：SEO `seo.products.title/description`；产品列表页 `products.hero.title/desc/categories.title/subcategories.title/empty/all`；分类/详情页 `productCategory.empty/notFound.title/desc/back`、`productDetail.title/specs.title/overview/quote/category/model/related`、`productDetail.group.*` 5 项；使用于 `Products.vue`/`ProductCategory.vue`/`ProductDetail.vue`。
- 旧 `/admin/settings` 链接：`AboutConfig.vue:24`、`ContactConfig.vue:23`、`homeContentBlocks.ts:98` 文案“其他页面文案 → 页面单图”；`router/index.ts:23,78`；`AdminLayout.vue:152`；`auth.ts:88`；`Roles.vue:394` 展示名。

### 2.2 后台布局/菜单/品牌现状
- `utils/auth.ts:75-95`：`ADMIN_MENUS` 硬编码 19 项（含图标、权限、children）；`canSeeMenu/visibleChildren/firstAllowedPath` 依赖其顺序。
- `layouts/AdminLayout.vue:139-159`：`GROUP_ORDER=['概览','运营','页面','资源','系统']` 与 `GROUP_OF` 路径→分组硬编码；顶部面包屑 `currentGroup/currentLabel/currentChild` 取自该映射；侧栏分组/名称/排序均不可配置。
- 左上角品牌：`AdminLayout.vue:4-9` 固定 `<span class="a-brand-mark"><span class="a-brand-dot"/></span>` + 固定名称「源钧泉」+ 副标题「管理后台 v1.0」；`styles/admin/layout.css:31-52` `.a-brand-mark` 34×34 圆角/黑底绿点、名称 15px、副标题 10px。
- 登录页：`views/Admin/Login.vue:4-8` 固定 `YQ` 文本 mark + 标题「管理后台」+ 公司名；`index.html` 固定 `/favicon.svg`。
- `SettingController.java`：`GET /api/admin/settings` 返回全量 settings（排除 mail.*），`PUT` 接受任意非 mail.* 键并触发重建；无键白名单（新 `admin.*` 配置需在此排除，防止被普通文案接口改写）。
- 权限：当前最新 changeSet `038-company-page-env`（总 38）；系统组权限仅 user/role/email/audit 等；无系统设置权限。
- 测试依赖：`admin-about-page-test`、`admin-news-page-test`、`admin-faq-page-test`、`admin-p3b-functional-test`、`admin-menu-page-config-test`、`header-faq-contact-online-test`、`news-page-online-test` 等直接访问 `/admin/settings` 或断言「其他页面文案/页签数 3」。

## 3. 目标与非目标

### 目标
1. 删除「其他页面文案」菜单与页面，3 个页签按专业归属迁移，不丢字段、不改默认值/键名、不改变前台渲染结果：
   - 全局文案 → **系统设置 › 全局文案**；
   - 公司信息（联系信息 + GEO）→ **系统设置 › 公司信息**；`seo.home.title/description` → **首页配置 › 首页 SEO** 卡片；
   - 产品页文案 → **产品管理 › 产品页配置**（`/admin/products/page-config`，产品管理页内入口按钮，不新增菜单）。
2. 新增「系统设置」菜单（`/admin/system`，系统组）：页签 **Logo配置 / 菜单配置 / 公司信息 / 全局文案 / 系统维护**。
   - Logo配置：后台左上角图标、后台名称、后台副标题、登录页图标（默认复用左上角图标）、后台/登录页 favicon；上传/图片库/恢复默认；实时作用于 `AdminLayout` 与 `Login`。
   - 菜单配置：所有菜单分组名称/新增分组/删除空分组/分组排序，菜单项名称/归属分组/排序；配置持久化（settings `admin.menu.config` JSON），恢复默认；侧栏、顶部面包屑、`firstAllowedPath` 按配置生效；**不改路由守卫与权限**；不影响角色权限弹窗的权限目录名称。
   - 系统维护：系统信息（后台版本、自动重建机制说明）+ 最近自动重建状态/时间/重试（从旧 Settings 重建条迁移）+ 快捷入口（系统日志/邮件通知）；不提供数据库备份/恢复/清库等危险操作。
3. 新权限 `system.view`（MENU 系统设置）与 `system.edit`（ACTION 管理系统设置）经 Liquibase `039-system-settings-permissions` 授予 SUPER_ADMIN/ADMIN；菜单与路由对 `system.view` 或 `settings.view` 任一开放（仅 settings.view 的内容角色仍可进入并只看到公司信息/全局文案页签；仅 system.view 只看到 Logo/菜单/系统维护；ADMIN 全部）。
4. 旧 `/admin/settings` 重定向到新位置（`?tab=global→/admin/system?tab=global`、`?tab=home→/admin/system?tab=company`、`?tab=products→/admin/products/page-config`）；旧链接/书签不 404；`homeContentBlocks` 等文案同步更新。
5. 菜单总数仍 19 项：移除其他页面文案（19→18），新增系统设置（→19）；页面组 7 项（首页/About/Contact/News/Company/FAQ/导航），系统组 5 项（系统设置/用户管理/角色权限设置/邮件通知/系统日志，系统设置置顶）。

### 非目标
不改前台页面视觉与数据结构；不改公开接口键集合（`PUBLIC_KEYS` 不新增 admin.*）；不改角色权限模型/路由守卫权限语义（仅系统设置入口与页签权限细分）；不做菜单项显示/隐藏、拖拽到任意层级的自由树（仅分组/名称/排序/移动分组）；不做安全策略、密码策略、多语言、数据库备份恢复；不重构邮件通知/图片水印/日志页面。

## 4. 备选方案对比表

| 决策 | 方案 A（推荐/本方案） | 方案 B | 方案 C |
|---|---|---|---|
| 3 页签归属 | **全局文案/公司信息→系统设置；seo.home→首页配置；产品页文案→产品管理子页**：不新增菜单、每类内容贴近使用场景；系统设置集中站点级配置；产品文案随产品模块 | 新建「全局配置」「产品页配置」两个页面组菜单：页面组变多，抵消省菜单目标 | 全局文案放导航管理、公司信息放 Contact/About 拆分：Footer/询单/悬浮文案与导航无关；公司信息拆三处维护 |
| 菜单配置存储 | **settings 表键 `admin.menu.config` JSON（代码内默认值兜底）**：无需新表/迁移，复用 SettingService；未知/新增菜单自动回退默认；备份/恢复简单 | 新建 `sys_menu_config` 表：需 entity/mapper/service，收益低 | 前端 localStorage：不持久化跨设备/角色，不选 |
| 菜单配置入口读取 | **品牌 `GET /api/admin-branding` permitAll（登录页/侧栏）；菜单 `GET /api/admin/menu-config` 登录后所有管理员可读**；编辑用 `GET/PUT /api/admin/system-settings/*`（system.view/system.edit） | 所有用户都需 system.view 才能读菜单：普通角色侧栏无法渲染，不选 | 把配置随 `/api/auth/me` 返回：登录后配置变更需重登，体验差 |
| 系统设置额外配置 | **本期 5 页签：Logo/菜单/公司信息/全局文案/系统维护（轻量只读+重建重试）**；安全策略/上传限制/通知/备份等列为后续 | 一次纳入安全/上传/备份等：范围大、安全策略需改认证链，风险高、周期长 | 只做用户要求的 Logo/菜单 2 页签：公司信息/全局文案仍需去处，不推荐 |
| 权限 | **新 `system.view/system.edit`（默认 ADMIN/SUPER）；系统设置入口 OR `settings.view`，页签各自鉴权**：内容角色不丢公司/全局文案入口；系统配置与内容权限隔离 | 全部复用 settings.view/edit：普通内容编辑也能改系统 Logo/菜单，权限过宽 | 所有页签统一 system.edit：旧内容角色失去公司信息/全局文案编辑，不选 |

### 专业建议：系统设置可集成配置清单
- **本期纳入（低风险、与本次整合强相关）**：Logo配置、菜单配置、公司信息、全局文案、系统维护（自动重建状态/重试与快捷入口）。
- **后续建议单独立项（本期不做）**：
  1) 账号与安全策略：密码复杂度/最小长度、登录失败锁定/验证码、会话/JWT 时长、强制下线（需改 Spring Security/JWT 链，安全敏感，单独立项并做攻防测试）。
  2) 上传与图片策略：单张大小上限、格式白名单、默认水印参数/入口（当前上限与格式由前后端常量约束，水印在图片管理；可做“上传设置”子页或系统设置内快捷入口）。
  3) 通知与邮件：保留独立「邮件通知」菜单避免重复维护；系统设置内提供状态/入口链接/发送测试。
  4) 数据与备份：生产备份由服务器脚本执行，不建议后台开放恢复/删除；最多展示最近备份记录/操作指引（只读）。
  5) 界面偏好：默认每页条数、表格密度、登录后默认落地页、时区/日期显示格式（轻量但优先级低）。
  6) SEO 高级项：robots/llms.txt/sitemap 可视化（现为代码/静态生成）与重建触发。
  7) 多语言：当前单语言，暂不引入配置框架。

## 5. 用户操作路径

- **原其他页面文案内容**：
  - 全局文案 → 后台 → 系统 → 系统设置 → 「全局文案」页签（Header/Footer/通用与悬浮询单三卡片，同原字段/默认值/恢复默认）→ 保存 → 约 2–10 分钟前台重建生效。
  - 公司信息 → 系统设置 → 「公司信息」页签（联系信息 + GEO 公司信息）→ 保存；`Contact页配置`/`About页配置` 顶部只读卡片链接改为「前往系统设置 › 公司信息」；`seo.home` → 首页配置顶部「首页 SEO」卡片（2 字段 + 恢复默认 + 保存首页 SEO）。
  - 产品页文案 → 产品管理页右上工具区「产品页配置」按钮（需 settings.view）→ `/admin/products/page-config`（侧栏仍高亮产品管理，面包屑 运营 › 产品管理）→ 产品列表页/分类与详情页两卡片 + SEO 面板 → 保存（同重建机制）；返回产品列表按钮。
- **系统设置**：后台 → 系统 → 系统设置（`/admin/system`）：
  - Logo配置：上传/图片库选择/恢复默认左上角图标（预览 34×34）、改后台名称/副标题、登录页图标（默认复用）、favicon（默认 `/favicon.svg`）→ 保存 → 侧栏/登录页/标签页图标即时生效（无需重建前台）。
  - 菜单配置：分组列表（名称、排序/上下移、新增分组、删除空分组），每组内菜单项（名称、归属分组下拉、排序/上下移）→ 预览/保存 → 侧栏分组、名称、顺序、顶部面包屑即时生效；「恢复默认」还原设计默认 5 组 19 项。
  - 系统维护：查看自动重建最近状态/时间/失败原因，失败时可「重试」（system.edit）；快捷跳转系统日志/邮件通知。
- **权限**：角色权限设置中新增「系统设置」分组（system.view + system.edit）；仅 settings.view 的角色访问系统设置只显示 公司信息/全局文案；仅 system.view 只显示 Logo配置/菜单配置/系统维护。
- **旧链接**：访问 `/admin/settings` 按 `tab` 重定向；导航/文档/页内链接全部更新。

## 6. 文件级改动清单

### 后端 / 迁移
- `db.changelog-master.xml`：changeSet `039-system-settings-permissions`：插入 MENU `system.view`（显示名「系统设置」，routePath `/admin/system`，parent NULL，sort 50/51 按现有排序避免冲突）与 ACTION `system.edit`（「管理系统设置」，parent `system.view`，sort +1），ON DUPLICATE KEY 幂等；`sys_role_permission` 授予 `SUPER_ADMIN`、`ADMIN`；不新增表/列（总 changeSets 39）。
- 新增 `controller/SystemSettingController.java`：
  - `GET /api/admin-branding`（permitAll，加入 `SecurityConfig`）：返回生效品牌 `{railLogo, brandName, brandSub, loginLogo, favicon}`（settings 空值回退代码默认：railLogo 空=默认图形、brandName=源钧泉、brandSub=管理后台 v1.0、loginLogo 空=railLogo/login 默认 YQ、favicon=/favicon.svg）。
  - `GET /api/admin/menu-config`（任意已登录管理员，`@PreAuthorize("isAuthenticated()")`）：返回 `{groups:[{id,label,order}], items:{path:{label,group,order}}}`（settings `admin.menu.config` 若有则与默认合并，缺省项回退默认）。
  - `GET /api/admin/system-settings`（system.view）：`{brand:{...}, menu:{config,defaults}, knownMenus:[{path,defaultLabel,defaultGroup}], systemInfo:{version,rebuildSupport}}`。
  - `PUT /api/admin/system-settings/brand`（system.edit）：字段 `admin.brand.logo`、`admin.brand.name`、`admin.brand.sub`、`admin.login.logo`、`admin.brand.favicon`；logo/favicon 空或 `/uploads/`、`/images/` 且 ≤500；名称 ≤20、副标题 ≤30；写入 settings；审计「更新系统Logo配置」；**不入队前台重建**（仅后台/登录页）；返回生效品牌。
  - `PUT /api/admin/system-settings/menu`（system.edit）：接收配置 JSON（或 Map）；校验 groups ≤12、id `[a-z0-9_-]{1,32}`、label 1–20、order 0–9999；items 仅允许已知 19 个菜单路径，label 1–20、group 必须存在、order 0–9999；未知路径 400；序列化存 settings `admin.menu.config`（≤8000 字符）；审计「更新菜单配置」；不触发前台重建；返回合并后配置。
  - `PUT /api/admin/system-settings/favicon` 可并入 brand。
- `SettingController.java`：`saveAll` 跳过 `key.startsWith("admin.")`；`filterSensitive` 同时排除 `admin.` 键（避免通用文案接口读取/覆盖系统配置；系统配置仅由 SystemSettingController 读写）。
- 未列出的 `PublicSettingController` 不加 `admin.*` 键（品牌配置不公开给前台官网，仅 admin-branding 接口）。
- `SecurityConfig.java`：permitAll `/api/admin-branding`。

### 前端
- 新增 `composables/pageCopyConfig.ts`：从旧 `Settings.vue` 抽出 3 组配置定义（字段 key/label/default/type/rows/UNUSED_KEYS 可见性规则），供系统设置公司信息/全局文案与产品页配置复用；旧可见字段与默认值完全不变。
- 新增 `composables/adminUiConfig.ts`：品牌默认值、菜单默认配置（由 `ADMIN_MENUS` 与默认分组顺序/映射生成）、`resolveMenuConfig(saved)`（合并默认/排序/过滤未知）、响应式 `adminBrand`、`adminMenuConfig` 状态与 `loadAdminUiConfig()`（登录页只取 branding；布局取 branding+menu-config），供 AdminLayout/Login/SystemSettings 共用。
- 新增 `views/Admin/SystemSettings.vue`（`/admin/system`）：页签壳（Logo配置/菜单配置/公司信息/全局文案/系统维护，按权限显示与默认选中）；复制旧 Settings 的重建状态条到系统维护；各面板拆为 `components/Admin/system/{SystemLogoPanel,SystemMenuPanel,SystemCompanyPanel,SystemGlobalCopyPanel,SystemMaintenancePanel}.vue`：
  - Logo：34×34 预览、上传（`api.upload.image(...,'background')`/`logo`）、图片库选择、恢复默认；名称/副标题输入（≤20/30）；登录页图标（复用提示）；favicon；保存、脏状态离开确认。
  - Menu：分组卡片（名称输入、排序数字/上移下移、删除空分组、新增分组）、菜单项行（名称输入、分组 select、排序数字/上移下移）、恢复默认、保存、未保存离开确认；保存后刷新 `adminUiConfig`，侧栏/面包屑即时更新。
  - Company：公司信息 10 字段（原卡片+SEO 不在此，seo.home 已移走），恢复默认 + 保存（`api.settings.save`）。
  - GlobalCopy：全局文案 34 字段三卡片（Header/Footer/通用与悬浮询单），恢复默认 + 保存（`api.settings.save`）。
  - Maintenance：后台版本/重建机制说明 + `api.rebuild.latest()` 状态/时间/失败原因/重试（system.edit）+ 入口链接。
- `views/Admin/ProductPageConfig.vue`（`/admin/products/page-config`）：产品页文案 24 字段（SEO 面板 + 产品列表页卡片 + 分类页与详情页卡片），恢复默认、保存（`api.settings.save`）、重建状态/提示、只读与未保存离开确认；`Products.vue` PageHeader 加「产品页配置」按钮（settings.view 才显示）；面包屑高亮产品管理。
- `HomeContent.vue`：顶部新增「首页 SEO」卡片（`seo.home.title/description` + 恢复默认 + 保存首页 SEO，独立 `settings.save`，不放入 `.field-group` 以免干扰现有测试选择器；权限 settings.edit）。
- `AdminLayout.vue`：品牌区改为读取 `adminUiConfig.brand`（railLogo 为空显示默认黑底绿点，否则 `<img>` 34×34 contain；名称/副标题；品牌加载前用默认值避免闪烁）；`navGroups`/`currentGroup`/`currentLabel` 改为按 `menuConfig` 分组、名称、排序解析（`visibleChildren` 仍按权限过滤）；`GROUP_OF/GROUP_ORDER` 作为默认配置来源迁入 `adminUiConfig`；favicon 同步 `link[rel=icon]`（后台/登录页）。
- `Login.vue`：读取 admin branding（`/api/admin-branding`），登录页 mark 有 logo 显示 img（loginLogo 优先，空复用 railLogo，均空显示 YQ）、favicon 同步；标题/副标题保持现状（避免超范围）。
- `router/index.ts`：新增 `/admin/system`（权限：system.view 或 settings.view 任一，特判）；新增 `/admin/products/page-config`（需 settings.view，特判，否则回退）；旧 `/admin/settings` 路由改为 redirect 函数（tab=global→`/admin/system?tab=global`，tab=home→`/admin/system?tab=company`，tab=products→`/admin/products/page-config`，其他→`/admin/system`）；移除 AdminSettings 路由/组件。
- `utils/auth.ts`：`ADMIN_MENUS` 移除 `/admin/settings`（其他页面文案），在系统组顶部添加 `/admin/system`「系统设置」（permissions: ['system.view','settings.view']，icon `/icons/10_settings.svg` 或新图标）；默认分组常量导出给 `adminUiConfig`；`firstAllowedPath` 支持配置顺序（可选）。
- `api/index.ts`：新增 `adminUi.branding()`、`adminUi.menuConfig()`、`adminUi.getSystemSettings()`、`adminUi.saveBrand()`、`adminUi.saveMenu()`。
- `AboutConfig.vue` / `ContactConfig.vue`：只读公司信息卡片跳转改为 `/admin/system?tab=company`；文案同步；`homeContentBlocks.ts:98` 文案「其他页面文案 → 页面单图」改为「图片管理 → 页面单图」。
- `Roles.vue`：`PAGE_CONFIG_LABELS` 的 settings.view 展示名更新（去掉「其他页面文案」），系统设置权限分组自动出现在其他功能权限（system.view/系统设置）；检查 `PAGE_CONFIG_ORDER` 无 sys.system 需求。
- 删除/废弃 `views/Admin/Settings.vue`（字段定义迁入 `pageCopyConfig.ts` 后删除）。

### 测试 / 文档
- 新增 `scripts/local-test/admin-system-settings-test.mjs`（系统设置 5 页签 + Logo/Menu/Company/Global/Maintenance + 权限负向）；新增 `scripts/local-test/product-page-config-test.mjs`（产品页配置字段/保存/只读/重定向/home SEO/旧链接重定向）；新增 `scripts/online-test/system-settings-online-test.mjs`（线上只读+最小写入恢复）。
- 更新回归脚本（移除 Settings 页签/菜单断言）：`admin-menu-page-config-test.mjs`（页面 7 项、系统 5 项含系统设置、19 项图标、权限模块展示名、仅 settings.view 菜单含系统设置）；`admin-about-page-test.mjs`、`admin-news-page-test.mjs`、`admin-faq-page-test.mjs`、`admin-p3b-functional-test.mjs`（不再访问 `/admin/settings`；改为检查 首页 SEO/系统设置/产品页配置或直接移除旧断言）；`header-faq-contact-online-test.mjs`、`news-page-online-test.mjs`（Settings 页签断言改为系统设置/菜单结构）；`admin-company-page-test.mjs`（菜单总数/位置复核）；`req41/req47 route sweep`、`e2e`、`build+prerender`；涉及 `/admin/settings` 的旧探针脚本不纳入回归（可保留/忽略）。
- 文档/截图：`spec/req53-system-settings-menu-consolidation/execution.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`（本地 ignore）；截图 `docs/admin-ref/system-{logo,menu,company,global,maintenance}-{1440,390}.png`、`product-page-config-{1440,390}.png`、`system-menu-applied-1440.png`（改名/排序后侧栏与面包屑）、`docs/ours-ref/system-online-req53-*.png`。

## 7. 数据与权限影响

- **迁移**：`039-system-settings-permissions`（总 changeSets 38→39）：仅插入 2 条权限 + 授权 SUPER_ADMIN/ADMIN；无表结构变化。上线前生产备份 `/opt/yqmetals/backup/req53-before-<日期>.sql`。
- **settings 键（仅后台配置，不进 PUBLIC_KEYS）**：
  - `admin.brand.logo`（空=默认图形）、`admin.brand.name`（默认 源钧泉）、`admin.brand.sub`（默认 管理后台 v1.0）、`admin.login.logo`（空=复用）、`admin.brand.favicon`（空=`/favicon.svg`）、`admin.menu.config`（JSON，空=默认）。
  - 现有文案键全部保留键名/默认值/公开接口；`seo.home.*` 仅 UI 位置迁移；
  - 旧 `factory.*` 等历史隐藏键继续不展示（`UNUSED_KEYS` 规则沿用）。
- **权限**：
  - `system.view`（MENU `/admin/system`）/ `system.edit`（ACTION）默认 SUPER_ADMIN/ADMIN；通过角色权限设置可另行授予。
  - 系统设置入口/路由：`system.view` 或 `settings.view` 任一；页签：Logo配置/菜单配置/系统维护需 `system.view`（写需 `system.edit`），公司信息/全局文案需 `settings.view`（写需 `settings.edit`）；仅 settings.view 的内容角色仍可维护公司信息/全局文案；仅 system.view 只见系统配置。
  - 菜单配置仅影响呈现，不改变路由守卫与后端权限；角色权限弹窗仍按权限目录显示（不受自定义菜单名称影响）。
  - 品牌接口 `/api/admin-branding` permitAll（仅 logo/名称/副标题/favicon，不含敏感信息）；`/api/admin/menu-config` 需任意登录态。
- **审计/重建**：Logo/菜单保存审计「更新系统Logo配置」「更新菜单配置」，不触发前台重建；公司信息/全局文案/首页 SEO/产品页文案沿用 `settings.save` 触发 SETTING 重建（2–10 分钟提示）；系统维护重试沿用 rebuild.trigger 审计/重建。
- **兼容**：旧 `/admin/settings` 路由 redirect；旧页内链接更新；`SettingController` 排除 `admin.*` 键后通用设置接口不再返回品牌/菜单配置（需确认无旧调用依赖，目前仅新页面读取）。

## 8. 测试用例矩阵

| 编号 | 场景 | 数据/步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|
| L0 | 迁移/构建 | 本地 3307 执行 039；8086/5190；typecheck/mvn/build+prerender | 总 changeSets 39；权限 system.view/system.edit 已授权 ADMIN/SUPER；26 路由；无 JS 错误 | 命令+日志 | 停服务清日志 |
| S-L1 | 菜单/入口/重定向/权限 | admin 登录看菜单；访问旧 `/admin/settings?tab=global|home|products`；创建只读/仅 settings.view/仅 system.view 临时角色 | 菜单 19 项：页面 7 项（无其他页面文案）、系统组首项系统设置；旧链接分别重定向 system global/company、products/page-config；ADMIN 见 5 页签；仅 settings.view 见系统设置但只有公司信息/全局文案页签；仅 system.view 只见 Logo/菜单/系统维护页签且内容只读/写接口 403；system.edit 负向 403；非法菜单配置/品牌超长/非法 logo URL 400 | `admin-system-settings-test.mjs` | 删临时角色/用户；恢复配置 |
| S-L2 | Logo配置 | 上传左上角图标 1 张、改后台名称/副标题、上传登录页图标、favicon → 保存；查看侧栏/登录页/标签图标；恢复默认 | `/api/admin-branding` 返回新值；AdminLayout `.a-brand-mark img` 加载成功 34×34、名称/副标题更新、Login `.a-login-mark img`/favicon link 更新；清空后回退默认图形/源钧泉/管理后台 v1.0；审计「更新系统Logo配置」；未触发前台重建；不影响 PUBLIC_KEYS | 同上 | 恢复默认/原值；删除上传文件 |
| S-L3 | 菜单配置 | 菜单配置：改「页面」组名、系统组排序、改「首页配置」名称、把「新闻管理」移到运营末尾/调整排序 → 保存；刷新/重登查看侧栏与面包屑；恢复默认 | `/api/admin/menu-config` 返回新分组/名称/排序；侧栏分组顺序/名称/菜单名/顺序生效；顶部面包屑分组名/菜单名同步；权限不变（无权限菜单仍隐藏）；恢复默认回到 5 组 19 项；新增分组/删除空分组/移动分组正常；未知路径/超长/非法 JSON 400；审计「更新菜单配置」；其他租户无影响 | 同上 | 恢复 `admin.menu.config` 为空/默认 |
| S-L4 | 公司信息/首页SEO | 系统设置›公司信息改联系信息+GEO marker 保存；首页配置›首页 SEO 改 2 marker 保存；查看 Contact/About 只读卡片与链接 | `/settings/public` 对应键=marker；Contact/About 只读卡片显示新值且链接 `/admin/system?tab=company`；首页 SEO 保存后 Home.vue title/meta 更新；`seo.home` 不在系统设置公司信息 tab；恢复默认/保存 drift=0；非法超长由 settings 接口/前端拦截 | 同上 | 恢复原值 drift=0 |
| S-L5 | 全局文案 | 系统设置›全局文案改 Header/Footer/通用询单各 1 marker 保存；前台刷新检查 | 公开设置 marker；Header/Footer/悬浮询单前台显示 marker；字段数量/默认值/隐藏 UNUSED 字段与原 Settings 一致；恢复默认/保存 drift=0；与旧 Settings 键完全一致 | 同上 | 恢复原值 drift=0 |
| S-L6 | 系统维护 | 打开系统维护页；模拟/查看最近重建状态；校验重试按钮权限 | 显示后台版本/重建状态/时间/失败原因/快捷入口；system.edit 可点重试（本地可触发确认状态变化，避免生产触发）；无 system.edit 隐藏/禁用；无危险备份/恢复操作 | 同上 | 如触发重试等待/记录，无数据残留 |
| P-L1 | 产品页配置 | 产品管理→产品页配置（按钮/路由）；改 SEO+列表页+分类/详情页若干 marker 保存；前台 `/products`、`/products/:slug` 检查；只读角色访问；旧 `?tab=products` 重定向 | 页面字段/默认/隐藏 UNUSED 与旧产品页文案一致；保存后公开设置与前台显示；侧栏高亮产品管理、面包屑运营›产品管理；无 settings.view 用户看不到按钮且路由回退；恢复默认/恢复 drift=0 | `product-page-config-test.mjs` | 恢复原值 drift=0 |
| R-L1 | 回归 | admin-menu/about/news/faq/p3b/company、req49、image 相关、req41/47 route sweep、e2e、build+prerender | 更新断言后全过；无 `其他页面文案` 入口残留；菜单总数 19；26 路由；e2e 14/14 | 既有脚本 | 各脚本快照恢复 |
| O-L0/L1 | 线上冒烟/只读+最小写入 | 部署后检查菜单 19 项（页面7/系统5）、旧 /admin/settings 重定向、系统设置 5 页签只读、Logo/Menu 只读、产品页配置只读、公司信息/全局文案只读；最小写入：临时改菜单一个名称/公司信息一条/新建测试标记→保存→刷新验证→恢复；Logo 不上传生产文件（读默认/已有）；恢复后校验 branding/menu config/公司文案 drift=0；截图 | 线上菜单/页签/重定向/权限/只读样式正确；写入→公开/布局生效→恢复 drift=0；`/admin-branding`、`/admin/menu-config` 返回一致；产品页配置/首页 SEO 前台值正确；避开自动重建窗口；无 JS 错误 | `system-settings-online-test.mjs`、更新后的 `header-faq-contact-online-test`/`news-page-online-test`、`route-sweep-online`、`e2e-l3-online-test`、`req7-seo-test` | 恢复菜单配置/文案；无临时数据残留 |

## 9. 风险评估与回滚

- **菜单配置导致侧栏/导航异常**：后端校验路径/分组/长度；前端 `resolveMenuConfig` 对缺失/非法/新增菜单回退默认；系统设置自身菜单不能被隐藏（本期不做隐藏）；恢复默认一键兜底；测试覆盖空/旧/损坏配置。
- **权限倒退**：新 `system.view/edit` 默认 ADMIN/SUPER；系统设置入口 OR settings.view、内容页签沿用 settings.view/edit，确保原内容角色仍能管理公司信息/全局文案；仅 settings.view 角色不会看到/写入 Logo/菜单；路由守卫对 `/admin/system`、`/admin/products/page-config` 特判并测试。
- **旧链接/书签失效**：`/admin/settings` redirect 按 tab 映射；更新 AboutConfig/ContactConfig/homeContentBlocks/文档/测试引用；`?tab=products` 跳产品页配置。
- **文案丢失**：`pageCopyConfig.ts` 原样迁移 3 组字段 key/default/可见规则，测试对比原 Settings 字段集合与默认值；旧 settings 键全部保留，DB 无数据迁移风险。
- **系统配置被通用设置接口误改**：`SettingController` 跳过并过滤 `admin.*` 键；SystemSettingController 白名单/长度/URL 校验；品牌配置不进 PUBLIC_KEYS，仅 `/api/admin-branding` 返回。
- **角色权限弹窗显示名**：`settings.view` 展示名更新去掉「其他页面文案」；系统设置作为独立权限分组出现在其他功能权限，更新菜单/权限测试。
- **线上自动重建窗口**：系统维护重试/文案写入触发重建；线上测试串行并避开重建窗口，失败重试；Logo/菜单配置不触发前台重建，无 521 风险。
- **回滚三层**：代码 revert 提交/切 `deployed_sha`；配置 `admin.*` 键可删除/恢复默认，旧 Settings 路由恢复即回旧结构；数据 039 仅插权限行（保留无害）；上线前 DB 备份。

## 10. 耗时与 token 预估

- 后端（SystemSettingController/品牌/菜单/校验 + SettingController 隔离 + 迁移 039）：约 1.0–1.5h。
- 前端复用抽取（pageCopyConfig/adminUiConfig）+ SystemSettings 5 面板 + AdminLayout/Login/router/auth/api 改造：约 2.0–2.5h。
- 产品页配置子页 + 首页 SEO 卡片 + 旧链接/文案更新：约 0.75–1h。
- 本地测试（2 新脚本 + 约 8 回归更新）+ 截图 + 修复：约 1.5–2h。
- 线上部署备份/验收/文档/记忆：约 1.0–1.5h。
- 合计约 **6.5–8.5 小时**；token 约 **500k–700k**（含调研/实现/测试/线上验收）。

## 11. 可量化验收标准

1. 菜单/入口：菜单 19 项，页面组 7 项（首页/About/Contact/News/Company/FAQ/导航，无其他页面文案），系统组 5 项且系统设置置顶；旧 `/admin/settings?tab=global|home|products` 分别重定向到 `/admin/system?tab=global`、`/admin/system?tab=company`、`/admin/products/page-config`；角色权限设置出现 system.view/system.edit 且 ADMIN/SUPER 默认拥有。
2. 系统设置 5 页签按权限显示与读写：ADMIN 5 个；仅 settings.view 只有公司信息/全局文案；仅 system.view 只有 Logo/菜单/系统维护且写接口 403；非法品牌值/URL、菜单配置（未知路径/超长/非法分组/JSON）400；审计记录齐全。
3. Logo配置：左上角图标上传后 `.a-brand-mark img` 34×34 加载成功、名称/副标题更新、登录页图标/favicon 同步；清空恢复默认图形/源钧泉/管理后台 v1.0；保存不触发前台重建。
4. 菜单配置：分组改名/排序/新增/删除空分组、菜单改名/移动分组/排序保存后，侧栏分组与顺序、面包屑分组/菜单名即时生效；无权限菜单仍隐藏；恢复默认回到 5 组 19 项。
5. 3 页签迁移完整：系统设置›公司信息 10 字段、系统设置›全局文案 34 字段、产品管理›产品页配置 24 字段 + SEO 的 key/默认值/可见性/保存行为与原 Settings 一致；`seo.home.title/description` 在首页配置可编辑且 Home.vue title/meta 生效；Contact/About 链接指向系统设置›公司信息；恢复默认与 drift=0。
6. 系统维护：显示版本/重建状态/时间/失败原因/快捷入口；有无 system.edit 权限正确；重试复用既有接口；无备份/恢复等危险操作。
7. 测试：本地新增 `admin-system-settings-test`（≥80 断言）、`product-page-config-test`（≥35 断言）与更新后全部回归（menu/about/news/faq/p3b/company/req49/route sweeps/e2e）全过；typecheck 0、mvn、build+prerender 26；线上 `system-settings-online-test`（≥30 断言）+ 更新后线上脚本 + route-sweep-online/e2e-l3-online/req7-seo-test 全过；写入恢复 drift=0。
8. 截图/文档：`docs/admin-ref/system-{logo,menu,company,global,maintenance}-{1440,390}.png`、`product-page-config-{1440,390}.png`、`system-menu-applied-1440.png`、`docs/ours-ref/system-online-req53-*.png`；execution/规范/计划回写；本地端口停止、临时数据清理。

## 12. 上线步骤与线上验证清单

1. 用户确认下方待确认点 → 状态改已确认，重读 `AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`。
2. 后端：迁移 039 + SystemSettingController + SettingController 排除 admin.* + SecurityConfig；`mvn package`。
3. 前端：pageCopyConfig/adminUiConfig、SystemSettings 5 面板、AdminLayout/Login/router/auth/api、ProductPageConfig、HomeContent 首页 SEO、Products 入口、About/Contact 链接、删除 Settings.vue；`npm run typecheck`、`npm run build`（26 路由 prerender）。
4. 本地：3307 迁移 039，8086/5190；新脚本 `admin-system-settings-test`、`product-page-config-test` 全过；更新并回归 menu/about/news/faq/p3b/company/req49/route sweeps/e2e；截图门禁后采集。
5. 仅暂存 REQ-53 相关文件提交；SSH 推送 `ssh://git@github.com/sfcoolboy/yqwiremesh.git main`；`check-actions.mjs` 等 success。
6. 生产备份 `mysqldump` → `/opt/yqmetals/backup/req53-before-<日期>.sql`；服务器 `git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`；确认容器 healthy、Liquibase 039（总 39）、`deployed_sha`=提交。
7. 线上 L0：`/admin/login`、`/admin/system`（登录后）、`/admin-branding`、`/admin/menu-config`、`/admin/settings` 重定向、`/products/page-config`；H1/无横滚/无 JS 错误。
8. 线上 L1/L2/L3：`system-settings-online-test.mjs`（只读菜单/页签/权限/品牌/菜单配置/重定向 + 最小写入恢复 drift=0 + 截图）；`route-sweep-online.mjs`；`e2e-l3-online-test.mjs`；`req7-seo-test.mjs`；更新后的 `header-faq-contact-online-test.mjs`/`news-page-online-test.mjs`；写入测试串行避开自动重建窗口。
9. 回写 `execution.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、本地 `FEATURE-EXECUTION-PLAN.md`、记忆；提交文档推送确认 Actions success；停本地 8086/5190、清理临时脚本/日志/数据；提醒删除临时密码文件。

## 待你确认（4 点）

1. **3 页签整合归属**：全局文案→系统设置›全局文案；公司信息（联系+GEO）→系统设置›公司信息，`seo.home`→首页配置›首页 SEO；产品页文案→产品管理›产品页配置子页（不新增菜单，侧栏仍高亮产品管理）。同意吗？
2. **系统设置页签范围**：本期 5 页签（Logo配置 / 菜单配置 / 公司信息 / 全局文案 / 系统维护[只读系统信息+自动重建状态/重试+快捷入口]）；专业建议的账号安全策略/上传限制/备份/界面偏好等列为后续单独立项。是否按此范围？
3. **Logo配置字段**：后台左上角图标、后台名称、后台副标题、登录页图标（默认复用左上角图标）、后台/登录页 favicon（默认 `/favicon.svg`）；不做前台官网 Logo（仍由导航 Logo 管理）。可以吗？
4. **菜单配置范围与权限**：可改分组名称/新增分组/删除空分组/分组排序 + 菜单项名称/归属分组/排序，无显示隐藏、不改权限与路由守卫；保存即时生效+恢复默认；新增权限 `system.view/system.edit` 默认 ADMIN/SUPER，系统设置入口对 `system.view` 或 `settings.view` 任一开放（仅 settings.view 只见公司信息/全局文案；仅 system.view 只见 Logo/菜单/系统维护）。可以吗？

---

## 第二轮修订（2026-12-31 用户回复确认与新增要求）

### 1. 第 1 点确认与澄清：产品页文案放入产品管理「页签」，详情配置保持不变
- **确认**：是在产品管理页面顶部新增二级页签，不是新增菜单，也不是仅放一个隐藏按钮：
  - 产品管理页（`Products.vue`）顶部二级页签：**「产品列表」 / 「产品页文案」**（`?tab=copy` 或子路由 `/admin/products/page-config`，统一路径/状态；侧栏仍高亮「产品管理」，面包屑 运营 › 产品管理 › 产品页文案）；
  - 「产品页文案」页签仅可见于有 `settings.view` 的账号（无 settings.view 只见「产品列表」；直接访问子路由无 settings.view 时回退）；保存需 `settings.edit`；字段仍为原产品页文案 24 字段（SEO + 产品列表页 + 分类/详情页文案），key/默认值/隐藏 UNUSED 规则不变。
  - **产品详情配置（工艺/包装/安装问答）仍保留在类目管理 › 产品类目 › 详情配置，权限 `category.detailConfig` 不变**；产品管理的「产品页文案」只维护前台产品列表/分类/详情页的通用文案与 SEO，不承载按类目的详情配置。
- 其余归属不变：全局文案→系统设置›全局文案；公司信息→系统设置›公司信息；`seo.home.*`→首页配置›首页 SEO；系统设置 5 页签及权限范围、Logo 5 字段（前后台 Logo 分开，前台官网 Logo 仍由导航 Logo 管理）、菜单配置范围、后续立项清单均按用户确认执行。

### 2. 顺带解决：类目管理 4 个页签弹窗内容/结构不一致
- 现状问题：产品类目弹窗含 导航分组/描述/内容段/参数顺序/分类图片；新闻类目无导航/参数；工厂页类目仅 名称/排序（无描述/图片）；FAQ 类目另起独立弹窗（名称/Slug/排序/状态下拉、无描述/图片、另一套底部按钮）；创建类型选择、标题格式、底部按钮（保存草稿/发布/保存并发布/下线 vs 取消/保存）各不相同。
- 统一方案：抽取共用弹窗组件 **`components/Admin/CategoryEditModal.vue`**，4 个页签（产品/新闻/工厂页/FAQ）新增/编辑全部复用同一弹窗骨架（同一宽度/标题格式/字段顺序/间距/错误提示/吸底按钮）：
  - **公共字段区（4 类一致，固定顺序）**：
    1. 类目类型（新建时四选一：产品类目/新闻类目/工厂页类目/FAQ 类目，统一保存时按类型走 `/api/categories` 或 `/api/admin/faq/categories`；编辑已有类目锁定类型并只读展示）；
    2. 类别名称 *（同一 label「类别名称」，maxlength 按类型：产品/新闻 160、工厂页 80、FAQ 120；提示按类型给出）；
    3. Slug（统一显示，留空自动生成；编辑时展示当前值；提示：产品/新闻修改 slug 会影响前台 URL，请谨慎）；
    4. 排序（非负整数，默认 0）；
    5. 状态（已发布/草稿 下拉，新建默认草稿；统一保存按钮；已发布→草稿时统一弹出下线二次确认；产品类目发布仍强制归属导航提示；下线产品类目有已发布产品后端 409 原样提示）。
  - **类型专属区（统一小标题/说明样式，按类型显示/隐藏整块，位置固定）**：
    - 产品类目：归属导航 *、描述、页面内容段（GEO）、参数展示顺序（编辑且已分配参数时）、分类图片；
    - 新闻类目：描述、分类图片；
    - 工厂页类目：无额外字段，显示统一说明「工厂页类目仅需名称/排序/状态，页面图在 Company页配置中按类目维护」；
    - FAQ 类目：无额外字段，显示统一说明「FAQ 问答在 FAQ页配置中维护」。
  - **统一底部按钮**：仅「取消」「保存」（去掉各类型不一致的保存草稿/发布/保存并发布/下线按钮；状态由状态字段控制；下线确认/删除确认/审计沿用现有逻辑，FAQ 类别下线确认与有关联问答删除拦截保留）。
  - 列表行操作保持原样（查看/编辑/下线发布/删除、FAQ 编辑/删除）；删除确认文案统一按类型；FAQ 类别表格列与类目表格列保持一致规范（名称/Slug/排序/状态/操作）。
  - 涉及测试同步：`admin-company-page-test` 中类目/FAQ 类目 CRUD 选择器与保存流程更新；`admin-faq-page-test` 相关回归；新增类目弹窗统一专项用例（4 类新建/编辑/状态切换/下线确认/错误提示/弹窗结构一致性断言）。

### 3. 后续待立项清单（Backlog，同步写入需求文档/计划文档，供后续排期）

> 落点：本节写入 `spec/req53-system-settings-menu-consolidation/plan.md`；执行完成后同步登记到 `FEATURE-EXECUTION-PLAN.md`（本地文档）与跟踪需求文档，避免与本期范围混淆。以下均**不在 REQ-53 本期实现**。

| 编号 | 待立项事项 | 建议优先级 | 范围/目标 | 主要风险/依赖 | 预估 |
|---|---|---|---|---|---|
| BL-01 | 账号与安全策略 | P1 | 密码复杂度/最小长度、登录失败锁定、验证码、JWT/会话有效期、强制下线、敏感操作二次验证 | 改 Spring Security/JWT 链，安全敏感，需攻防测试与兼容旧登录态 | 1–2 天 |
| BL-02 | 上传与图片策略 | P1 | 系统级单张大小上限/格式白名单/压缩或 WebP 开关、默认水印规则与批量重生成入口 | 与现有上传校验/图片管理/水印模块联动，需回归图片清理/回收站 | 0.5–1 天 |
| BL-03 | 通知与邮件增强 | P2 | 系统设置内展示邮件配置状态/入口链接/发送测试；询单通知模板/开关（保留独立「邮件通知」菜单） | 涉及邮件发送与队列，避免与现有邮件配置重复 | 0.5 天 |
| BL-04 | 数据备份与恢复只读指引 | P2 | 展示最近生产备份记录/操作指引/手动备份申请记录；不开放后台直接恢复/清库 | 依赖运维服务器脚本与权限审批；安全红线：禁止在线恢复/删库按钮 | 0.5–1 天 |
| BL-05 | 界面与偏好设置 | P2 | 默认分页条数、表格密度、登录后默认落地页、时区/日期显示格式（用户级/系统级） | 后台样式与现有测试选择器兼容；偏好持久化方案 | 0.5 天 |
| BL-06 | SEO 高级管理 | P2 | robots.txt/llms.txt/sitemap 可视化编辑与重建触发、搜索引擎提交状态 | 与静态生成/预渲染/SEO 测试联动，需避免误改线上 SEO | 1 天 |
| BL-07 | 菜单显示/按角色定制 | P3 | 菜单项显示隐藏、按角色默认展开/自定义布局（在 REQ-53 分组/名称/排序之上） | 与权限/RBAC 交互，需防止隐藏系统设置导致锁死；需明确权限优先 | 0.5–1 天 |
| BL-08 | 多语言/国际化 | P3 | 前台/后台多语言文案与切换、SEO hreflang | 架构级改动，当前单语言，暂不引入 | 待评估（>3 天） |

### 4. 第二轮确认状态
- 用户已确认：第 2 点（系统设置 5 页签范围 + 后续单独立项写入文档）、第 3 点（Logo 字段及前后台分开）、第 4 点（菜单配置范围与权限）、第 1 点（产品页文案放产品管理页签；详情配置仍在类目管理）。
- 新增已同意：类目管理 4 页签弹窗统一（见本节第 2 点）。
- 待用户最终确认本修订方案后执行。

---

## 第三轮最终确认（2026-12-31 用户确认并开始执行）

1. **弹窗方案已确认**：类目管理共用 `CategoryEditModal`（公共字段 类型/类别名称/Slug/排序/状态 + 类型专属字段 + 统一取消/保存与下线二次确认），4 页签一致。
2. **产品管理页内页签名称改为「列表页文案」**：产品管理顶部二级页签为「产品列表 / **列表页文案**」（路由 `/admin/products` + `?tab=copy`，`/admin/products/page-config` 重定向到 `?tab=copy`；侧栏高亮产品管理，面包屑 运营 › 产品管理 › 列表页文案）；字段仍为原产品页文案 24 字段（SEO + 产品列表页 + 分类页与详情页文案），产品详情配置（工艺/包装/安装问答）仍在类目管理›产品类目›详情配置。
3. **顺带修复：产品列表页前台左侧分类与子类无缩进**：
   - 根因：`ProductCatalogSidebar.vue` 中 `.catalog-link`（一级类目）`padding-left:30px` 与 `.catalog-group-head`（分组）`padding-left:34px` 叠加在 `.catalog-tree{padding-left:25px}` 上，导致一级类目文字（x≈55px）反而比组标题（x≈59px）更靠左；子类仅 `padding-left:45px`（x≈70px），与一级类目仅差 15px 且 active 的 `border-left` 与文字不对齐，肉眼难区分层级。
   - 修复：`ProductCatalogSidebar.vue` 层级缩进重构（PC/移动共用）：分组标题左内边距 20（文字 x≈45）；一级类目 `.catalog-link` `margin-left:34px; padding:4px 8px; border-left:2px solid transparent`（文字 x≈67，active 左边线对齐自身盒左 x≈59）；子类 `.catalog-link.is-child` `margin-left:54px; font-size:13px; color:#5c6f7d`（文字 x≈87，比一级缩进 20px，active 左边线 x≈79）；增加子列表左侧淡引导线（`sublist` 边框）与 hover/active 颜色保持；390 移动端抽屉内同样生效且无横向滚动。
   - 验收：前台 `Products.vue` 左侧分类树在 1440/390 断言 groupHead 文字 x、一级类目文字 x、子类文字 x 三级递增（差值 ≥15px），active 左边线与对应层级对齐；子类字号 13px、一级 14px；移动端展开可用无溢出；截图 `docs/ours-ref/products-catalog-indent-{1440,390}.png`（或刷新既有 products-catalog 截图）。
   - 涉及文件：`frontend/src/components/ProductCatalogSidebar.vue`；若 `ProductCategory.vue` 复用该组件则同步受益；新增/更新 `product-catalog-indent-test.mjs` / 产品列表相关版式测试断言。
4. **执行要求**：按文档规则/规范/要求（AGENTS.md、ADMIN-DESIGN-SPEC、UI-INTERACTION-SPEC、FEATURE-EXECUTION-PLAN、测试纪律 L0–L3、线上 L0–L3、快照恢复 drift=0、备份/部署/文档/记忆回写）完成全流程闭环，不打折扣、不省略环节。
