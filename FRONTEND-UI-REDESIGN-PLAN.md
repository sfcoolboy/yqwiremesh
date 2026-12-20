# YQ Wire Mesh 前台 UI 整改方案（最终版 v3）— 一次性结构级大改，对齐 SLOCABLE

> **性质：一次性、最终版。本次改完不再改。** 因此方案必须一次到位：结构、样式、交互、SEO、响应式、测试、回滚全部覆盖。
> **目标**：前台公开展示站**骨架级**对齐竞品 SLOCABLE（页头、子页头、页脚、各页面内容排布、产品详情、新闻详情），非换色皮肤。
> **依据**：竞品实拍（`products-all.png`/`product-detail.png`/`news-detail.png`/`m-home.png`）+ `SLOCABLE-UI-DESIGN-SPEC.md` + 各页 `*-structure.json`。
> **范围**：前台 Public 页面 + 公共组件 + 全局样式 + 询单弹窗；后台仅 P5 新闻/产品编辑页（弹窗→独立页）。水印/图库等后台功能**不动**。

---

## 0. 已确认决策（锁定，不再讨论）
1. **页头导航**：完全照竞品——顶部深色工具条 + **居中 Logo** + **☰ 汉堡抽屉导航**（桌面与移动均用汉堡展开主导航），右侧 "Leave Your Message" 蓝按钮。
2. **容器宽度**：**929px** 居中（严格对齐竞品）。
3. **首页 Hero**：**全宽实景大图 + 左文案 + 深渐变蒙层**（去网格装饰）。
4. 品牌：竞品蓝白（主蓝 `#00A2E9`/深蓝 `#002856`/浅蓝 `#36A9E1`/激活橙 `#FF9055`），白底为主，直角。
5. 产品详情规格：桌面真表格 + 分组、移动堆叠卡片。
6. 保留右下角 "Leave Your Message" 浮动询单弹窗（复用同一表单/接口）。
7. 执行分阶段 P0→P5，每阶段独立提交、独立验收。

---

## 1. 竞品结构基准（对齐依据）
- 顶部深色工具条（≈40px）：☰ 汉堡 / 社交 / 🔍搜索 / ⌂；白底居中 Logo（≈80px）；右侧 Contact 蓝按钮。
- 子页头：面包屑条（`#EFEFEF`、橙色当前项，≈40px）→ 居中页标题 → 居中短简介。
- 首页 Hero：全宽实景图 + 左白字大标题 + 蓝 CTA + 底部渐变蒙层。
- 产品/分类：居中标题+简介 → 3 列网格卡（方图+居中灰标题+橙 MORE）→ 橙分页。
- 新闻列表：左列表 + 右（搜索 + Popular Posts）双栏。
- 新闻详情：面包屑 → 封面大图 → 搜索 → 左正文（橙大标题+18/27）+ 右 Popular Posts。
- 页脚：白底四列 + 列间竖线 + 居中版权 12px。
- 悬浮件：右侧竖排社交 rail + 右下 Leave Your Message。

---

## 2. 全局骨架

### 2.1 页头 `PublicHeader.vue`（汉堡抽屉式，照竞品）
```
<header class="yq-header">
  <div class="util-bar">                 // 深色 #1A1A1A，高 40
     <button class="burger" aria-label="菜单" aria-expanded>☰</button>
     <div class="util-right"> 社交 · 🔍搜索 · 🌐语言(如需) </div>
  </div>
  <div class="logo-row">                 // 白底，高 80
     <div class="logo-slot left"></div>
     <RouterLink to="/" class="logo">YQ Logo（居中）</RouterLink>
     <RouterLink class="yq-btn yq-btn--primary head-cta" @click="openInquiry">Leave Your Message</RouterLink>
  </div>
</header>

<!-- 抽屉（DOM 常驻，CSS 隐藏；利于 SEO 抓取，键盘可达） -->
<nav class="drawer" aria-hidden="true">
   Home · Products(展开分类) · Factory · News · About · Contact
   + 底部：公司信息 / 社交 / 语言
</nav>
<div class="drawer-mask" @click="close" />
```
- **桌面与移动均用汉堡**展开主导航（照竞品）；抽屉内 `Products` 可展开分类树（复用现有分类数据）。
- 顶部工具条 `position: sticky`，滚动时轻描边。
- **SEO 兜底**：抽屉内所有导航 `<a href>` 常驻 DOM（不靠 JS 注入），保证爬虫可抓、预渲染快照含链接。
- 可访问性：`aria-expanded`、`aria-hidden`、ESC 关闭、焦点约束、关闭后焦点归位。

