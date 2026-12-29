# About 页改版执行方案（对标 slocable.com.cn/about-us/）

- 日期：2026-12-29
- 状态：待用户确认，确认前不改业务代码
- 目标页面：`/about`
- 竞品参考：`https://www.slocable.com.cn/about-us/`
- 参考资产（已落盘）：
  - 竞品 1440 顶部/整页：`docs/competitor-ref/about-sloco-1440-top.png`、`about-sloco-1440-full.png`
  - 竞品 390 顶部/整页：`docs/competitor-ref/about-sloco-390-top.png`、`about-sloco-390-full.png`
  - 竞品分节截图 1440/390：`docs/competitor-ref/about_{counter,vision,brand,strength,capabilitie,certification}_warp-{1440,390}.png`、`index_inquiry_warp-{1440,390}.png`
  - 竞品实测数据：`docs/competitor-ref/about-sloco-measured-1440.json`、`about-sloco-measured-390.json`、`about-sloco-css.json`
  - 我方改前基线截图：`docs/ours-ref/about-before-1440.png`、`about-before-390.png`

> 截图规则（用户明确要求）：任何对照截图前必须等待字体、CSS 样式表、背景图/图片加载完成，并滚动触发懒加载/动画后再截；禁止出现未加载样式或大面积空白的截图。本次竞品采集已按该规则先滚动全页再逐节截图。

---

## 1. 一句话结论

将 `/about` 从现有“SubHead + 图文介绍 + 4 优势卡 + 能力数字 + 工厂横带 + 联系表单”改为与竞品同构的 7 段全宽背景式 About 页（Banner/面包屑、数据概览、Vision & Mission、品牌/公司介绍、Manufacturing Strength、Capabilities、Certifications、底部 CTA），沿用我们自己的公司内容与素材；把后台 `/admin/page-config/about` 从纯文字 Settings 页签升级为独立结构化 `AboutConfig.vue`，所有文案、背景图、卡片图、条目列表、Logo 均可上传/编辑/排序。复用 `settings.view/settings.edit` 权限、现有 `settings` 表与现有上传/自动重建机制，**无数据库迁移、无新菜单、无新权限点**；保存后自动重建，本地与线上验收 + 三视口截图对照通过后上线。

---

## 2. 现状核查（证据）

### 2.1 前台 `/about` 现状

- 路由：`frontend/src/router/index.ts:25` → `frontend/src/views/Public/About.vue`。
- 现有 6 段结构（来源 `About.vue`）：
  - `:4-8` `<SubHead>` 标题+简介+面包屑（浅色普通页头，不是竞品 300px 全宽 Banner）。
  - `:10-26` Intro 左右两栏（4:3 主图 + Who We Are 两段 + 工厂按钮）。
  - `:27-47` Why Choose Us 四格白底卡片（SVG 图标 + 数值/说明）。
  - `:48-63` Our Capabilities：引导句 + 4 个数字能力卡（数值来自 `company.*`，可为空隐藏）。
  - `:64-74` 深蓝工厂横带 + 按钮。
  - `:75-?` Contact 表单（9 字段：姓名/公司/邮箱/电话/WhatsApp/WeChat/国家下拉/询单内容/提交），未在当前新 Contact 设计体系内。
- 图片现状：仅通过 `api.pageHeroes.getByPage('about')` 读取 1 张主图（`About.vue:104-117`），无任何分节背景图、卡片图、认证图/Logo 配置。
- 线上实测（2026-12-29）：
  - 标题 `About Us | YQ Wire Mesh - Steel Grating Manufacturer Since 2005`，H1 = `About YQ Wire Mesh`。
  - H2 列表：`About YQ Wire Mesh / Who We Are / Why Choose Us / Our Capabilities / A factory built for quality / Contact Us / Subscribe to Our Newsletter`（最后一项来自 footer）。
  - 页面图片仅 1 张 320×320 logo/hero 上传图；`frontend/public/images` 仅有 `contact-banner.png`、`docs-cover.*`、`title-bar-bg.png`，没有 About 分节素材。
  - 工厂图库 API `/api/factory-images/for-factory` 现有 5 张实拍图（Warehouse、Production Workshop ×3、Welding 等），可作默认素材候选。

### 2.2 后台 About 配置现状

- 入口：菜单 `frontend/src/utils/auth.ts:82` 指向 `/admin/page-config/about`；路由 `router/index.ts:71` 当前复用 `Settings.vue` 并传 `onlyTab: "about"`；权限前缀 `router/index.ts:19` 为 `settings.view`。
- 配置字段：`Settings.vue:394-456` 的 `about` tab，只有 48 个纯文本/textarea 字段（hero、who、why 4 组、capabilities 文案、factory、contact、form、SEO），**不支持图片上传、卡片列表、Logo 列表**。
- 只读公司数据卡：`Settings.vue:20-34`（`about-company` 4 项只读 + 两个跳转链接）。
- 公开白名单：`PublicSettingController.java:102-115`，共 37 个 `about.*` 键 + 2 个 `seo.about.*`。
- 线上公开设置实测：存在 58 个 `about.*` / `seo.about.*` 键，全部等于当前前端默认文案（无历史自定义内容）；没有任何 About 图片键。
- 可复用的结构化页面配置先例：`PageContentController.java:33-41`（`CONTACT_KEYS`）、`:124-171`（`GET/PUT /contact`、未知键 400、JSON 数组校验、审计、重建入队）、`ContactConfig.vue`（图片预览+上传、结构化条目增删/上下移、脏检查、底部吸底操作条）。

### 2.3 竞品 About 实测（2026-12-29，CSS/字体/图片就绪并滚动触发后采集）

容器基线：竞品布局宽度与我们全局 `.yq-container` 完全一致：1920 → 1464（x=228）、1600 → 1300（x=150）、1440 → 1200（x=120）、≤1280 → 98%。可直接复用 `frontend/src/style.css` 的 `.yq-container`，无需另设容器。

