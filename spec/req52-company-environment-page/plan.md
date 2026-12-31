# REQ-52 Company Environment 页改造（对标 SLOCABLE）最终执行方案

> 状态：已确认并上线（2026-12-31；提交 `7004cbb`，`deployed_sha=7004cbb7111caa56176c00b47b141fe61b50fe25`；执行记录见 `spec/req52-company-environment-page/execution.md`）
> 竞品：https://www.slocable.com.cn/about-us/company-environment/
> 我方页面：`/factory`（导航 Company Environment）

## 1. 一句话结论

将 `/factory` 重写为竞品 Company Environment 同款排版：**全宽首图 → 灰底面包屑 → 居中 H1 → 按「工厂页类目」分类、PC 双列 / 移动端单列展示公司图片（原比例、点击灯箱）→ 页脚（不做询盘区）**；后台新增「**Company页配置**」管理首图/页面文字/SEO/页面图；类目管理新增「工厂页类目」，并将 FAQ 页的「FAQ 类别」迁入类目管理（只迁 UI 不迁表）；图片管理的「工厂图片」页签合并进「首页配置 → 工厂展示」页签；迁移 038 复用 `factory_image` 加 `category_id` 并复制现有 5 张旧厂图为默认类目页面图；不新建图库表；本地 L0–L3 + 线上验收后上线。

## 2. 现状核查（证据）

### 2.1 竞品实测（Playwright，2026-12-31；资源偶发 429，数值来自 HTML/CSS/计算样式/已加载元素）
| 项 | 实测值（1920 / 1440 / 1024 / 390） | 依据 |
|---|---|---|
| 内容容器 | 1464 / 1200 / 1004 / 382；x=228/120/10/4（无水平内边距；≤1280 为 98%） | 竞品 `style02.css .layout` + 实测 rect |
| 首图 Banner | 全宽无叠加文字；高 400/300/240/240；natural 1920×400，`object-fit:cover`；≤1024 min-height 240 裁切 | `.head_bn_item img{min-height:240px;object-fit:cover}` + 实测 |
| 面包屑 | 全宽 #efefef，padding 11px 0（条高 60/60/60/61）；18px/38px（≤1280 16px）；首项 #202020、其余 #ff9055、`>` 分隔 margin 0 5px；Home > About Us > Company Environment | `.path_bar` CSS + 实测 |
| 页面标题 | `h1.page_titlepp` 居中 32px/700/48px #212121，margin 30px 0 | CSS + 实测 |
| 分类标题 | 20px/700/30px #666，左对齐，margin 0（竞品用内层 h1；我方用 h2 保页面 H1 唯一，样式相同） | `.fl-rich-text h1` 实测 |
| 正文区 | `.entry` padding 15px 0、color #666；`p{margin:0;padding:8px 0;font-size:16px;line-height:1.8}` | `.entry` CSS |
| 图片区 | 按用户确认采用**PC 双列 / 移动端单列**：PC 两列等宽、gap 20px；图片原比例 `width:100%;height:auto` 不裁切；奇数最后一张占左列半宽不拉伸；无可见说明文字，caption 仅 alt；点击灯箱看原图。竞品结构：Manufacturing Facility 5 张、laboratory 2 张 | 用户确认 + 竞品 HTML/CSS/实测（图自然比例 2000×1333） |
| 底部询盘 | 竞品有 `.ct-inquiry-form`（提示语 20/40 #ff9055）；**本方案不做** | 用户确认不要 |
| 字体 | 竞品 `Montserrat_Regular`；我方已有 `Montserrat/MontserratDetail` woff2 | 实测 + `frontend/src/style.css:1-40` |

### 2.2 我方现状
- `frontend/src/views/Public/Factory.vue:1-130`：旧版 `SubHead` + 能力四卡 + 三列 4:3 画廊 + 认证 + CTA；读取 `api.factoryImages.forFactory()` 与旧 `factory.*` 文案。
- `HomeContent.vue:119-141,285-291,339-347`：首页配置「工厂展示」区块目前只有勾选前 4 张 `type=factory` 图片（`factoryPick`/`factorySelection`），点击保存本区块批量写 `showOnHome`；图片上传/编辑/删除引用仍在图片管理。
- `ImageManager.vue:5-39,155-190,416`：图片管理 4 个页签（工厂图片/导航 Logo/页面单图/所有图片）；「工厂图片」tab 对 `type=factory` 做完整 CRUD，含旧「工厂页」tag 与 `showOnFactory` 勾选；「页面单图」关联页面 select 仅 home/about/products，缺 factory（`getPageLabel` 已有 factory，后端 `/api/page-heroes/factory` 已存在）。
- `Settings.vue:281-318`：「其他页面文案」4 页签之一「工厂页文案」维护旧版 `factory.hero.*/cap.*/gallery.*/cert.*/cta.*/seo.factory.*`。
- `Categories.vue:16-17,67-100,213` 仅产品/新闻两类；后端 `Category.type` 为 varchar，`CategoryServiceImpl.findByType` 通用支持 `type+PUBLISHED+sort asc`；仅 PRODUCT 有导航归属/下线校验；无类型白名单、删除不查关联图片。
- `Faq.vue` 3 页签（问答管理/FAQ 类别/页面文案）；FAQ 类别底层为独立 `faq_category` 表（id/name/slug/sort/status/deleted），`faq_item.category_id` 关联其 id；接口 `/api/admin/faq/categories`，权限 `faq.view/faq.manage`；`Faq.vue` 含类别列表与新增/编辑/下线确认/删除逻辑（删除被 `FaqService` 校验有关联问答时拦截）。
- `FactoryImage.java`：`id,imageUrl,caption,title,subtitle,linkUrl,sort,type,page,showOnFactory,showOnHome,enabled,createTime,updateTime,deleted`，无 `category_id`；`ImageReferenceServiceImpl` 遍历全部 `factory_image` 行统计引用。
- 线上数据：`/api/factory-images/for-factory` 5 张旧厂图（Warehosue/Production Workshop/Welding，sort 0-4）；无 `page-hero page=factory` 记录；无 FACTORY 类目；FAQ 类别/问答有现有数据。
- `/factory` 已在路由（`router/index.ts:36`）与预渲染 26 路由；导航 `PublicHeader.vue:164` 已为 `Company Environment -> /factory`。素材：`public/images/about/about-banner.jpg`、`factory-workshop-1/2/3.jpg`、`factory-warehouse.jpg`、`factory-welding.jpg`、`contact-banner.png`。