### 2.2 子页头 `SubHead.vue`（所有内页统一，替代深色 `.page-hero`）
```
<div class="yq-breadcrumb"><div class="inner"> Home › … › <span aria-current="page" class="current">当前</span></div></div>
<div class="sub-head"><h1 class="sub-title">标题</h1><p class="sub-desc">简介（可空）</p></div>
```
- 列表页标题 24/700，内容页 32/700，居中；简介 14–16 灰居中。
- 面包屑当前项橙色；**本页唯一 H1 = 子页头标题**（详情页用真实实体名作 H1）。

### 2.3 容器与栅格
- `--container: 929px`（内边距 24，内容≈881），页头/页脚外框全宽白底、内对齐容器。
- 网格：桌面 3 列 / 平板(≤992) 2 列 / 移动(≤768) 1 列。

### 2.4 页脚 `PublicFooter.vue`
```
<footer class="yq-footer">              // 白底，padding 40 0
  <div class="foot-cols">               // flex 四列 space-between，列间 border-left #CCC + padding-left 16
    Products | About/Factory | Services | Explore(News/Contact/Sitemap)
  </div>
  <div class="foot-bottom">© 2026 YQ Wire Mesh. All rights reserved.</div>  // 居中 12 #282828
</footer>
```

### 2.5 悬浮件（全局，仅前台）
- **右侧社交 rail**：固定右侧居中，蓝色胶囊，可折叠，`aria-label`。
- **右下 Leave Your Message**：固定右下主蓝胶囊，点击开 §6.2 询单弹窗；`env(safe-area-inset-bottom)`。
- 统一 `z-index` 分层：内容 < rail/按钮(900) < 弹窗遮罩(1000) < 弹窗(1001)。

---

## 3. 逐页结构蓝图
### 3.1 首页 `Home.vue`
Hero(全宽实景图+左文案) → 数据横带(4 硬数据居中) → 产品推荐(3–4列网格卡+View all) → 行业应用(3列图文/图标卡) → 关于(图文两栏) → 实力/工厂(认证+工厂图，唯一深色点缀带可选) → 新闻(3列卡+View all) → 品牌收口CTA(深/蓝横带+Get a Quote) → 页脚。
### 3.2 产品列表/分类 `Products.vue`/`ProductCategory.vue`
SubHead → 分类标签(橙激活) → 3列产品网格卡 → 分页(居中橙)。
### 3.3 产品详情 `ProductDetail.vue`
SubHead面包屑 → 顶部两栏(左图库 / 右:H1品名+短描述+认证徽标+Request a Quote) → 分组规格表(桌面真表格/移动堆叠) →（可选Datasheet下载）→ 相关产品3列。
### 3.4 新闻列表 `News.vue`
SubHead → 两栏(左新闻卡列表 / 右:搜索+Popular Posts) → 分页。
### 3.5 新闻详情 `NewsDetail.vue`
面包屑 → 封面大图 → 两栏(左:橙标题+18/27正文 / 右:搜索+Popular Posts) → Related News。
### 3.6 关于 `About.vue`
SubHead → 公司介绍(图文交替) → Why Choose Us(图标卡) → 数据与认证 → 工厂环境 → `#contact`询单表单(§6.1)。
### 3.7 工厂 `Factory.vue`
SubHead → 能力/设备图标卡 → 工厂图库(3列直角图) → 认证 → CTA。
### 3.8 询单/联系 `#contact`
SubHead → 居中标题简介 → 居中窄表单(§6.1) →(可选)联系方式卡。