| 区块 | 1440 实测 | 390 实测 | 关键样式 |
|---|---|---|---|
| 顶 Banner + 面包屑 | Banner 1440×300；面包屑总高 60（11px 上下 padding + 38px 行高） | 全宽裁切；面包屑字号 15/行高 32 | 面包屑链接 18px `#202020`，当前项橙色，`>` 分隔；Banner 纯背景图，无标题文案 |
| 数据概览（R&D center 式） | 整节高 521.4；padding 80 0 100；背景 cover；内容块 x=600 w=720（右对齐，最大 750）；标题 42/50.4 `#ff9055`；副标题 24/36 白色 mt10；4 行数据，行高 44、间距 11；数值胶囊 32/44 白字、背景 `#ff9055`、padding 0 12、圆角 `0 10`；标签 24px 白色 | 整节高 423；padding 60 0；内容满宽；标题 20/24；副标题 16/24；数值胶囊与标签同一行 | 背景图 cover，内容右侧对齐；胶囊与标签间距 12px |
| Vision & Mission | 整节高 772.4；padding 200 0；背景 cover；标题 42 橙色；2 张卡列表 mt50；每卡宽 300（25% 容器），padding 10；h3 26/39 白色；正文 21/31.5 白色 mt24 | 整节 490；padding 100 0；两卡各 191 宽并排（50%），padding 10 | 内容只占左半/左中，右侧留给背景大图；白色文字 |
| Global Leading Brand / 公司介绍 | 整节 687.9；padding 220 0；背景 cover；内容右对齐宽 580（x=740）；标题 42 橙色；正文 21/31.5 白色 mt40 | 整节 512；padding 100 0；内容块 `rgba(18,19,19,.57)` 深色半透明底，padding 40 10；标题 20/24；正文 16/24 mt40 | 桌面透明文字压深色背景；移动端加半透明底板保证可读性 |
| Manufacturing Strength | 整节 651.2；padding 80 0；标题居中 42 橙色；描述居中 21/31.5 白色 mt10；卡片区 mt50；4 列每列 277.5、列距 30，图片 277.5×256.3（约 1.08:1），标题 21/31.5 白色居中 padding 15 0 | 整节 705.9；padding 80 0；标题 20/24；描述 16/24；横向滑动卡，每张 382×409.9（单屏一张） | 4 卡桌面均分；移动端横向滚动（不是 4 列压缩） |
| Capabilities | 整节 722.8；padding 100 0；背景 cover；内容区最大 760；标题 42/50.4 橙色；列表 mt50，两列，每列 364.8，条目 21/31.5 白色 padding 7 0，前缀 `>`；描述在列表下方 mt50，21/31.5 白色 | 整节 736；padding 100 0；标题 20/24；列表单列、条目 16/24；描述 mt30 16/24 | 两列列表顺序为左列 1/3/5/7/9、右列 2/4/6/8/10（row 排列） |
| Certifications | 整节 753；padding 100 0；浅灰背景；容器 flex 两端居中：左图 576×553，右栏宽 576；标题 42 橙色；成就列表 mt15、条目 21/31.5 黑色 0.8 透明度；Logo 网格 95×95、每行 5 个（第二行 2 个） | 整节 961.8；padding 100 0；上图下字；左图满宽 382×367；Logo 56×56 网格 | 左右各 50%；左图约 576 宽，右栏标题/文字/Logo |
| 底部询问带 | 整节 277.5；padding 50 0；背景 cover；容器 flex 两端居中；左社交图标 50×51、间距 30；右内容宽 600；标题 37/55.5 白色；副标 18/27 白色 mt5 mb40；按钮 196×50 背景 `#00a2e9` 白字 21/50 | 全宽；社交图标行 + 标题/副标/按钮纵向堆叠 | 蓝色渐变背景；按钮直角 |

竞品字体（必须逐项对齐，作为独立验收点）：`Montserrat_SemiBold / Medium / Regular`；我方 `frontend/src/style.css:4-45` 已加载同一套 Montserrat 字重文件与 `MontserratDetail`（regular/medium/semibold/bold），About 页统一使用 `font-family: 'MontserratDetail', 'Montserrat', Arial, sans-serif`，按竞品字重映射：SemiBold→600、Medium→500、Regular→400。颜色使用现有 `--color-primary: #00A2E9`、`--color-accent: #FF9055`。

字体逐节实测基线（1440，computed 值；执行与测试时逐项对照）：

| 元素 | font-family（竞品） | 字重映射 | font-size / line-height | color | 对齐/其他 |
|---|---|---|---|---|---|
| 区块标题 h2（各节 `.about_title` 及 Hero 外标题） | Montserrat_SemiBold | 600 | 42px / 50.4px | `#FF9055` | 左对齐（Strength 居中）；400 字体文件本身已含 SemiBold，视觉为半粗 |
| Counter 副标题 p | Montserrat_Medium | 500 | 24px / 36px | `#FFFFFF` | mt 10 |
| Counter 数值胶囊 | Montserrat_SemiBold | 600 | 32px / 44px | `#FFFFFF` | 背景 `#FF9055`，padding 0 12，radius `0 10` |
| Counter 标签 h4 | Montserrat_Medium | 500 | 24px / 28.8px | `#FFFFFF` | 行高 44，flex 垂直居中 |
| Vision 卡标题 h3 | Montserrat_SemiBold | 600 | 26px / 39px | `#FFFFFF` | 左对齐 |
| Vision 卡正文 p | Montserrat_Medium | 500 | 21px / 31.5px | `#FFFFFF` | mt 24 |
| Brand 正文 p | Montserrat_Medium | 500 | 21px / 31.5px | `#FFFFFF` | mt 40 |
| Strength 描述 p | Montserrat_Medium | 500 | 21px / 31.5px | `#FFFFFF` | 居中，mt 10 |
| Strength 卡片标题 h3 | Montserrat_SemiBold | 600 | 21px / 31.5px | `#FFFFFF` | 居中，padding 15 0 |
| Capabilities 条目 li | Montserrat_SemiBold | 600 | 21px / 31.5px | `#FFFFFF` | `>` 前缀，padding 7 0 |
| Capabilities 描述 p | Montserrat_Medium | 500 | 21px / 31.5px | `#FFFFFF` | mt 50 |
| Certifications 成就 li | Montserrat_Medium | 500 | 21px / 31.5px | `#000000` opacity .8 | 行高 31.5 |
| CTA 标题 h2 | Montserrat_Medium | 500 | 37px / 55.5px | `#FFFFFF` | 左对齐 |
| CTA 副标题 p | Montserrat_Medium | 500 | 18px / 27px | `#FFFFFF` | mt 5 mb 40 |
| CTA 按钮 | Montserrat_SemiBold | 600 | 21px / 50px | `#FFFFFF` | 高 50，背景 `#00A2E9` |
| 面包屑链接 | Montserrat_Regular | 400 | 18px / 38px | `#202020`（当前项 `#FF9055`） | 行高 38 |

移动端（390）字体基线：区块 h2 20px/24px；Counter 副标题 16px/24px；Vision/Brand/Capabilities 正文 16px/24px；Strength 卡片标题 18px/27px（390 实测），其余字号按 1440 对应比例收窄后写入 CSS 并用 computed 断言。字体加载验收：等待 `document.fonts.ready` 后校验 `document.fonts.check('600 42px MontserratDetail')`、`check('500 21px MontserratDetail')` 为 true，禁止 fallback Arial/Times 生效；截图前字体/字重就绪检查为硬条件。

---

## 3. 目标与非目标