## 3. 目标与非目标

### 目标
1. `/factory` 按竞品重写：全宽首图（clamp 240–400、cover）、面包屑、居中 H1、类目分类图片（PC 双列 gap 20px / ≤640 单列 gap 20px、原比例、奇最后一张半宽左对齐）、灯箱、空状态；**不做询盘区**；四视口（1920/1440/1024/390）无横滚、无破图。
2. 分类展示：类目管理新增「工厂页类目」（`category.type=FACTORY`，名称/排序/发布状态）；页面图存 `factory_image`（`type=factory-env` + 新增 `category_id`，图片 URL/说明 alt/排序/启用）；前台按类目 sort、类目内图片 sort 展示；草稿/下线类目、禁用图片不显示；空类目不显示（全空显示 `company.page.empty`）。
3. 后台新增「**Company页配置**」（`/admin/page-config/company`，页面标题 Company页配置）：首图、页面文字/SEO、按类目分组的页面图 CRUD/排序。
4. **工厂图片管理合并**：图片管理移除「工厂图片」页签（4→3：导航 Logo/页面单图/所有图片）；在「首页配置 → 工厂展示」页签内嵌工厂图片管理（上传/图片库、编辑说明/排序、删除引用、分页/计数）并与现有「首页展示（最多 4 张）」勾选/保存合并；旧 `showOnFactory` 勾选/tag 移除。
5. **FAQ 类别迁入类目管理**：类目管理新增第 4 页签「FAQ 类目」，复用现有 `faq_category` 表/接口/权限/校验，只迁 UI 不迁表；FAQ页配置移除「FAQ 类别」页签（3→2：问答管理/页面文案）。
6. 迁移 038：`factory_image` 加 `category_id`+索引；建默认工厂页类目「Manufacturing Facility」；把现有 5 张 `show_on_factory=1` 旧图复制为 `factory-env` 页面图（旧行保留，首页工厂展示不受影响）。图片引用统计覆盖新图；审计/自动重建沿用规范。

### 非目标
不改 `/factory` 路由与导航；不改产品/新闻类目逻辑；不改 Home 其他区块/About/Contact/News；不删除旧 `factory.*` 键与旧 `factory_image` 行；不做询盘区/表单；不做多语言/视频/Schema 新类型/新水印模块；不重构图片上传/回收站/水印；不把 FAQ 类目合并进 `category` 表。

## 4. 备选方案对比表

| 决策 | 方案 A（推荐/已确认） | 方案 B | 方案 C |
|---|---|---|---|
| 页面图存储 | **复用 `factory_image` + 新增 `category_id`，`type=factory-env`**：复用实体/CRUD/上传/引用统计/图片管理全图与清理；迁移只加列+映射 | 新建 `factory_page_image` 表：需新 entity/mapper/service/controller、引用/清理改造，成本高 | 存 category JSON/settings：难上传排序、无引用保护 |
| 首图存储 | **复用 `factory_image type=page-hero, page=factory`**：已有 PageHeroController/factory、getPageLabel；与图片管理同源 | 新 settings key：与图片管理割裂、清理无引用保护 | 新表：过重 |
| 工厂图片管理 | **并入首页配置→工厂展示页签**（内嵌图片 CRUD+首页展示勾选），图片管理移除工厂图片 tab | 保留图片管理工厂图片 tab 只服务首页：入口分散、用户要求合并 | 工厂图片完全放图片管理、首页只读：不合并，未采纳 |
| 类目体系 | 复用 `category` 表 `type=FACTORY`；**FAQ 类目只迁 UI 到类目管理**，保留 `faq_category` 表/接口/权限 | FAQ 类目并入 `category` 表：需 `faq_item.category_id` 数据映射与关联改造，风险大 | FAQ 类别留在 FAQ 页：用户要求迁出，未采纳 |
| 图片排版 | **PC 双列 gap 20px / ≤640 单列；原比例不裁切；奇数最后一张半宽左对齐** | 单列全宽（首轮方案，已按用户确认改为双列） | 双列裁切统一比例：违背原比例偏好 |
| 询盘区 | **不做**（用户确认） | 复用 Contact 表单：用户明确不要 | — |