---

## 4. 组件规范
### 4.1 按钮 `.yq-btn`
主：主蓝实心白字直角 14/400 高40(大44) padding 0 20；次级：透明+蓝描边+蓝字直角；文字动作（MORE/Read more/View all →）：**橙**小字。废弃 `.btn-primary`/`.nav-cta`。
### 4.2 产品卡 `.yq-product-card`
直角、浅底、`aspect-ratio:1/1` 方图(object-fit contain)、标题16/400 `#797979`居中、橙MORE；hover 图微放大。
### 4.3 新闻卡 `.yq-news-card`
直角；缩略图16:10 + 标题18/400 + 日期12灰 + 摘要14灰 + Read more(橙)；列表横向卡&网格卡两式。
### 4.4 面包屑 `.yq-breadcrumb` / 4.5 分页 `.yq-pagination` / 4.6 分类标签 `.yq-tabs`（直角、激活橙/蓝）。
### 4.7 表单（§6.1）、规格表（§7）。

---

## 5. 设计令牌（沿用 P0 蓝白，微调结构值）
```css
:root{
  --color-primary:#00A2E9; --color-primary-deep:#002856; --color-primary-light:#36A9E1; --color-accent:#FF9055;
  --color-text:#212121; --color-text-heading:#111111; --color-text-muted:#797979;
  --color-border:#CCCCCC; --color-bg-subtle:#EFEFEF; --color-bg-card:#F6F6F6; --color-bg-dark:#161622;
  --font-sans:'Montserrat','Inter',system-ui,Arial,sans-serif;
  --radius:0; --radius-circle:50%;
  --container:929px; --header-util-h:40px; --header-logo-h:80px;
  --space-1:8px; --space-2:16px; --space-3:24px; --space-4:40px; --space-5:60px; --space-6:80px;
}
```
- 现有 `--yq-*` 兼容变量继续映射蓝白；P1 起逐步改名。

---

## 6. 询单表单与浮动弹窗
### 6.1 `#contact` 表单
居中窄卡(max720)；白底直角无重投影；输入桌面白底直角无边框+聚焦蓝描边；移动细描边2px#CBCBCB+小圆角≤4；主按钮主蓝直角全宽；内联成功/失败提示；Request a Quote 带品名跳入；清除红/绿硬编码。
### 6.2 浮动 "Leave Your Message" 弹窗
右下主蓝按钮→侧滑面板/模态复用 §6.1 表单 + `api.inquiries.publicSubmit`；遮罩/ESC/按钮关闭、锁滚动、移动全屏/底部抽屉、安全区、`aria-label`、焦点管理；挂载公开布局、管理端不显示、按需渲染、不引入额外 H1。

---

## 7. 产品详情规格表（真表格+分组）
数据：参数定义加 `group` 字段（结构/材质/力学/环境/包装…），无则单组。桌面 `<table class="yq-table">`（分组行 `th colspan` + 斑马纹 + 细线）；移动堆叠卡片(`data-label`)；矩阵型横滚+首列 sticky；`<caption>`+`<th scope>`；保留 Product JSON-LD。

---

## 8. 响应式（768 主断点）
移动不重设令牌：容器满宽、网格3→2→1、抽屉导航、子页头缩小、表格堆叠、页脚四列→2/1、悬浮 rail 收起、询单全屏/底部抽屉。硬验收：**无横向滚动**。

---