### 目标
1. `/about` 按竞品 About 的 8 个区块顺序与版式重做：Banner+面包屑 → 数据概览 → Vision & Mission → 公司介绍（Global Brand 式）→ Manufacturing Strength → Capabilities → Certifications → 底部 CTA（对应竞品 Subscribe 带）。
2. 所有区块文案、背景图、卡片图、条目、Logo、CTA 按钮、SEO 均在 `/admin/page-config/about` 配置；支持图片上传预览与替换、条目增删/上下移。
3. 视觉与竞品在容器宽度、区块高度/间距、字号/颜色/对齐、桌面 4 卡/两列/移动端单列/横向卡片等排版上对齐；1920/1440/390 三视口无横向溢出、全页 H1=1。
4. 保存后自动重建（复用 `rebuildService.enqueue("SETTING", ...)`），线上 2-10 分钟更新。
5. 保留现有 SEO：`seo.about.title/description`、`localBusiness` + `breadcrumb` JSON-LD、`/about` 路由与 sitemap。

### 非目标（本期不做）
1. 不改 `PublicHeader`/`PublicFooter` 全局结构、顶部 120px 全局区域与底部 footer 原有内容；不新增全局浮动条。
2. 不改 Contact 页、Contact 配置、询单提交后端与邮件通知；About 页旧联系表单移除后统一跳 `/contact`，不新建第二套表单。
3. 不改 FAQ、Factory、Products、News 页面与后台。
4. 不引入 swiper 依赖；Manufacturing Strength 移动端横向滑动用原生 CSS `overflow-x: auto + scroll-snap` 实现。
5. 不做数据库表结构变更、不删除历史 `about.*` 键。
6. 不照搬竞品的任何文案、客户数字、认证 Logo、图片素材；文案用我方现有事实（2005、安平、20,000㎡、50+ 国家、ISO、OEM/ODM 等），图片用我方现有工厂图/自制素材/可替换上传位。
7. 不做旧 `about.*` 键到新结构的自动数据迁移（线上实测旧键全为默认值，无自定义内容损失）；仅保留键不删除。

---

## 4. 备选方案对比表

| 方案 | 做法 | 好处 | 代价 | 推荐 |
|---|---|---|---|---|
| A. 原 Settings.vue About 页签扩展 | 保留 `/admin/page-config/about` 复用 Settings.vue，给通用字段渲染加图片上传、JSON 列表编辑 | 文件改动少；现有 `admin-p2-functional-test` 字段计数可保留 | Settings.vue 已承载 7 个页签与通用字段，加入 8 组图片/4 类数组编辑器后组件臃肿；通用表单难做卡片预览、上下移、单卡片上传；与 Contact 独立配置页风格不一致 | 否 |
| B. 新建独立 AboutConfig.vue（复用 ContactConfig 模式） | `/admin/page-config/about` 改为独立 `AboutConfig.vue`；新增 `aboutPageConfig.ts` 模型；后端新增 `/api/admin/page-content/about` GET/PUT + 白名单/校验/审计/重建 | 结构化分组、图片预览/上传、条目增删/排序、校验清晰；与 Contact 配置体验一致；后端可严格校验数组上限与未知键；菜单/权限/路线不变 | 新增前后端文件与 API；需移除 Settings.vue 旧 About 代码并改 2 个测试脚本 | **推荐** |
| C. 只改前台样式，后台继续用旧 Settings 文字字段 | 不加新键，把后台现有文字拼到新样式里 | 改动最小 | 无法配置竞品所需的 6 张背景图、4 张 Strength 卡片图、认证图/Logo、2 张 Vision 卡；无法满足“文案及图片都可在 About页配置”的要求 | 否 |

推荐理由：本期核心是“竞品式 7 段 + 后台可配文案与图片”，结构化配置页（B）是唯一能完整覆盖图片/列表/排序/校验的方案，且完全复用 Contact 已验证的模式与 `settings.view/edit` 权限，风险可控。

---

## 5. 用户操作路径

### 改前
1. 后台登录 → 左侧菜单 `页面 › About页配置`（`/admin/page-config/about`）进入 Settings 只显示 About 文案页签。
2. 只能编辑 48 个文字字段；主图需点“更换主图”跳 `/admin/image-manager?tab=hero`；无其他图片/卡片配置。
3. 点底部“保存文案” → 写入 settings → 自动重建。

### 改后
1. 后台登录 → 左侧菜单 `页面 › About页配置`（路径不变 `/admin/page-config/about`）进入 `AboutConfig` 独立页。
2. 页面分组（从上到下）：
   - `公司数据（只读）`：沿用 `.about-company` 4 项 + `前往公司信息` / `查看前台 About`。
   - `Banner 与 SEO`：Banner 背景图（上传/URL/预览/恢复默认）、隐藏 H1、面包屑当前项、SEO 标题/描述。
   - `数据概览`：背景图、区块标题、副标题、4 条数据（数值/后缀/标签，可改/上下移/恢复默认，最多 4 条，默认 4 条）。
   - `Vision & Mission`：背景图、区块标题、2 张卡（标题/正文，可上下移，固定最多 2 条）。
   - `公司介绍（Brand）`：背景图、标题、正文。
   - `Manufacturing Strength`：背景图、标题、描述、4 张能力卡（图片上传预览 + 标题，最多 4 条，默认 4 条）。
   - `Capabilities`：背景图、标题、描述、条目列表（最多 12 条，自动加 `>` 前缀，可增删/上下移，默认 10–12 条）。
   - `Certifications`：背景图、左图上传（证书拼图/质量图片）、标题、成就列表（最多 8 条）、认证 Logo 列表（最多 8 个，上传/删除/上下移）。
   - `底部 CTA`：背景图、标题、描述、按钮文字、按钮链接（默认 `/contact`）。
3. 修改后底部右下角吸底操作条：`查看前台 About`、`重新加载`、`保存 About 页配置`（沿用 `AdminActionBar`；只读账号禁用保存/上传，并显示“只读账号，无保存权限”）。
4. 点击保存 → `PUT /api/admin/page-content/about` → 仅提交 `about.page.*` + `seo.about.*` 白名单键 → 写 settings → 审计 + 自动重建入队 → 2-10 分钟后前台 `/about` 更新。
5. 生效方式：自动重建完成刷新前台；后台不要求再点重建按钮（保持现有零手动流程）。

---

## 6. 文件级改动清单