## 5. 用户操作路径

- **公司页类目**：后台→类目管理→「工厂页类目」tab→添加类目（名称如 Manufacturing Facility/Laboratory、排序、状态 发布/草稿）；编辑/排序/下线/发布/删除（有页面图时 409 提示先删除或迁移）。
- **公司页图片/首图/文案**：后台→「Company页配置」：
  - 首图卡片：上传/图片库选择/恢复默认/清空；建议 1920×400；
  - 页面文案与 SEO：页面标题（默认 Company Environment）、面包屑 About Us（默认 About Us）、空状态文案、SEO 标题/描述（复用 `seo.factory.*`）+ 各字段恢复默认；
  - 页面图：按工厂页类目分组展示卡片（缩略图、排序、说明、编辑、删除引用）；每组「新增图片」→上传/图片库选择、说明(alt)、排序、所属类目；只读禁用；未保存离开确认；吸底操作条。
- **首页工厂展示图片**：后台→首页配置→「工厂展示」tab：列表展示全部 `type=factory` 图片（缩略图、说明、排序、首页展示 checkbox、编辑/删除引用），右上「添加工厂图片」弹窗上传/图片库、说明、排序；勾选「首页展示」最多 4 张，点底部「保存本区块」保存 showOnHome（与原流程一致）；图片增删改即时保存（沿用现有接口/审计/重建）；区块说明更新「仅用于首页工厂展示；Company Environment 页面图片请到 Company页配置管理」。
- **FAQ 类目**：后台→类目管理→「FAQ 类目」tab：列表（类别名称/Slug/排序/状态/操作），新增/编辑（名称、Slug、排序、状态）、下线确认、删除（有问答时沿用现有拦截提示）；FAQ页配置仅剩「问答管理」「页面文案」两 tab，新增问答仍可选类别/筛选。
- **图片管理**：仅剩「导航 Logo / 页面单图 / 所有图片」；页面单图关联页面增加 `Factory`（与 Company页配置首图同记录）；所有图片保留「首页工厂图片」筛选与引用显示。
- **前台 `/factory`**：首图 → Home > About Us > Company Environment → Company Environment H1 → 各类目标题 + 双列/单列图片（点击灯箱）→ 页脚；保存后入队重建约 2–10 分钟，同时 onMounted 实时重拉数据。

## 6. 文件级改动清单

### 后端/迁移
- `db.changelog-master.xml`：changeSet `038-company-page-env`
  - `ALTER TABLE factory_image ADD COLUMN category_id BIGINT NULL AFTER page`；`CREATE INDEX idx_factory_image_category ON factory_image (category_id)`。
  - 幂等创建 `category`：`type='FACTORY', name_en='Manufacturing Facility', slug='manufacturing-facility', sort=1, status='PUBLISHED', deleted=0, published_at=NOW()`（按 type+slug 不存在才插入）。
  - 幂等复制旧图：`type='factory' AND show_on_factory=1 AND deleted=0` 行，如无同 URL 的 `factory-env` 行则插入 `type='factory-env', category_id=<默认类目>, image_url/caption/sort 同源, enabled=1, show_on_factory=0, show_on_home=0, deleted=0`。
- `entity/FactoryImage.java`：新增 `Long categoryId`。
- 新增 `controller/CompanyPageController.java`：
  - 公开 `GET /api/company-page`（SecurityConfig permitAll）：返回 `{heroImage, categories:[{id,nameEn,slug,sort,images:[{id,imageUrl,caption,sort}]}]}`；hero 取 `page-hero,page=factory,enabled!=false` 首条 imageUrl，否则 `/images/about/about-banner.jpg`；categories 仅 `FACTORY+deleted=0+PUBLISHED` 按 sort/id asc；images 仅 `factory-env+category_id+enabled!=false+deleted=0` 按 sort/id asc。
  - `GET/PUT /api/admin/page-content/company`（settings.view / settings.edit）：白名单 `company.page.title`、`company.page.breadcrumb.about`、`company.page.empty`、`seo.factory.title`、`seo.factory.description`（**无询盘键**）；未知键/超长（标题/面包屑≤200、空状态≤500、SEO 标题≤200、描述≤2000）400；审计「更新Company页配置」；changed>0 入队 SETTING。
  - `GET /api/admin/company-page`（settings.view）：文本配置 + hero 记录 + 全部 FACTORY 类目（含草稿/下线）+ 各自 `factory-env` 图片。
  - `PUT /api/admin/company-page/hero`（settings.edit）：`imageUrl` 必填≤500、须 `/uploads/` 或站内 `/images/`；upsert `factory_image(type=page-hero,page=factory)`；审计「更新Company页首图」；入队 IMAGE。
  - `POST/PUT/DELETE /api/admin/company-page/images[/{id}]`（settings.edit）：校验 `categoryId` 为 FACTORY 类目、imageUrl 必填合法、caption≤200、sort 非负整数；强制 `type='factory-env'`；删除仅删引用行（不删文件）；审计「更新Company页配置：新增/更新/删除页面图」；入队 IMAGE。