## 9. SEO / 可访问性 / 预渲染
每路由**恰好 1 个 H1**；抽屉导航链接常驻 DOM；语义 table、图片 alt、`aria-current`/`aria-label`、弹窗焦点管理；预渲染快照需含导航链接与正文；`vue-tsc --noEmit` + `vite build` 本地校验（prerender 由 CI 跑）。

---

## 9.5 后台完整管理前台（强制要求，2026-12-20 追加）

**原则：前台不存在"后台管不了"的内容。** 任何前台可见的文本/图片/链接/数值都必须有后台入口；前台代码**不得硬编码可见文案**（一律 `s(key, fallback)`）。

**三层机制（新增一个 key 必须三处同时改，缺一不可）：**
1. **前台读取**：组件用 `s('key','默认值')` 渲染。
2. **后台表单**：`frontend/src/views/Admin/Settings.vue` 增加该 key 的字段（label+默认值），经 `api.settings.save` 保存。
3. **后端白名单（关键坑）**：`backend/.../controller/PublicSettingController.java` 的 `PUBLIC_KEYS` **必须加入该 key**，否则 `/api/settings/public` 不返回，前台永远只显示默认值。

**内容类数据（已有后台 CRUD，无需改设定层）：** 产品(含规格)、分类、新闻、工厂图片、页面 Hero、首页图、页面参数等。

**前台区域 → 管理入口映射：**
| 前台位置 | 管理入口 |
| --- | --- |
| 顶部/抽屉导航、Leave Your Message 按钮 | 前台文案管理 › 全局文案 › Header + 通用/悬浮询单 |
| 页脚四列标题/链接/简介/版权 | 全局文案 › Footer |
| 悬浮件与询单弹窗（按钮/标题/占位/提交/成功/失败） | 全局文案 › 通用/悬浮询单 |
| 面包屑 Home、MORE、Read more、Back to top | 全局文案 › 通用/悬浮询单 |
| 首页/产品/分类/详情/新闻/工厂/About 各区块文案 | 对应页签 |
| 产品、分类、新闻、工厂图、Hero、首页图 | 对应实体管理页 |

**验收（硬性）：** ①`grep` 审计 public 组件/页面无未走 `s()` 的可见英文硬编码（数据/数字/单位除外）；②后台改任一文案→保存→前台对应位置变化；③新增 key 三处齐全。

### 附录 A：本次新增设置 key（P1 起逐阶段补齐）
- 页头：`global.header.leaveMessage`、`global.header.menu`
- 页脚：`global.footer.allProducts`
- 通用：`global.breadcrumb.home`、`global.more`、`global.readMore`、`global.backToTop`
- 悬浮询单：`global.floating.cta`、`global.inquiry.title`、`global.inquiry.desc`、`global.inquiry.name.ph`、`global.inquiry.company.ph`、`global.inquiry.email.ph`、`global.inquiry.product.ph`、`global.inquiry.message.ph`、`global.inquiry.submit`、`global.inquiry.sending`、`global.inquiry.success`、`global.inquiry.error`
（P2/P3 各页新增标签键随该阶段追加并同步 Settings.vue 与 PUBLIC_KEYS。）

---

## 10. 执行计划（分阶段，独立提交/验收）
> 每阶段：准备数据 → 本地改 → `vue-tsc`+`vite build`+桌面/移动截图对比 → 提交 → 推送 → Actions 绿 → 服务器拉取(写 deployed_sha) → 线上验收 → 回写本文件。
> **每阶段硬约束（§9.5）**：任何新增前台文案必须同时改三处——前台 `s(key)`、`Settings.vue` 字段、后端 `PublicSettingController.PUBLIC_KEYS`。