### 前端
| 文件 | 改动 |
|---|---|
| `frontend/src/composables/aboutPageConfig.ts`（新增） | 定义 `AboutCounterItem{value,suffix,label}`、`AboutVisionItem{title,desc}`、`AboutStrengthItem{image,title}`、`AboutLogoItem{image}` 等接口；`ABOUT_GROUPS` 8 组字段/默认值/上传类型；`aboutDefaults()`；`parse/serialize` 对 4 类 JSON 数组做容错；`ABOUT_EDITABLE_KEYS`；默认文案（见第 7 节） |
| `frontend/src/views/Public/About.vue`（重写） | 模板改为竞品 8 区块；读取 `api.settings.publicGet()`（SSR key `'about.page.settings'` + `onMounted` 重拉覆盖旧 SSR，参照 ContactUs.vue）；使用 `useHead` 保持 `seo.about.*` + `localBusiness` + `breadcrumb`；新增页面级 CSS（全宽背景、响应式、移动端 Strength 横向 scroll-snap、H1 视觉隐藏、`img` 加载失败回退背景/占位） |
| `frontend/src/views/Admin/AboutConfig.vue`（新增） | 独立配置页：加载 `GET /api/admin/page-content/about` + `GET /api/admin/settings`（公司只读卡），分组渲染文本/textarea/图片上传预览/JSON 数组编辑器；`api.upload.image(file, 'about')`；脏检查、离站确认 `ConfirmDialog`、`AdminActionBar`、保存提示“已保存，前台将在约 2-10 分钟内自动更新”，样式复用 `ContactConfig.vue` 的 `.field-group/.image-field-row/.image-preview/.upload-btn/.protect-item` 类并抽出/复制公共片段（不改 ContactConfig 行为） |
| `frontend/src/router/index.ts` | `:71` `page-config/about` 组件由 `Settings.vue` 改为 `AboutConfig.vue`；路由名/路径/权限前缀保持 `settings.view` |
| `frontend/src/views/Admin/Settings.vue` | 移除 `about` tab 定义（`:394-456`）、`isAboutPage` 逻辑（`:483`）、`about-links` 模板（`:20-34`）、`onlyTab` 对 about 的页面标题分支与无用 CSS；`visibleTabs` 保持 7 个页签（其他页面文案仍排除 about）；其他页签字段不动 |
| `frontend/src/api/index.ts` | `pageContent` 增加 `getAbout: () => request('/admin/page-content/about')`、`saveAbout: (data) => request(..., {method:'PUT'})` |
| `frontend/public/images/about/`（新增静态素材） | 默认图：`about-banner.jpg`（1920×300 裁切）、`about-counter.jpg`、`about-vision.jpg`、`about-brand.jpg`（深蓝网络渐变/SVG）、`about-strength.jpg`（蓝色工厂遮罩）、`about-capabilities.jpg`、`about-certifications.jpg`（认证/质量拼图占位）、`about-cta.jpg`；均从我方现有 5 张工厂实拍图 + 自制渐变/SVG 生成，不用竞品图片；每张均可被后台上传替换。默认 Strength 4 卡图片复用这 4 张工厂实拍/裁切图 |
| `frontend/src/styles/admin/components.css` | 如需共享图片预览/上传字段样式，保持 `.image-field-*`/`.upload-btn` 与 ContactConfig 一致；不改变已有全局令牌 |

### 后端
| 文件 | 改动 |
|---|---|
| `backend/src/main/java/com/yqmetals/controller/PageContentController.java` | 新增 `ABOUT_KEYS`（见第 7 节全部新键 + `seo.about.title/description`）；新增 `GET /api/admin/page-content/about`（`readKeys(ABOUT_KEYS)`）与 `PUT /api/admin/page-content/about`（`@PreAuthorize("hasAuthority('settings.edit')")`；未知键 400；`validateAboutValue`：JSON 数组必须合法、数量不超上限、条目必填/长度上限、图片 URL ≤500；空白 trim；审计 `更新About页配置（无变化）`/`更新About页配置`，资源键 `page-content:about`；有变化时 `rebuildService.enqueue("SETTING", "更新About页配置", username)`；返回 `getAbout()`） |
| `backend/src/main/java/com/yqmetals/controller/PublicSettingController.java` | `PUBLIC_KEYS` 增加 `about.page.*` 全部新键 + 保留旧 `about.*`（仅兼容不渲染）；`seo.about.*` 已存在不动 |
| 上传模块 | 复用 `POST /api/admin/uploads/image`（`module=about`）；若后端对 `module` 有枚举白名单需补 `about`，否则不改；不新增上传表 |