- `CategoryController/CategoryServiceImpl`：类型白名单 `PRODUCT/NEWS/FACTORY`（其他 400）；FACTORY 校验 nameEn 必填≤80、sort≥0、状态 DRAFT/PUBLISHED；删除 FACTORY 类目前校验 `factory-env` 图片数>0 → 409「该工厂页类目下仍有 N 张图片，请先删除或迁移图片」；发布/下线/排序沿用重建入队。
- `ImageReferenceServiceImpl`：`factory-env` 归 `"factory"` 类、label「Company页图片：caption」；`factory` label 调整「首页工厂图片：caption」；page-hero factory 保持「页面背景图：Factory」。
- `PublicSettingController`：增加 3 个新 `company.page.*` 键；`seo.factory.*` 已存在；旧 `factory.*` 保持不动。
- `SecurityConfig`：`/api/company-page` permitAll。
- 后端硬件/权限不变：`/api/admin/factory-images` 仍负责 `type=factory` 首页工厂图片 CRUD（HomeContent 内嵌继续调用）；`/api/admin/faq/categories` 仍为 FAQ 类目接口（权限/逻辑不变）。

### 前端
- 重写 `views/Public/Factory.vue`：竞品结构；PC≥641 双列 gap 20px / ≤640 单列 gap 20px；容器按 `--yq-container` 但页面内不设 24px 水平 padding（1464/1200/98%）；首图 `height:clamp(240px,20.833vw,400px);img width/height 100% object-fit:cover`；面包屑/标题/分类标题/entry 精确样式；图片 `width:100%;height:auto`；灯箱（点击、Esc、上一张/下一张）；空状态 `company.page.empty`；**无询盘区**；`useSsrData` 读 `company.page.settings` + `company.page.data`，onMounted 重拉；`useHead` 用 `seo.factory.*`。
- 新增 `views/Admin/CompanyConfig.vue`（路由 `/admin/page-config/company`，页面标题「Company页配置」）：首图卡片（预览/上传/图片库/恢复默认）；页面文案与 SEO 5 字段（标题、面包屑 About Us、空状态、SEO 标题、SEO 描述）+恢复默认；页面图按类目分组：卡片（缩略图/排序/说明/编辑/删除引用）、每组「新增图片」、空类目提示、跳转类目管理；图片弹窗（上传/图片库、说明、排序、所属类目）；只读禁用；未保存离开 ConfirmDialog；吸底操作条。上传首图模块 `background`、页面图模块 `factory`（沿用现有上传水印模块）。
- 新增 `components/Admin/FactoryImageManager.vue`（嵌入 HomeContent 工厂展示区块）：
  - 展示 `type=factory` 全量工厂图片（分页/计数），每项：缩略图、说明、排序、checkbox「首页展示」、编辑、删除引用；「添加工厂图片」按钮→弹窗（上传/图片库、说明、排序）→调现有 `api.factoryImages.create/update/delete` 即时保存并入队重建；
  - checkbox 绑定父组件 `factorySelection`（最多 4 张限制/超限提示保留），由 HomeContent 现有「保存本区块」批量写 `showOnHome`；图片 CRUD 后 reload 列表并保留当前勾选；
  - 权限：编辑/上传/删除按钮按 `image.create/image.edit/image.delete` 控制，checkbox/保存按 `settings.edit` 控制；只读样式；
  - HomeContent.vue：用该组件替换原 factoryPick 列表与图片占位，更新区块 intro/placeholder 文案；保留 `.factory-count` 文案「已选 n / 4」以兼容现有测试与用户提示；模板 images 区对 factory 不显示“没有图片”占位。
- `views/Admin/ImageManager.vue`：移除「工厂图片」tab（4→3：导航 Logo/页面单图/所有图片）及对应面板/弹窗类型 `factory`/showOnFactory 逻辑与 `factoryImages` 状态（如被其他块共用则清理）；`allFilters` 的工厂项 label 改「首页工厂图片」；页面单图 page-hero 关联页面 select 增加 `<option value="factory">Factory / Company 页顶部大图（1920×400，与 Company页配置共用）</option>` 与提示；`openModal` 清理已移除的 factory 分支。
- `views/Admin/Categories.vue`：新增类型 `FACTORY` + 第 4 页签「FAQ 类目」：
  - tab 顺序：产品类目 / 新闻类目 / 工厂页类目 / FAQ 类目；页签显示按权限（产品/新闻/工厂页需 category.view，FAQ 需 faq.view）；
  - 工厂页类目：复用类目模态，类型三选（编辑已有类目锁定类型），仅显示名称/排序/状态；校验名称必填≤80/排序非负；隐藏 navGroup/image/description/params/content 等；
  - FAQ 类目：复用 `api.faq.categories/create/update/delete`，列表列 名称/Slug/排序/状态/操作，弹窗字段 名称(≤120)/Slug(留空自动)/排序/状态；保留下线二次确认（`ConfirmDialog`）、有关联问答删除拦截提示、审计；空状态「暂无 FAQ 类目」；
  - 新增按钮/吸底操作条按当前页签切换（产品/新闻/工厂页：添加类目；FAQ 类目：新增类别）；产品参数按钮仅产品页签显示。