- **P0 令牌基建（已完成）**：蓝白令牌、直角、`.yq-table*`、`.yq-breadcrumb`。
- **P1 全局骨架重排**：`--container`→929；`PublicHeader`(工具条+居中Logo+汉堡抽屉)；`PublicFooter`(白底四列竖线)；新增 `SubHead`；新增悬浮件(社交rail+Leave Your Message 骨架)；`.yq-*` 基础类。
- **P2 列表与内容页**：Products/ProductCategory、News、About(含§6.1)、Factory、Home(Hero去网格+重排)；询单弹窗完整接表单。
- **P3 两个详情页**：ProductDetail(两栏+分组规格表+相关)；NewsDetail(面包屑+封面+双栏)；参数 `group` 数据(如需后端则迁移)。
- **P4 打磨与验收**：分页/标签强调色、hover、8倍数间距、空状态、可访问性抽查、全站移动无横滚、SEO 结构化数据。
- **P5 后台独立编辑页**：新闻/产品弹窗→独立路由页，分区+未保存提醒+富文本插表格+分组规格编辑（复用现有接口/权限）。**P5.1 产品已完（2026-12-20，见 §15.4）；P5.2 新闻待做。**

---

## 11. 风险评估（严肃评估）
| # | 风险 | 等级 | 影响 | 缓解 |
| --- | --- | --- | --- | --- |
| R1 | 结构重排覆盖全部前台页，爆炸半径大 | **高** | 任一页错乱即影响线上 | 分 P1–P3 独立提交；每阶段逐页桌面/移动截图比对；异常 `git revert` 单阶段 |
| R2 | 汉堡-only 导航降低可发现性/SEO 抓取 | **中高** | 用户难找入口、爬虫漏链 | 抽屉链接**常驻 DOM**（CSS 隐藏非 JS 注入）保证抓取；抽屉键盘可达；顶栏 Logo 可回首页；面包屑全站提供导航 |
| R3 | 容器收窄 929 导致首页/网格偏窄或留白过多 | 中 | 观感 | Hero 全宽不受限；网格卡≈272/卡对齐竞品；桌面/14/27 校验密度 |
| R4 | 规格 `group` 需后端/DB 变更、跨端 | 中高 | 阻塞 P3 | 优先用前端派生分组；若必须后端则单独小迁移并回归；无 group 时降级单表不阻塞 |
| R5 | 图片比例/缺失图导致卡片塌陷 | 中 | 布局抖动 | 固定 `aspect-ratio`+object-fit+占位底；真实/占位图均校验 |
| R6 | 悬浮件与弹窗/后台弹窗 z-index 冲突 | 中 | 遮挡 | 统一 z-index 分层量表；仅前台挂载 |
| R7 | 移动端表格/长品名横向溢出 | 中 | 体验/验收失败 | 堆叠/横滚+`scrollWidth<=innerWidth` 断言 |
| R8 | 全局令牌波及后台 | 低中 | 后台样式异常 | 后台独立类；改后抽查后台关键页 |
| R9 | 预渲染需线上数据，本地无法完整验 prv | 中 | 上线前才发现 | CI 跑 prerender 作发布门禁；本地 build+typecheck+截图；发布后抽查快照 |
| R10 | 一次性大改的回归面（询单提交/搜索/分页/SEO meta/JSON-LD） | 中高 | 隐藏回归 | 严格测试方案（§12）逐项覆盖 |
| R11 | 缺测试数据致截图无意义 | 中 | 视觉验收失真 | 先按下节"测试数据准备"灌入代表性数据再截图 |

**回滚**：每阶段一个提交；线上异常 `git revert <sha>` 或回退 deployed_sha 到上一版本并重建。全程先备份第 11 项数据。

---

## 12. 严格测试方案

### 12.1 测试数据准备（先做，否则验收失真）
本地测试栈（`yq-test-db` + 后端 jar + vite）灌入：≥3 个分类、每类 ≥4 产品（含真实图/占位图、含规格）、≥1 个带**分组规格**的产品、≥8 条新闻（含封面图）。脚本走公开/管理 API 或 SQL，写入测试库；**不得**污染生产。

### 12.2 构建门禁
- `vue-tsc --noEmit` 0 error；`vite build` 成功；CI `prerender` 成功（发布门禁）。