### 测试/文档/资源
| 文件 | 改动 |
|---|---|
| `scripts/local-test/admin-about-page-test.mjs`（重写） | 覆盖新 About 配置页/接口/数组/上传/负向/恢复（见第 8 节） |
| `scripts/local-test/about-visual-layout-test.mjs`（新增） | 1920/1440/390 截图与版式断言、图片就绪检查、与竞品实测值对照 |
| `scripts/online-test/about-page-online-test.mjs`（重写/扩展） | 线上后台 About 配置读取、单字段写入 marker→公开接口→前台显示→finally 恢复、只读断言、线上截图与全页就绪断言 |
| `scripts/local-test/admin-p2-functional-test.mjs`、`admin-menu-page-config-test.mjs`、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req29-navigation-test.mjs`、`req32-faq-test.mjs`、`req33-custom-page-test.mjs`、`req34-content-test.mjs`、`ui-redesign-local-verify.mjs`、`scripts/online-test/e2e-l3-online-test.mjs`、`req7-seo-test.mjs`、`req45-menu-online-test.mjs`、`req41-home-content-online-test.mjs` | 运行受影响测试；仅更新因旧 About 字段/标题/About 页签/About 截图断言失效的用例；菜单顺序、权限模块名、About页配置菜单名保持不变，尽量不改这些断言 |
| `docs/admin-ref/about-config-{1440,390}.png`、`docs/ours-ref/about-after-{1920,1440,390}-*.png` | 后台配置页与前台改版截图留档（等待 CSS/字体/图片/滚动触发后截） |
| `ADMIN-DESIGN-SPEC.md` / 新 `spec/about-page-revamp/execution.md`（执行后） | 记录 About 配置页字段/上传规则、版式实测值、本地/线上验收结果与提交 SHA |

---

## 7. 数据与权限影响

### 数据模型（settings 键值表，无迁移）
- **表/迁移/备份**：仅写现有 `settings` 表 `key/value`；无 DDL、无新表、无 DB 迁移；无需数据库备份（保存前由测试脚本快照 `GET /api/admin/settings` 中所有 `about.*`/`seo.about.*` 键，finally 原样恢复）。
- **新增键（全部加入 `ABOUT_KEYS` 与 `PUBLIC_KEYS`）**：
  - 首屏：`about.page.hero.image`、`about.page.hero.title`（隐藏 H1）、`about.page.breadcrumb.label`
  - 数据概览：`about.page.counter.image`、`.title`、`.subtitle`、`.items`（JSON）
  - Vision：`about.page.vision.image`、`.title`、`.items`（JSON）
  - Brand：`about.page.brand.image`、`.title`、`.desc`
  - Strength：`about.page.strength.image`、`.title`、`.desc`、`.items`（JSON）
  - Capabilities：`about.page.capabilities.image`、`.title`、`.desc`、`.items`（JSON 字符串数组）
  - Certifications：`about.page.certifications.image`、`.title`、`.items`（JSON 字符串数组）、`.logos`（JSON `{image}` 数组）
  - CTA：`about.page.cta.image`、`.title`、`.desc`、`.btnLabel`、`.btnHref`
  - 复用：`seo.about.title`、`seo.about.description`（已存在）
- **默认值（前端 `aboutDefaults()` / 后台恢复默认 / 首次无键回退）**：全部取自现有站点真实内容，不抄竞品：
  - H1：`About YQ Wire Mesh`；面包屑当前项：`About Us`。
  - 数据概览：标题 `About YQ Wire Mesh`；副标题 `Steel grating & wire mesh manufacturer in Anping, Hebei since 2005`；4 条：
    1. `2005` / 后缀空 / `Established in Anping, Hebei`
    2. `20,000` / `㎡` / `Manufacturing Facility`
    3. `50` / `+` / `Countries Served`
    4. `ISO` / 空 / `Certified Quality System`
  - Vision：标题 `Vision & Mission`；卡 1 `Vision` — `To be the most trusted partner for steel grating and wire mesh solutions in the global market.`；卡 2 `Mission` — `To deliver reliable, compliant and cost-effective metal products through disciplined manufacturing, responsive service and continuous improvement.`
  - Brand：标题 `Trusted by Customers Worldwide`；正文用现有 Who We Are 合并：`Anping Yuanquan Metals Int'l Co., Ltd. has been manufacturing steel grating and galvanized steel wire in Anping, Hebei — China's "Hometown of Wire Mesh" — since 2005. Our 20,000 m² facility combines CNC cutting, automated welding and hot-dip galvanizing to serve customers in more than 50 countries.`
  - Strength：标题 `Manufacturing Strength`；描述沿用现有工厂横带：`CNC cutting, automated welding and hot-dip galvanizing under one roof, with in-house quality control on every batch.`；4 卡：`CNC Cutting`、`Automated Welding`、`Hot-Dip Galvanizing`、`Quality Inspection`，默认图取 `/images/about/` 现有工厂图。
  - Capabilities：标题 `Comprehensive Testing Capabilities`（可用我方语义 `Manufacturing & Quality Capabilities`，后台可改；默认取后者）；描述 `Equipped with advanced production equipment, inspection instruments and in-house quality control to meet international project standards.`；默认 10 条（对应竞品两列 5 行版式，全部为我方真实能力，不声称不存在的实验室）：
    `Raw Material Inspection`、`CNC Cutting Accuracy`、`Weld Quality Control`、`Dimensional Inspection`、`Coating Thickness Check`、`Load & Deflection Testing`、`Hot-Dip Galvanizing Inspection`、`Pre-Shipment Inspection`、`Export Packing Check`、`Traceable Quality Records`。
  - Certifications：标题 `Certifications & Standards`；默认成就 4 条（`ISO Certified Quality Management`、`Batch Inspection & Test Reports`、`Hot-Dip Galvanizing Standard Compliance`、`OEM / ODM Custom Manufacturing`）；默认左图 `/images/about/about-certifications.jpg`；默认 Logo 仅放已存在的 `ISO` 文字徽标/上传位（不虚构 IEC/TUV/CE/CSA 等未持有认证；后台可上传真实 Logo）。
  - CTA：标题 `Ready to discuss your project?`；描述 `Get expert steel grating, wire mesh and custom metal solutions from our team.`；按钮 `Contact Us` → `/contact`；背景默认 `/images/about/about-cta.jpg`。
- **数组上限与校验**（后端 `validateAboutValue`，前端同步限制）：
  - `about.page.counter.items`：最多 4 条；每项 `value` ≤24、`suffix` ≤12、`label` ≤80，`value`/`label` 非空。
  - `about.page.vision.items`：最多 2 条；`title` ≤80、`desc` ≤600，均必填。
  - `about.page.strength.items`：最多 4 条；`title` ≤80 非空、`image` ≤500。
  - `about.page.capabilities.items`：最多 12 条；每项 ≤160 非空。
  - `about.page.certifications.items`：最多 8 条；每项 ≤200 非空。
  - `about.page.certifications.logos`：最多 8 条；`image` ≤500 非空。
  - 所有图片/文本键 ≤500/600/2000 字符（按类型），未知键 400。
- **历史兼容**：线上 58 个旧 `about.*` 键保留在 settings 表且仍在 PUBLIC_KEYS（避免外部引用 404），但新前台不再读取旧键；不自动迁移；`seo.about.*` 继续复用。
- **图片存储**：走现有 `/api/admin/uploads/image`（3MB 上限、自动格式归一化、`module=about` 记录），文件仍存现有上传目录；图片管理/清理逻辑沿用现有上传引用机制；不新增文件表。

### 权限与审计
- 读取：`GET /api/admin/page-content/about` 需要登录（沿用现有 admin 路由）；页面路由权限 `settings.view`（`router/index.ts:19` 已有，无需改）。
- 写入：`PUT /api/admin/page-content/about` `@PreAuthorize("hasAuthority('settings.edit')")`；只读账号无保存/上传按钮且后端拒绝 403。
- 审计动作：`更新About页配置` / `更新About页配置（无变化）`，资源键 `page-content:about`，detail 显示变更键数与前 3 键预览；复用 `auditLogService.record`。
- 重建：仅在 `changed` 非空时 `rebuildService.enqueue("SETTING", "更新About页配置", username)`。
- 无新增权限点、无角色配置变更。

---

## 8. 测试方案（用例矩阵）

统一规则：所有前台截图/断言前执行 `document.fonts.ready` + 等 CSS 样式表生效（h2 非 Times/样式表≥4）+ 图片 `complete && naturalWidth>0` + 滚动整页触发懒加载/滚动动画 + 回到目标区块；每个脚本输出 `PASS/FAIL` 与 `==== 汇总: X/Y ====`；涉及写入必须 `finally` 恢复快照并清理上传测试图；本地脚本串行运行，不使用并行。

| # | 用例 | 数据量 | 操作步骤 | 断言 | 脚本 | 清理 |
|---|---|---|---|---|---|---|
| L1 | 后台菜单/路由/权限 | 1 个 admin + 1 个只读账号 | 登录 → 菜单 → `/admin/page-config/about`；只读账号进入 | 菜单含 `About页配置` 且顺序在首页配置/Contact之间；标题为 `About页配置`；无页签栏；只读账号保存/上传禁用、可见提示；无 JS 错误 | `admin-about-page-test.mjs` | 无写入 |
| L2 | 后台分组/字段完整性 | 8 组 + 4 类数组 | 进入配置页统计分组/字段/按钮 | Banner、SEO、数据概览（4 条）、Vision（2 卡）、Brand、Strength（4 卡）、Capabilities（12 条）、Certifications（左图+4 成就+Logo 槽）、CTA 全部存在；公司只读卡 `.about-company` 4 项且无 input/textarea；`前往公司信息` href `/admin/settings?tab=global`；底部吸底条 1 条且含 `查看前台 About/重新加载/保存 About 页配置` | `admin-about-page-test.mjs` | 无 |
| L3 | 文案编辑→保存→数据库→公开接口→前台 | 4 个字段（数据副标题、Vision 卡1正文、Capabilities 标题、CTA 按钮文字） | UI 逐项填 marker → 点保存 → `GET /api/admin/page-content/about`、`GET /api/admin/settings`、`GET /api/settings/public` → 刷新 `/about` | PUT body 仅含 `about.page.*` + `seo.about.*`；数据库值=marker；公开接口值=marker；前台文本含 marker；保存成功提示出现；重建任务产生（changed>0 时） | `admin-about-page-test.mjs` | 保存前快照所有 `about.*`/`seo.about.*`，finally 用原接口恢复并断言 drift=0 |
| L4 | 图片上传与替换（本地全量） | 3 张图：Banner、Strength 卡 1、Certifications Logo 1 + 1 张左图 | UI 选择文件上传 → 预览 src 变更 → 保存 → 刷新后台/前台 | 上传返回 `/uploads/...`；预览 `img` naturalWidth>0；保存后 DB 键=URL；公开接口=URL；前台对应 `<img src>`=URL 且加载成功；上传文件存在于服务端 | `admin-about-page-test.mjs` | finally 恢复快照；记录上传 URL 并通过现有上传清理/回收站接口删除测试文件（断言无残留引用） |
| L5 | 数组增删/排序/上限 | counter 4、vision 2、strength 4、capabilities 10→12、cert items 4→8、logos 0→8 | 逐项增/删/上下移，保存并读取接口 | 顺序与 UI 一致；达到上限后新增按钮禁用；保存后公开接口 JSON 顺序一致；前台渲染条数与顺序一致（桌面 4 卡/2 卡/12 条两列/8 成就+8 Logo） | `admin-about-page-test.mjs` | finally 恢复快照及测试图清理 |
| L6 | 后端负向校验 | 6 条负向请求 | 用 API/只读账号发：未知键、非法 JSON、counter 5 条、strength 空 title、capabilities 13 条、只读账号 PUT | 全部 400/403 且含中文错误；DB 无变化；无重建入队 | `admin-about-page-test.mjs` | 无需恢复（断言 DB 不变） |
| L7 | 前端版式与响应式（三视口 + 字体逐项对齐） | 1920/1440/390 | 每个视口等 CSS/字体/图片（`document.fonts.ready` + `fonts.check`）→滚动触发→截全页+分节图→读取每节 computed 字体/尺寸 | H1 恰好 1（视觉隐藏）；8 区块顺序存在；1440 容器 x=120 w=1200；1920 x=228 w=1464；**逐项断言字体：h2 fontFamily 为 MontserratDetail（非 Arial/Times）、fontWeight=600、fontSize=42px、lineHeight=50.4px、color=#FF9055；Counter 副标 24/36 500 白；胶囊 32/44 600 白；Vision h3 26/39 600 白、p 21/31.5 500 白；Brand p 21/31.5 500 白；Strength 描述 21/31.5 500 白、卡标题 21/31.5 600 白居中；Capabilities li 21/31.5 600 白、描述 21/31.5 500 白；Cert li 21/31.5 500 黑 opacity .8；CTA h2 37/55.5 500 白、p 18/27 500 白、按钮 21/50 600 白；面包屑 18/38 400 #202020**；字号/行高/颜色允许 ±1px/±1（截图渲染误差），fontFamily/weight 不允许偏差；390 对应字号按 2.3 基线断言；胶囊样式、卡片数（4/2/10-12/Logo）、移动端 Strength 横向可滚（scrollWidth>clientWidth 且首卡宽约 382）、Vision 两卡并排、Brand 移动端深色底板；`documentElement.scrollWidth-clientWidth<=1`；全页图片 naturalWidth>0；无 JS 错误 | `about-visual-layout-test.mjs` | 无写入；截图存 `docs/ours-ref/about-after-*.png` |
| L8 | 与竞品截图对照（含字体渲染） | 1440 + 390 分节图 | 人工/工具对照 `docs/competitor-ref/about_*-*.png` 与 `docs/ours-ref/about-after-*`，并核对 `about-sloco-measured-*.json` / `about-sloco-css.json` | 逐区对齐：位置/宽高/间距/字号/行高/字重/字族外观/颜色/对齐/图片比例；字形粗细与竞品截图一致（Montserrat SemiBold/Medium/Regular 映射 600/500/400）；不允许未加载样式/字体或空白截图；差异仅允许内容/素材不同，版式与字体不得偏离（记录对照表） | `about-visual-layout-test.mjs` + 目视/compare_images | 无 |
| L9 | 前台回归与 SEO | 1 页 + sitemap | 刷新 `/about`、`/about/faq`、`/about/:pageSlug`、`GET /sitemap.xml` | `/about` 200；sitemap 含 `/about`；历史自定义页 `/about/:slug` 仍 200；`seo.about.title/description` 生效；H1=1；localBusiness/breadcrumb JSON-LD 存在；旧联系表单不再出现在 About（无 `#contact-form`）；CTA 跳 `/contact` | `admin-about-page-test.mjs` + `req41-route-sweep.mjs` | 无 |
| L10 | 后台配置页响应式/无溢出 | 1440/390 | 等比进入 `/admin/page-config/about` | 390 无横向溢出；图片预览/数组卡片无溢出；吸底保存按钮可见；截图存 `docs/admin-ref/about-config-*.png` | `admin-about-page-test.mjs` | 无 |
| O1 | 线上只读检查 + 最小写入恢复 | 线上 About + 1 个字段 | 临时密码登录 → `/admin/page-config/about` 字段检查 → UI 修改 `about.page.cta.desc` 为 marker → 保存 → 轮询公开接口/等重建 → 前台 `/about` 出现 marker → 恢复原值保存 | 线上菜单/标题/分组/图片预览正常；PUT 200；公开接口 marker；前台文本 marker；恢复后公开接口=原值、前台恢复；无 JS 错误 | `about-page-online-test.mjs` | `finally` 恢复线上快照（`about.page.*`/`seo.about.*`）并断言 200/原值；不写线上上传文件 |
| O2 | 线上版式/截图验收 | 1440 + 390（1920 可选） | 等待字体/CSS/图片+滚动触发后截图与断言 | 同 L7 关键数值；线上分节截图 `docs/ours-ref/about-online-{1440,390}-*.png`；无空白/未加载样式截图；对比竞品参考图 | `about-page-online-test.mjs` | 无写入 |