- `views/Admin/Faq.vue`：移除「FAQ 类别」页签与相关模态/函数（3→2：问答管理/页面文案）；保留类别列表加载用于问答筛选/新增问答类别下拉；上下线/删除仅针对问答；新增问答无类别时提示去「类目管理→FAQ 类目」添加。
- `views/Admin/Settings.vue`：移除「工厂页文案」页签（其他页面文案 4→3：全局文案/公司信息/产品页文案）；旧 factory.* 键不再展示。
- `router/index.ts`：新增 `/admin/page-config/company`（`settings.view`）；`/admin/categories` 前缀权限改为 `category.view` 或 `faq.view` 任一可进入（页面内再按权限显示页签）；`utils/auth.ts`：页面组菜单新增「**Company页配置**」（`/admin/page-config/company`, settings.view；建议顺序 首页配置→About页配置→Contact页配置→News页配置→Company页配置→FAQ页配置→其他页面文案→导航管理；菜单 19 项）；类目管理菜单权限改为 category.view 或 faq.view 任一（菜单可访问性 helper 支持 OR）；`Admin/Roles.vue` settings.view 展示名同步「首页/About/Contact/News/Company/其他页面文案」。
- `api/index.ts`：新增 `companyPage`（publicGet/adminGet/saveConfig/saveHero/createImage/updateImage/deleteImage）；其余复用现有 `factoryImages`/`faq`。

### 测试/文档
- 新增 `scripts/local-test/admin-company-page-test.mjs`（Company页配置+工厂页类目+首页工厂展示合并+FAQ类目迁移入口+权限负向）；`factory-public-layout-test.mjs`（前台四视口双列/单列布局/灯箱/空状态/回退）；`scripts/online-test/company-page-online-test.mjs`。
- 更新回归：`admin-about-page-test.mjs`、`admin-news-page-test.mjs`、`admin-faq-page-test.mjs`、`admin-p3b-functional-test.mjs`（Settings 4→3、FAQ 3→2、首页工厂区块新结构）、`image-pagination-test.mjs`、`image-cleanup-batch-test.mjs`（ImageManager 3 tab、工厂 tab 移除）、`req49-extra-test.mjs`（首页区块结构/工厂截图若涉及）、`header-faq-contact-online-test.mjs`、`news-page-online-test.mjs`（Settings 3 页签、FAQ 相关若涉及）、route sweep req41/req47（26 路由）、e2e。
- 文档：`spec/req52-company-environment-page/execution.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`（本地 ignore）；截图 `docs/competitor-ref/company-environment-*`、`docs/ours-ref/factory-req52-*`、`docs/ours-ref/factory-online-req52-*`、`docs/admin-ref/company-config-{1440,390}.png`、`docs/admin-ref/company-categories-{1440,390}.png`、`docs/admin-ref/home-factory-images-{1440,390}.png`、`docs/admin-ref/categories-faq-{1440,390}.png`。

## 7. 数据与权限影响

- **迁移**：`038-company-page-env`（总 changeSets 37→38）：加可空 `category_id`+索引；插入默认 FACTORY 类目 Manufacturing Facility；复制现有 5 张 `showOnFactory` 旧图为 `factory-env`（旧行保留，首页工厂展示不变）；幂等；上线前备份 `/opt/yqmetals/backup/req52-before-<日期>.sql`。
- **settings 键**：新增 `company.page.title`（默认 Company Environment）、`company.page.breadcrumb.about`（默认 About Us）、`company.page.empty`（默认 `Company environment photos are being updated. Please check back soon.`）并加入公开接口；复用 `seo.factory.title/description`；旧 `factory.hero/cap/gallery/cert/cta/empty` 键保留 DB 但不再渲染/不展示；无询盘提示键。
- **权限**：
  - `/factory`、`/api/company-page` 公开。
  - `/admin/page-config/company` 入口 `settings.view`；文本/首图/页面图写 `settings.edit`；上传复用 `/api/admin/uploads/image`（`image.create/docs.create`，无权限隐藏/禁用上传，沿用 About/Contact 现状）。
  - 首页配置→工厂展示内嵌图片 CRUD 沿用现有 `/api/admin/factory-images`（`image.create/edit/delete`）；`showOnHome` 勾选保存沿用现有 `settings.edit`+`image.edit` 调用（HomeContent 原实现如此）；UI 按权限隐藏/禁用，无权限账号只读。
  - 类目管理：入口 `category.view` 或 `faq.view` 任一；页签按权限显示（产品/新闻/工厂页需 category.view；FAQ 需 faq.view）；编辑/删除/新增各按 category.create/edit/delete 或 faq.manage；FAQ 接口权限不变。
  - FAQ 页配置：入口 `faq.view`；问答写 `faq.manage`；页面文案 `faq.view/faq.page.edit` 不变。
  - SALES 等无相关权限不可访问。