### 12.3 逐页自动化（Playwright，桌面 1440 + 移动 390）
路由：`/`、`/products`、`/products/:category`、`/products/:slug`、`/news`、`/news/:slug`、`/about`、`/factory`、404。
每路由断言：
1. **无横向滚动**：`scrollWidth <= innerWidth + 1`（桌面+移动）。
2. **恰好 1 个 H1**：`document.querySelectorAll('h1').length === 1`（预渲染页同步校验）。
3. **关键结构存在**：面包屑(内页)、页脚、页头 Logo/汉堡、网格卡数量>0。
4. **控制台无 error**（allowlist 第三方）。
5. 输出桌面 + 移动**整页截图**归档比对。

### 12.4 功能回归
- 询单表单提交：`#contact` 提交成功提示 + 后端落库（查测试库 inquiries 计数 +1）。
- 浮动 Leave Your Message：打开→填→提交成功；ESC/遮罩关闭；移动全屏不遮挡。
- 产品 "Request a Quote"：跳 `#contact` 且"意向产品"自动带入品名。
- 汉堡抽屉：桌面/移动均可开合、分类展开、链接跳转正确、键盘 Tab/ESC、焦点归位。
- 分页 / 分类标签切换 / 新闻 Popular Posts 链接。
- 新闻列表搜索（如实现）过滤正确。

### 12.5 视觉对齐（结构级）
对齐竞品截图逐页比对：页头（居中Logo+工具条）、子页头（面包屑+居中标题）、3列网格卡、新闻双栏、白底四列页脚、悬浮件位置。人工 + `compare_images` 辅助。

### 12.6 可访问性与 SEO
- `aria-current`/`aria-label` 存在；弹窗焦点陷阱；对比度达标。
- 预渲染 HTML：每页 1 H1、导航链接在快照内、meta/title/canonical 未破坏、Product/News JSON-LD 完整。

### 12.7 线上验收
Actions 绿 → deployed_sha 核对 → 生产逐页抽查（桌面+移动截图）+ 询单真实提交 → 无横滚、无 error。

---

## 13. 验收清单（全部满足才收工）
- [ ] 构建/类型/CI prerender 全绿。
- [ ] 页头(工具条+居中Logo+汉堡)、子页头(面包屑+居中)、页脚(白底四列竖线)、容器 929 全站统一。
- [ ] 产品/分类 3列网格卡+橙MORE；新闻双栏+侧栏；新闻详情双栏；产品详情两栏+分组规格(桌面表/移动堆叠)。
- [ ] 悬浮社交 rail + Leave Your Message 弹窗可用（提交落库）。
- [ ] 逐页桌面/移动截图对齐结构；全站无横向滚动；每路由 1 H1。
- [ ] 询单/搜索/分页/导航/JSON-LD/meta 回归通过。
- [ ] Actions 绿、deployed_sha 正确、线上抽查通过。

---

## 14. 决策记录
- 2026-12-20：换竞品蓝白；白底为主；正文 17→18；产品详情桌面真表格+分组/移动堆叠；分阶段 P0→P5；后台新闻/产品改独立编辑页；**汉堡抽屉导航（照竞品）**；**容器 929**；**Hero 全宽实景图+左文案**。
- 2026-12-20（用户补充）：桌面导航改为可见横向导航 + `Products` 悬停下拉（文字右侧上下箭头、平滑切换动效），移动端保留汉堡抽屉；据此覆盖原"桌面仅汉堡"决策。
- 性质：一次性最终改版，改完不再改。

> 本方案为最终确认稿。确认后从 **P1** 开始执行，逐阶段严格测试并回报。

---

## 15. 执行记录（2026-12-20）

### 15.1 本轮完成