补充：
- 上传格式/大小边界（WebP/PNG/JPEG、≤3MB）由 `api.upload.image` 统一校验；About 配置页需显示上传错误且不污染预览（负向用例 L6 可加“非法文件类型/超 3MB 拒绝”，若无文件 fixture 则用已有全局上传测试覆盖并在此注明）。
- 清理断言：L4/L5 完成后 `GET /api/settings/public` 与 `GET /api/admin/page-content/about` 与快照一致（drift=0）；测试上传无残留引用 / 回收站清理成功。

---

## 9. 风险评估与回滚

| 类别 | 风险 | 概率 | 影响 | 应对 |
|---|---|---|---|---|
| 视觉 | 只改结构未对齐竞品字号/间距/容器 | 中 | 用户要求“完全按竞品样式”不达标 | 按第 2.3 实测表逐项实现；L7/L8 在三视口截图对照并断言关键数值；CSS 集中写卡尺寸/间距变量便于微调 |
| 视觉 | 截图时 CSS/字体/图片未加载或动画未触发出现空白 | 中 | 验收截图不可用 | 截图脚本强制等 `document.fonts.ready` + CSS 条件 + 图片 complete + 滚动全页；沿用本次竞品采集流程 |
| 内容 | 默认文案/认证/数字夸大或不实 | 中 | 品牌/合规风险 | 只使用现有站点真实信息（2005、20,000㎡、50+ 国家、ISO、OEM/ODM），不抄竞品数字与认证；默认 Logo 只留 ISO/可上传真实认证 |
| 数据 | 新键写入污染/旧键被误删 | 低 | 旧页面/其他引用断 | 旧键保留不删除；ABOUT_KEYS 白名单限制；测试前后快照恢复；未知键 400 |
| 上传 | 上传测试图残留或 3MB/格式失败 | 中 | 线上脏文件/报错 | 上传走现有归一化与大小校验；本地记录 URL 并清理；线上测试不执行上传写入 |
| 兼容 | 移除 Settings About 页签影响其他页面文案/角色权限测试 | 中 | 回归失败 | 路由/菜单/权限不变；`Settings.vue` 只删 about 分支；跑 `admin-menu-page-config-test`、`admin-p2-functional-test`、`admin-sticky-actions-test` 并修正受影响断言 |
| 性能 | 6–8 张全宽背景图拖慢首屏/LCP | 中 | 移动端加载慢/图片未就绪 | 默认图压缩到 200-400KB/WebP 或 JPEG，banner 预加载、其余 `loading="lazy"` + 背景按需；CSS 提供渐变/纯色兜底；LCP 不劣化明显 |
| 动画 | 竞品 wow 动画未实现导致落差 | 低 | 视觉动态不同 | 本期不做复杂 wow 动画，仅保留必要 hover/滚动显现（如需淡入用 IntersectionObserver 渐进增强且不影响截图稳定） |
| 范围 | 旧 About 表单迁走影响询单量 | 低 | 转化路径变化 | About 底部 CTA 明确跳 `/contact`；全站浮动询单与 Header Contact 不受影响；验收 L9 断言跳转 |