- **审计/重建**：Company页文本→「更新Company页配置」；首图→「更新Company页首图」；页面图→「更新Company页配置：新增/更新/删除页面图」；首页工厂图片沿用现有 factory-images 审计/IMAGE 重建；类目/FAQ 类目沿用现有审计/重建。
- **兼容/引用**：`factory-env` 计入图片引用（归 factory 类），图片清理不误删；删页面图只删引用行；旧 `/api/factory-images/for-factory` 与 `showOnFactory` 字段保留兼容但新页不读；FAQ `faq_category`/`faq_item` 数据与接口不变；旧 factory.* 键保留。

## 8. 测试用例矩阵

| 编号 | 场景 | 数据/步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|
| L0 | 迁移/构建 | 本地 3307 执行 038；8086/5190；typecheck/mvn/build+prerender | 总 changeSets 38；默认类目+5 复制图；26 路由；无控制台错误 | 命令+日志 | 停服务清日志 |
| A-L1 | 菜单/权限/只读 | admin 看菜单/路由；建临时只读角色（settings.view+dashboard.view）及仅 faq.view 角色访问 | 菜单 19 项含「Company页配置」；其他页面文案 3 页签；FAQ页配置 2 页签；类目管理 4 页签（按权限显示）；只读按钮禁用/输入只读；写接口 403；非法类型 400 | `admin-company-page-test.mjs` | 删除临时角色/用户 |
| A-L2 | 工厂页类目 CRUD | 类目管理→工厂页类目：新增 Mfg/Lab 发布 + 草稿；编辑名称/排序；下线/发布；删空；删带图 | adminList 含草稿；公开 `list/FACTORY` 仅发布 sort asc；草稿不出现；带图删 409 含图片数；审计/重建入队；类型变更禁用 | 同上 | 删除新建类目 |
| A-L3 | FAQ 类目迁移 | 类目管理→FAQ 类目：新增 marker 类别、编辑名称/Slug/排序、下线确认/取消、删除空类别；新建关联问答后删除拦截；FAQ页访问；仅 faq.view 角色访问类目管理 | 列表/弹窗/操作正常；FAQ 页仅 2 页签且问答筛选/新增可选该类目；有关联问答删除被拦截提示；faq.view-only 账号可进入类目管理仅见 FAQ 类目页签且 CRUD 按 faq.manage 禁用；审计记录；既有 FAQ 数据/前台 FAQ 不变 | 同上 | 删除测试 FAQ 类别/问答；恢复原数据 |
| A-L4 | Company页配置文本/首图 | UI 填页面标题/面包屑/空状态/SEO 标题/描述 marker→保存；上传 1 张首图→保存→恢复默认/清空 | admin/public 键=marker；公开 `/api/company-page` hero=上传 URL 且记录 `page-hero/page=factory`；无记录回退默认图；非法键/超长 400；审计「更新Company页配置」「更新Company页首图」 | 同上 | 恢复原值/原 hero；删除临时记录/上传图 |
| A-L5 | 页面图 CRUD | Mfg 新增 3 张（sort 2/1/3）、Lab 2 张；编辑 caption/sort/移动类目；删除 1 张；负向：缺图、PRODUCT/NEWS/不存在类目、负 sort、超长 caption | 后台/公开 Mfg 3 张按 1/2/3、Lab 2 张，总数准确=5 且可加载；错误 400；删除后引用行消失；`/api/admin/factory-images/all` 标为已引用；审计齐全 | 同上 | 删除测试图与类目；drift=0 |
| A-L6 | 首页工厂展示合并 | 首页配置→工厂展示：上传/新增 2 张 type=factory 图片（弹窗）、编辑说明/排序、勾选首页展示（已有 4 张时第 5 张不可选/提示）、保存本区块、删除引用；图片管理查看 | 区块内列表/弹窗/分页/计数正常；新增/编辑/删除即时保存并重建；showOnHome 保存后首页工厂展示取前 4 张且顺序正确（1440/390）；图片管理只剩 3 页签且无「工厂图片」tab，所有图片仍能看到工厂图及引用；无权限按钮禁用/403；`showOnFactory` 勾选/tag 不再出现 | 同上 + `admin-p3b-functional-test.mjs` | 删除测试工厂图；恢复 showOnHome 快照；drift=0 |
| P-L1 | 前台四视口布局 | 测试类目+5 图（3 张 2000×1333、2 张异比例）打开 `/factory`，测 1920/1440/1024/390 | 容器 1464/1200/1004/382；首图高 400/300/240/240、cover、无叠字；面包屑条高 60/60/60/61、18/38（≤1280 16）、#efefef/#202020/#ff9055、3 项；H1 唯一 32/700/48 #212121 居中 margin30；分类标题 20/700/30 #666 左对齐按 sort、草稿/空类目隐藏；PC≥641：2 列等宽（722/590/492）、gap 20px、奇数最后一张半宽左对齐；390 单列宽 382、gap 20；所有图片宽=列宽、height=width×原比例(±1)、无可见 caption、alt=caption、无灯箱外露；无询盘区；无横滚无破图无 JS 错误 | `factory-public-layout-test.mjs` | 删除测试类目/图；恢复 settings；4 视口截图 |
| P-L2 | 空状态/回退/交互 | 下线类目/禁用图片/无内容状态；hero 缺失；点图/Esc/上下张/遮罩关闭 | 无内容显示 `company.page.empty` 且 H1=1；hero 回退 `/images/about/about-banner.jpg`；灯箱打开/关闭/上一张下一张正常；页面无询盘区 | 同上 | 恢复状态 |
| R-L1 | 回归 | admin-about/news/faq/p3b、image-pagination、image-cleanup、req49、route sweep req41/req47、e2e、build | Settings 4→3/FAQ 3→2/图片管理 4→3/工厂展示新区块断言更新后全过；图片引用/清理通过；`/factory` 200；26 路由；e2e 14/14 | 既有脚本 | 各脚本快照恢复 |
| O-L0/L1 | 线上冒烟/只读+最小写入 | 部署后容器/`/api/company-page`/`/factory`/Liquibase；线上 1920/1440/390 只读；临时 1 类目+1 图（复用已有 `/uploads/` URL，不上传）+文本 marker→验证→删除/恢复；FAQ 类目/工厂图片只读核对 | 容器 healthy、总 38、默认类目+5 图可见；线上布局数值同 P-L1（含双列/单列）；marker 实时生效；删除无残留 drift=0；菜单/权限/页签符合；避开重建窗口；截图 | `company-page-online-test.mjs`、route-sweep-online、e2e-l3-online、req7-seo-test、更新后的 Settings/FAQ 相关线上脚本 | 删除临时类目/图、恢复 settings |