- **P1 全局骨架**：`--container: 929px`；页头深色工具条（40px）+ Logo 左置 + 桌面横向导航 + 右侧 Leave Your Message；移动端汉堡抽屉；`SubHead`（面包屑 `#EFEFEF` + 居中标题/简介）；白底四列竖线页脚；右侧社交 rail + 右下询单弹窗（复用 `api.inquiries.publicSubmit`）；`.yq-*` 基础类。
- **导航（本轮追加需求）**：桌面 `Products` 悬停展开分类下拉；文字右侧上下箭头，悬停 0.28s 平滑翻转；下拉面板 0.26s 淡入+位移过渡；`hover` 与 `focus-within` 双触发，键盘可达；移动端仍用汉堡抽屉（分类直达分类页）。
- **P2 列表与内容页**：Home（全宽 Hero + 左文案、数据横带、3 列产品卡、行业应用、About、实力横带、3 列新闻、FAQ、CTA）、Products（分类标签 + 3 列网格 + 橙色分页）、ProductCategory（子页头 + 标签 + 网格 + 分页 + GEO 内容）、News（左列表 + 右搜索/热门文章 + 分页）、About（图文、优势卡、能力、工厂横带、居中窄表单）、Factory（能力卡 + 3 列图库 + 认证 + CTA）。
- **P3 详情页**：ProductDetail（面包屑 + 两栏图/信息 + 认证徽标 + 询价带入品名 + 分组规格表（桌面表格/移动堆叠）+ 相关产品）；NewsDetail（面包屑 + 封面 + 左正文 18/27 + 右搜索/热门 + 相关新闻）；规格按参数名自动分组，分组标题可在后台改。
- **P4 打磨**：分页/标签/面包屑当前项统一橙色；8 倍数间距；空状态；全站无横向滚动；每路由恰好 1 个 H1；`vue-tsc` + `vite build` 通过；桌面 1440 / 移动 390 逐页自动化断言通过。
- **后台完整管理（§9.5）**：新增前台文案全部走 `s(key, fallback)`；`Settings.vue` 补齐字段；`PublicSettingController.PUBLIC_KEYS` 同步（脚本审计：0 缺失）。产品/分类/新闻/图片/Hero 继续由既有后台 CRUD 管理。

### 15.2 验证脚本

- 布局/结构：`scripts/local-test/ui-redesign-local-verify.mjs`（H1、横向滚动、页脚四列、导航悬停下拉、桌面+移动截图）。
- 功能回归：`scripts/local-test/ui-redesign-functional-check.mjs`（分类切换、新闻搜索、规格分组、询价带入品名、移动抽屉）。

### 15.3 待办

- P5.2 后台新闻弹窗→独立编辑页（新闻字段已可管理，纯交互形态升级）。
- 线上发布与生产逐页抽查（需 GitHub Actions 绿 + deployed_sha 同步）。

### 15.4 P5.1 产品独立编辑页（2026-12-20 已完成）

- 路由：`/admin/products/new`、`/admin/products/:id`；列表“添加/编辑”改为跳转独立页。
- 产品编辑页（`views/Admin/ProductEdit.vue`）：基础信息、图片、短描述、分组规格表格编辑、wangEditor 富文本正文（内置表格按钮 + 可插入表格按钮）、GEO 内容、草稿/发布/下线、未保存离开提醒。
- 分组规格：按“分组/参数名/值/单位/排序”保存为 `product.specs` JSON 数组；分类参数可设置默认分组（`Admin/Categories.vue` 参数顺序行新增“规格分组”输入）。
- 富文本正文：新增 `product.content_html`（Liquibase `026-product-content-html`）；前台产品详情新增“Product Overview”区渲染（DOMPurify 清洗），表格样式沿用 `.yq-prose`。
- 验证：`vue-tsc`、`vite build`、`mvn package` 通过；`scripts/local-test/p5-product-editor-check.mjs` 11/11 通过（新建→表格插入→草稿→回显→发布→前台渲染→分组→清理）；公共页布局与功能回归保持全绿。