### 回滚步骤
- **代码层**：上线前提交单一 feature commit（可拆前端/后端但同 PR）；回滚 `git revert <sha>` 或 `git reset --hard <prev_sha>` 后推送，等待 Actions 绿并部署；或服务器 checkout 上一 `deployed_sha` 重建。旧 `Settings.vue` About 页签需随代码恢复。
- **数据层**：新 `about.page.*` 键为新增，无旧数据覆盖；回滚后旧页面只读旧 `about.*` 键（仍在库中且仍公开）；如需清理，可删除 `about.page.*` 键（可选，回滚不依赖）。无需数据库备份恢复。
- **配置/素材层**：上传的 About 图片保留在 uploads；回滚后不被旧页引用，可通过图片管理清理未引用文件；默认静态素材随代码回滚删除。
- **线上验证失败**：若仅视觉偏差，不阻断回滚——先修复前端样式再重部署；若后台保存/公开接口异常，立即 revert 后端 Controller 并重新部署，旧页恢复。

---

## 10. 耗时与消耗预估

| 阶段 | 工时 | 说明 |
|---|---|---|
| 后台模型/API/Controller/白名单/校验/审计 | 0.75h | `aboutPageConfig.ts`、`PageContentController`、`PublicSettingController`、`api/index.ts` |
| 后台 `AboutConfig.vue`（8 组表单+图片上传+数组编辑器+样式） | 1.5h | 复用 ContactConfig 模式 |
| 前台 `About.vue` 重写 + CSS 三视口/移动端横向卡 | 2.0h | 按 2.3 实测表逐节实现，含默认素材处理 |
| 本地测试脚本（配置/版式）与修复回归 | 1.25h | L1–L10 + 节点测试串行 |
| 文档/截图对照/提交/推送/Actions/部署/线上验收 | 1.0h | 含线上 marker 写入恢复与 O1/O2 |
| **合计** | **约 6.5h** | 预计 token 85k–130k；若超 8h/160k 停下重新对齐 |

---

## 11. 验收标准（可量化）