## 9. 风险评估与回滚

- **竞品资源 429/受限**：实测基于 HTML/CSS/计算样式+已加载图；双列排版按用户确认执行；验收用几何/样式断言+本地真实图，不依赖竞品图片。
- **旧图复制双引用**：旧 `factory` 与新增 `factory-env` 同行文件均计入引用，清理不误删；旧行保留，回滚零数据损失。
- **首页工厂图片合并**：HomeContent 内嵌 CRUD 与 saveBlock 的 showOnHome 状态需协调：图片 CRUD 即时保存后 reload 保留当前勾选；超过 4 张沿用提示/阻止；旧图片管理 factory 代码移除后需清理 `openModal`/`onFileSelect`/`modalModuleCode`/`getPageLabel` 引用与相关测试；`image-pagination-test`/`image-cleanup-batch-test` 页签数需同步。
- **FAQ 类目迁移**：只迁 UI 不迁表，`faq_item.category_id` 关联保持；仅 faq.view 账号入口兼容放宽（菜单/路由 OR 权限）；`FaqService` 删除拦截/下线确认/审计沿用；需同步 admin-faq/admin-menu 等回归。
- **权限差异**：上传需 `image.create`；首页工厂图片 CRUD 需 image.*；Company页写需 settings.edit；UI 按权限隐藏/禁用，测试覆盖只读/仅 faq.view 角色。
- **首图双入口**：Company页配置与图片管理页面单图共用 `page-hero/page=factory`，upsert 同一记录，历史多条归一。
- **SSR/重建延迟**：保存入队重建；页面 `useSsrData`+onMounted 重拉；线上测试 `waitForFunction` 等 marker 并避开自动重建容器切换（防 521）。
- **图片双列/移动端**：PC 2 列 gap 20、奇数最后一张左列半宽；≤640 单列 gap 20；图片原比例 `width:100%;height:auto` 不裁切（符合原比例偏好）；首图固定 clamp 高度 cover。
- **回滚三层**：代码 revert/切 `deployed_sha`；配置旧键+旧行保留，恢复旧 `Factory.vue` 与旧 ImageManager/Faq/Categories 代码即回旧版；数据迁移仅加可空列+新增类目/复制行，旧代码可忽略；必要时用备份恢复。

## 10. 耗时与 token 预估

- 后端（迁移 038 + CompanyPageController + Category/引用/公开键）：约 1.0–1.5h。
- 前台 `Factory.vue` 重写（含双列/单列/灯箱/空状态，无询盘）：约 1.0–1.5h。
- 后台：`CompanyConfig.vue` + `FactoryImageManager.vue` 合并首页工厂展示 + 类目管理工厂页类目/FAQ 类目迁移 + Settings/ImageManager/FAQ/router/auth/api：约 2.0–2.5h。
- 本地测试（新脚本 3 个 + 约 8 个回归更新）+ 截图对比 + 修复：约 1.5–2.0h。
- 上线部署备份 + 线上验收 + 文档/记忆回写：约 1.0–1.5h。
- 合计约 **6.5–9 小时**；token 约 **550k–750k**（含调研/实现/测试/线上验收）。

## 11. 可量化验收标准

1. `/factory` 四视口：容器 1464/1200/1004/382；首图高 400/300/240/240、cover、无叠字；面包屑条高 60/60/60/61、18/38（≤1280 16）、#efefef/#202020/#ff9055、3 项；H1 唯一 32/700/48 #212121 居中 margin 30px 0；分类标题 20/700/30 #666 左对齐按 sort；PC≥641 双列（列宽 722/590/492、列/行 gap 20px、奇数最后一张半宽左对齐），≤640 单列宽 382 gap 20px；图片宽=列宽、高按原比例(±1px)、无可见 caption、alt=caption、灯箱正常；**无询盘区**；无横滚、碎图 0、无 JS 错误。
2. 分类/空状态：发布类目按 sort、草稿/下线/空类目不显示（全空显示 `company.page.empty` 且 H1=1）；类目内图片 sort 升序、禁用不显示；图数后台=前台（测 N 显 N）；图片引用统计把新图列为已引用。
3. 后台：菜单 19 项含「Company页配置」；其他页面文案 3 页签（无工厂页）；FAQ页配置 2 页签（无 FAQ 类别）；图片管理 3 页签（无工厂图片，页面单图含 Factory）；首页配置→工厂展示含内嵌工厂图片 CRUD + 首页展示 ≤4 勾选/保存，图片管理与首页展示功能合并完成；类目管理 4 页签（产品/新闻/工厂页/FAQ 类目）且 FAQ 类目增改排序下线删除/拦截/审计正常；Company页配置含首图、5 文本/SEO 字段、按类目分组页面图 CRUD/排序；只读/仅 faq.view 权限行为正确；非法输入 400。
4. 数据/API：Liquibase 038 成功（总 38）；默认类目+5 复制图存在；`GET /api/company-page` 结构/排序/hero 回退正确；公开 settings 含 3 新键；迁移幂等；旧 factory.*、旧 factory_image 行、FAQ 数据保留。
5. 测试：本地 `admin-company-page-test`（≥100 断言）、`factory-public-layout-test`（≥80 断言）与所有更新后回归全过；线上 `company-page-online-test`（≥35 断言）、route-sweep-online、e2e-l3-online、req7-seo-test、更新后的 Settings/FAQ 相关线上脚本全过；写入恢复 drift=0。
6. 截图/文档：`docs/competitor-ref/company-environment-{1920,1440,390}.png`、`docs/ours-ref/factory-req52-{1920,1440,390}-*.png`、`docs/admin-ref/company-config-{1440,390}.png`、`company-categories-{1440,390}.png`、`home-factory-images-{1440,390}.png`、`categories-faq-{1440,390}.png`、`docs/ours-ref/factory-online-req52-{1920,1440,390}.png`；execution/规范/计划回写；停端口清理临时数据。

## 12. 上线步骤与线上验证清单

1. 你最终确认本方案 → 方案状态改已确认，重读 `AGENTS.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、`FEATURE-EXECUTION-PLAN.md`。
2. 后端：迁移 038 + FactoryImage.categoryId + CompanyPageController + Category/引用/PublicSetting/SecurityConfig；`mvn package`。
3. 前端：Factory.vue 重写、CompanyConfig.vue、FactoryImageManager.vue、HomeContent/ImageManager/Categories/Faq/Settings/router/auth/api；`npm run typecheck`、`npm run build`（`VITE_SSR_API_BASE=http://127.0.0.1:8086/api`，26 路由 prerender）。
4. 本地：3307 迁移 038 + 8086/5190；新脚本 `admin-company-page-test`、`factory-public-layout-test` 跑全；更新并回归 about/news/faq/p3b/image-pagination/image-cleanup/req49/route sweeps/e2e；截图门禁后采集。
5. 仅暂存 REQ-52 相关文件提交；SSH 推送 `ssh://git@github.com/sfcoolboy/yqwiremesh.git main`；`node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <sha>` 等 success。
6. 生产备份：远端脚本（LF 上传/sed 去 CRLF）`docker exec yq_db mysqldump ...` → `/opt/yqmetals/backup/req52-before-<日期>.sql`；服务器 `git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`；确认容器 healthy、Liquibase 038（总 38）、`deployed_sha`=提交。
7. 线上 L0：`/factory` 200、`/api/company-page` 200、默认类目+5 复制图、菜单/页签、H1=1、无横滚、`/admin/login` 正常。
8. 线上 L1/L2/L3：`company-page-online-test.mjs`（只读 1920/1440/390 双列/单列布局 + 最小写入 marker/临时类目图→恢复 drift=0 + 截图）；`route-sweep-online.mjs`；`e2e-l3-online-test.mjs`；`req7-seo-test.mjs`；更新后的 `header-faq-contact-online-test.mjs`/`news-page-online-test.mjs`（Settings 3 页签、FAQ 2 页签/类目迁移核对）；写入测试串行避开自动重建窗口。
9. 回写 `execution.md`、`ADMIN-DESIGN-SPEC.md`、`UI-INTERACTION-SPEC.md`、本地 `FEATURE-EXECUTION-PLAN.md`、记忆；提交文档并推送确认 Actions success；停本地 8086/5190、清理临时脚本/日志/数据；提醒删除临时密码文件。

## 本轮已确认（2026-12-31 第三轮）
- 首图、菜单/文案归属（菜单名「Company页配置」）、无底部询盘区、PC 双列 gap 20px / 移动端单列、FAQ 类目纳入本次（只迁 UI 不迁表）、图片管理工厂图片页签并入首页配置→工厂展示。

## 唯一待确认
- 请确认本完整方案（特别确认：图片管理移除工厂图片页签并合并到首页工厂展示、类目管理含 4 页签、FAQ页配置 2 页签、菜单「Company页配置」19 项）。确认后立即执行。