1. **区块与结构**：`/about` 存在 8 个内容区块（Banner+面包屑、Counter、Vision、Brand、Strength、Capabilities、Certifications、CTA），顺序固定；H1 数量=1；旧 Contact 表单 `#contact-form` 数量=0。
2. **内容数量**：数据概览 4 条；Vision 2 卡；Strength 4 卡（桌面）；Capabilities 默认 10 条（最多 12）；Certifications 成就默认 4 条（最多 8）+ Logo 槽（默认 ≤1，最多 8）；CTA 1 个按钮跳转 `/contact`。
3. **版式实测（1440）**：容器 x=120 w=1200；Counter 内容块宽 720 右对齐（x=600），标题 42px/50.4 `#FF9055`、字重 600，数值胶囊 32/44 字重 600 高 44；Vision 每卡 300 宽、列表 mt50，h3 26/39 600 白、p 21/31.5 500 白；Brand 内容宽 580 右对齐，p 21/31.5 500 白；Strength 4 列每列≈277.5、列距 30、图片比例≈1.08、标题居中 21/31.5 600 白；Capabilities 内容最大 760、两列每列≈365、条目 21/31.5 600 白字带 `>`、描述 21/31.5 500 白；Certifications 左右各 576，成就 21/31.5 500 黑 opacity .8；CTA 标题 37/55.5 500 白、按钮高 50/字号 21/字重 600；面包屑 18/38 400 `#202020` 当前项 `#FF9055`。允许布局/渲染 ±2px 误差，关键容器、列数、字体族、字重、字号/行高不得偏差；字体必须为 MontserratDetail（Montserrat）而非 Arial/Times fallback。
4. **版式实测（1920）**：容器 x=228 w=1464；Brand 宽 580 右对齐；Strength 4 列；Counter 内容最大 750 右对齐；无横向溢出。
5. **版式实测（390）**：全页 `scrollWidth-clientWidth<=1`；Vision 两卡并排各≈191 宽；Strength 横向滚动且首卡宽≈382（scrollWidth>clientWidth）；Capabilities 单列；Certifications 上图下字；Brand 有深色半透明底板；CTA 纵向堆叠；全页无横向溢出。
6. **视觉截图证据**：三视口全页+每节截图路径 `docs/ours-ref/about-after-{1920,1440,390}-*.png`；后台配置 `docs/admin-ref/about-config-{1440,390}.png`；每张截图前等待字体/CSS/图片/滚动触发，图片加载失败=0、空白区块=0；与 `docs/competitor-ref/about_*-*.png` 逐节对照通过（差异仅素材/文案）。
7. **后台配置**：`/admin/page-config/about` 8 组字段齐全；图片上传后预览 naturalWidth>0；4 类数组支持增删/上下移且上限生效；保存提示出现；390 无溢出；吸底操作条存在；只读账号不可保存。
8. **接口/数据库**：PUT `/api/admin/page-content/about` 仅接受 ABOUT_KEYS；未知键/非法 JSON/超上限/空必填/只读账号分别返回 400/403；保存后 DB/公开接口/前台一致；审计日志出现 `更新About页配置`；changed>0 时重建任务入队；测试后快照恢复 drift=0、上传测试图清理完成。
9. **SEO/回归**：`seo.about.title/description` 生效；JSON-LD `localBusiness`+`breadcrumb` 存在；`/about` 200；sitemap 含 `/about`；`/about/:slug` 仍 200；全量相关本地脚本（L1–L10 与受影响回归脚本）全部 PASS 且无 JS 错误；线上 `about-page-online-test.mjs` 全过（含写入恢复）。
10. **上线结果**：`deployed_sha=<提交>`，Actions run success，线上 `GET /api/settings/public` 含新 `about.page.*` 默认/配置值，线上 1440/390 截图对照通过。

---

## 12. 上线步骤与线上验证清单

1. **确认与实现**：用户确认本方案后，按第 6 节逐文件实现；同步更新本方案/执行文档，若发现新问题先改方案再改代码。
2. **本地静态/构建**：`vue-tsc --noEmit` 0 错；后端 `mvn -q -DskipTests package`（或现有构建命令）成功；`devecocli`/项目既有构建命令（如适用）通过。
3. **本地测试（串行）**：
   - 启动后端 8086 + Vite 5190（用现有测试库 3307，按既有 `YQ_DB_URL`/`YQ_DEV_API_TARGET` 参数）。
   - 运行 `node scripts/local-test/admin-about-page-test.mjs`（L1–L10 后台/接口/上传/恢复/响应式）→ 汇总全过。
   - 运行 `node scripts/local-test/about-visual-layout-test.mjs` → 全过，生成 `docs/ours-ref/about-after-*`。
   - 运行受影响回归（`admin-menu-page-config-test.mjs`、`admin-p2-functional-test.mjs`、`admin-sticky-actions-test.mjs`、`req41-route-sweep.mjs`、`req47-route-sweep.mjs`、`req7-seo-test.mjs` 本地对应脚本等）→ 全过。
   - 核对截图与竞品对照，记录差异与修复（CSS 未加载/空白截图禁止进入验收）。
4. **提交与推送**：
   - `git status --short` 确认仅包含本期文件与文档/截图，无临时密码/调试文件。
   - `git add <files>`；`git commit -m "feat(about): redesign About page to competitor layout with configurable copy/images"`；`git push ssh://git@github.com/sfcoolboy/yqwiremesh.git main`（输出 `main -> main`）。
5. **CI 与部署**：
   - `node scripts/check-actions.mjs sfcoolboy/yqwiremesh build.yml <sha>` 等到 `run#<n> success`。
   - SSH `ubuntu@43.134.238.57`：`cd /opt/yqmetals && git pull && docker compose pull app && docker compose up -d --force-recreate --no-deps app && git rev-parse HEAD > deploy-state/deployed_sha`；确认 `deployed_sha=<sha>`。
6. **线上验证（O1/O2）**：
   - 使用管理员临时密码（`ADMIN_PASSWORD` env 或 `C:\Users\Administrator\AppData\Local\Temp\deveco\online_admin_pass.txt`；admin/admin123 不可用）运行 `node scripts/online-test/about-page-online-test.mjs`（`SITE_BASE`/`BASE` 指向 `https://www.yqwiremesh.com`）：
     - 后台 `/admin/page-config/about` 菜单/标题/分组/图片预览/吸底条/390 无溢出；
     - UI 修改 `about.page.cta.desc` marker → 保存 200 → 轮询 `/about` 出现 marker → `finally` 恢复原值并验证公开接口/前台恢复；
     - 记录审计动作/重建状态；无 JS 错误。
   - 线上 1440/390 等 CSS/字体/图片+滚动触发后截分节图 `docs/ours-ref/about-online-*`，与 `docs/competitor-ref/about_*-*.png` 对照；记录实测值（容器/列数/字号/无溢出/H1=1）。
7. **文档与记忆回写**：在 `spec/about-page-revamp/execution.md` 记录提交 SHA、Actions/DEPLOYED_SHA、本地/线上测试汇总、截图路径、对照差异与解决项；更新 `ADMIN-DESIGN-SPEC.md` About 配置页规则；更新项目记忆。
8. **清理**：停本地 8086/5190（如本次启动）；确认上传测试图无残留；线上配置恢复原值；如临时密码文件不再需要，提示用户手动删除。

---

### 待确认（默认按下列执行，确认时若无异议即采用）
1. 默认英文文案与数字采用第 7 节真实内容（2005 / 20,000㎡ / 50+ 国家 / ISO / OEM-ODM；Capabilities 用我方生产与质检能力，不抄竞品实验室名称；认证 Logo 仅默认 ISO/不虚构认证）。
2. 底部保留竞品式蓝色 CTA 带（标题/描述/按钮可配，按钮跳 `/contact`）；不出现在 About 的旧联系表单。
3. 后台采用独立 `AboutConfig.vue`（方案 B），菜单仍为“About页配置”，权限复用 `settings.view/edit`。
4. 默认图片用我方现有工厂实拍与自制渐变/占位素材，不下载/使用竞品图片；后续可在后台逐张替换。
