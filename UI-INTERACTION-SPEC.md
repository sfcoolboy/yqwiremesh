# 交互规范（前台 Public）

> 用途：**前台**（公开站点）的交互唯一依据。后台见 `ADMIN-DESIGN-SPEC.md`。写需求方案时对照引用编号（如 `P-NAV-03`），验收时逐条断言，复盘时只追加、不回改历史结论。
> 来源：从 REQ-13（后台有界滚动）、REQ-22（导航单箭头）、REQ-25~30（前台重构令牌/下拉/表单）、REQ-31（首页区块/News 标签/Contact）、REQ-32（后台首页新闻槽位可滚动/折叠）等已落地实现中反推，全部有代码或已验收结论支撑。
> 维护：每条规则必须能指向「代码位置或验收脚本」。新增需求若引入新交互，先在本文件追加条目，再落代码。
> 2026-12-23 起：后台（/admin/**）规范独立为 `ADMIN-DESIGN-SPEC.md`；本文件只保留前台 G-*/P-* 与竞品实测交互。

**视觉整改确认规则（2026-12-24，硬约束）**：用户指出“未达到要求/与竞品差距大/不满意”时，先停止改代码，按 `AGENTS.md`「二之补充 2」执行：① 一句话结论（是否达到）；② 逐项具体原因（字体、颜色、图片、间距、列数、渐变、缓存等，需带截图/实测证据）；③ 分维度详细整改方案（现在→改成→可见效果，含多方案与推荐）；④ 用户明确确认后才改代码、提交、部署。未确认前不得以“顺手调一下”为理由直接改。

**有效基准截图与真实数据视觉验收规则（2026-12-28，硬约束）**：详见 `AGENTS.md` 同名条款。要点：① 竞品基准截图必须先验证 CSS 已加载（关键 computed style 生效），无样式/裸链接截图无效；② 最终视觉验收必须用真实产品/真实配置/真实图片，不得用 1×1 假图或合成少量数据替代；③ 必须断言图片 `complete && naturalWidth>0`、显示比例与原图误差≤1%、不裁剪水印，以及关键元素 computed style 并保存三视口模块截图；④ 模块截图必须与有效竞品图执行 `compare_images`，high/medium=0，low 逐条书面说明，禁止用“仅按结构对照/沿用本站设计体系”放行差异；⑤ 保存后即时性必须验证接口 no-store + 客户端刷新可见 + 覆盖旧预渲染。

---

## 0. 优先级与裁决顺序

1. 安全 / 数据正确（询单不丢、权限不越权、危险操作可逆）
2. 本规范
3. 设计稿（Pixso/Figma）的视觉细节
4. 个人偏好、竞品做法

冲突时按上表顺序裁决；若设计稿要求违反规范，须在本文件记录「例外 + 理由 + 日期」。

---

## 1. 通用原则（G）

| 编号 | 规则 | 依据 |
|---|---|---|
| G-01 | **无横向滚动**：任何页面在 390 与 1440 视口下 `scrollWidth - innerWidth ≤ 1`。 | e2e `public-layout.spec.ts`、`req31-prod-verify.mjs`、`req38` |
| G-02 | **单 h1**：一个页面有且仅有一个 `<h1>`，其余标题按 h2/h3 递减。 | e2e `h1Count === 1` |
| G-03 | **操作有反馈**：任何异步动作必须出现 加载中 → 成功 / 失败 三态之一；禁止点击后无变化。 | 后台 `saving/success/error`、前台 `submitting` |
| G-04 | **状态可见**：当前所在页、当前激活标签、当前选中项必须有可见差异（下划线 / 底色 / `aria-current`）。 | `P-NAV-05`、`P-TAB-03` |
| G-05 | **可逆优先**：删除类操作先确认；不可恢复的删除必须直说「不可恢复」。 | `ADMIN-DESIGN-SPEC.md` §12 `A-DANGER-01` |
| G-06 | **文案说人话**：面向客户用英文完整句；后台内部用中文，且空态/失败态必须写「下一步怎么做」。 | `ADMIN-DESIGN-SPEC.md` §12 `A-LIST-03` |
| G-07 | **键盘可达**：可点击元素必须是 `button` / `a` / `label`，禁止 `div @click`；图标按钮必须有 `aria-label`。 | `PublicPagination`、`PublicFooter` |
| G-08 | **不阻塞**：耗时操作不得锁死整个页面（用局部 loading），不得使用同步 `alert` 作为主反馈。 | 见 `§9 已知偏差` |
| G-09 | **动效克制**：状态反馈 0.15–0.3s；超 0.4s 的动效只允许出现在图片 hover 这类装饰性场景；`prefers-reduced-motion: reduce` 时必须关闭位移动效。 | `style.css`、`Home.vue` `.factory-card img` 0.45s |
| G-10 | **中英不混排**：前台全英文（含 aria/alt/占位符），后台全中文。 | 全站现状 |

---

## 2. 全局令牌（Design Tokens）

| 类别 | 值 | 用途 |
|---|---|---|
| 主色 | `--color-primary: #00A2E9` | 主按钮、链接、激活下划线 |
| 深主色 | `--color-primary-deep: #002856` | Hero 遮罩、占位卡底 |
| 强调橙 | `--color-accent: #FF9055` | **仅**「当前位置 / 激活态」 |
| 正文/标题 | `#212121` / `#111111` | 正文 18px、标题分级 |
| 弱化文字 | `#797979` | 说明、meta |
| 边框/浅底 | `#CCCCCC` / `#EFEFEF` / `#F6F6F6` | 卡片、分区 |
| 圆角 | `--radius: 0` | 默认直角；例外：产品侧栏标题 10px、移动分页 2px、语言下拉 3px（逐项以竞品实测为准） |
| 字体 | `Montserrat → Inter → system-ui` | `body` 18px（前台） |
| 容器 | `--yq-container: 1464px` | 1920→1464；≤1680→1300；≤1440→1200；≤1280→98%（与竞品一致） |
| 阴影 | `--shadow-soft: 0 8px 20px rgba(0,0,0,.12)` | 浮层、下拉面板 |
| 层级 | header 100 / mega 120 / float 900 / inq-mask 1000 / drawer-mask 1090 / drawer 1100 / confirm 200(局部) | 新增浮层必须落在这套阶梯内 |
| 图片上限 | 3MB，提示「图片太大，请控制在3MB以内上传」 | `api/index.ts:8` |

**断点**（只允许使用这几个值，禁止临时新增）：`1200 / 1100 / 992 / 900 / 768 / 767 / 700 / 560`。
- 前台栅格：4 列 → ≤900 变 2 列 → ≤560 变 1 列；3 列 → ≤992 变 2 列 → ≤768 变 1 列。

---

## 3. 前台（Public）交互规范

### 3.1 布局与滚动

| 编号 | 规则 |
|---|---|
| P-LAYOUT-01 | 页面骨架固定为 `PublicHeader → 内容（.yq-main）→ PublicFooter`，内容区宽度受 `--yq-container` 约束；区块之间用 `padding-top` 拉开呼吸，不加分隔线。 |
| P-LAYOUT-02 | 禁止出现整页水平滚动容器；表格/长图表改用纵向卡片或横向拖拽独立容器，并给出视觉提示。 |
| P-LAYOUT-03 | 超过 8 条的分页列表必须分页（`PublicPagination`），不得无限长滚动。 |
| P-LAYOUT-04 | 移动端页面底部预留 `env(safe-area-inset-bottom)`，避免浮层与手势条重叠。 |

### 3.2 顶部导航

| 编号 | 规则 |
|---|---|
| P-NAV-01 | 顶栏 `position: sticky; top: 0; z-index: 100`，白底；滚动过程中高度不变。 |
| P-NAV-02 | 有子项的一级项**只允许一个箭头**（`NavIcon` 单一 chevron），不得箭头+三角并存。 |
| P-NAV-03 | 悬停展开秒开（无延迟），箭头 `transform` 0.3s 旋转 180°；面板从 `top:100%` 向下展开并带 `--shadow-soft`。 |
| P-NAV-04 | 鼠标移出「导航项 + 面板」整体区域才收起，防止斜向移动误关。 |
| P-NAV-05 | 当前页高亮用 `--color-accent`；父级命中子页时父级也高亮。 |
| P-NAV-06 | ≤768 收为抽屉：遮罩 `rgba(0,0,0,.4)`，抽屉宽 320px（`max-width: 86vw`），`transform` 0.25s 入出，点遮罩/Esc/关闭按钮均可关闭。 |
| P-NAV-07 | 导航数据来自后台「导航管理」，新增项无需改代码；但**图标**必须用 `NavIcon` 已支持的名字。 |

### 3.3 Hero 与区块标题

| 编号 | 规则 |
|---|---|
| P-HERO-01 | Hero 图片按 `home-slide` 顺序轮播；未配置时回退 `page-hero(page=home)`，再回退纯深色底——**任何情况下不允许白屏或无字**。 |
| P-HERO-02 | Hero 必须叠加半透明深色遮罩保证文字对比度，主标题 ≤2 行，`EST …` 小标题居上。 |
| P-HERO-03 | 轮播自动播放且有暂停语义（hover 暂停或提供控制点）；不自动播放时首屏必须是第 1 张。 |
| P-SEC-01 | 每个区块一个居中标题 + 主色短下划线（`section-heading`），下划线宽度固定、不随文字长度变化。 |
| P-SEC-02 | 区块内容数量不足时（如图片没配）**显示文字占位卡，不整块消失**；唯一例外是「合作品牌」「News 标签」这类依赖外部内容的区块，见 P-SEC-03。 |
| P-SEC-03 | News 区规则：合格标签 ≥3 才渲染标签页；0–2 时显示占位文案「News is being updated. Please check back soon.」而不是消失。 |

### 3.4 卡片

| 编号 | 规则 |
|---|---|
| P-CARD-01 | 卡片结构固定：图（4:3 或 3:4）→ 标题 → 一句副文案 → 「Read more →」；整卡可点，链接文案在三处（Featured / Applications / News）保持同名。 |
| P-CARD-02 | 卡片 hover：仅图片 `scale(1.1)`（`.35s ease`，见 I-CARD-01 实测）+ 标题变主色；**不做位移、不做阴影突变**，避免布局抖动。 |
| P-CARD-03 | 未配图卡片用 `--color-primary-deep` 底色 + 白字，标题/副标题/链接三件套齐全，保证信息可读。 |
| P-CARD-04 | 一行卡片数：Featured 固定 3 列（满宽），Applications 固定 5 列（桌面满宽，≤1200 缩间距、≤768 横滑），响应式下**不得出现半个卡片**。 |

### 3.5 标签页（News & Insights）

| 编号 | 规则 |
|---|---|
| P-TAB-01 | 标签由后台「首页新闻展示」槽位顺序决定，最多 4 个；每个标签对应 1 条新闻。 |
| P-TAB-02 | 图片数决定布局：3 张 = 3 列 ≈1:1 裁切，4 张 = 4 列 3:4 裁切；裁切用 `object-fit: cover`，主体居中（在后台提示用户）。 |
| P-TAB-03 | 激活标签：主色底线 + 主色文字；切换只换内容区，不跳页、不改 URL、不滚动回顶部。 |
| P-TAB-04 | 切换项数 ≤4，移动端横向可滑，且在 390 宽下不得挤压换行成两行以上。 |

### 3.6 表单（询单 / Contact）

| 编号 | 规则 |
|---|---|
| P-FORM-01 | 联系渠道三类齐全：Phone / WhatsApp / WeChat；字段名与后台询单列表列名一致，便于对账。 |
| P-FORM-02 | 必填项加 `*` 且用原生 `required`；邮箱用 `type="email"`。服务端错误显示在提交按钮上方（`.error-msg` 红字）。 |
| P-FORM-03 | 提交中：按钮 `disabled` + 文案改 `Sending...`；提交成功：就地替换为成功提示（不弹浏览器 alert），并清空表单；失败：保留用户输入。 |
| P-FORM-04 | 表单字段中**不出现**与业务上下文不一致的项（例：Contact 页不设「Interested Product」，因为入口不一定来自产品页）。 |
| P-FORM-05 | 表单布局：桌面 2 列（`.field` 网格），≤560 单列；标签在输入框上方，占位符给示例值。 |
| P-FORM-06 | 反垃圾：浮层询单与页面表单共用同一提交接口与校验，不做两套逻辑。 |

### 3.7 浮层与浮动入口

| 编号 | 规则 |
|---|---|
| P-FLOAT-01 | 右侧浮动轨道（Language / 回到顶部 / Leave Your Message）`z-index: 900`，与页脚保持 ≥16px 间距，移动端右移距离 ≤10px。 |
| P-FLOAT-02 | 浮层询单：从右下上滑进入，遮罩点击可关，Esc 可关，内容区独立滚动，移动端满宽且留底部安全区。 |
| P-FLOAT-03 | 浮层与页面内表单为**同一份文案与字段**，改一处必须同步另一处。 |

### 3.8 加载 / 空 / 错误

| 编号 | 规则 |
|---|---|
| P-STATE-01 | 首屏静态内容（Hero 文案、区块标题）必须由构建期预渲染，不因接口慢而空白。 |
| P-STATE-02 | 接口数据区加载中显示骨架或占位块，不显示 "Loading..." 纯文字。 |
| P-STATE-03 | 空态文案必须是「面向客户的一句话」，不得出现后台用语（如「请先配置」）。 |
| P-STATE-04 | 单区块接口失败只降级该区块（隐藏或空态），不得整页白屏，`console` 不得报未捕获错误。 |

### 3.9 SEO 与可达性交互

| 编号 | 规则 |
|---|---|
| P-SEO-01 | 每页一个 `canonical`，指向 `https://www.yqwiremesh.com/<path>`；旧路径保留 301（如 `/contact-us → /contact`）。 |
| P-SEO-02 | 结构化数据按页类型给出（Contact = `ContactPage` + `LocalBusiness`），序列化后必须是合法 JSON。 |
| P-SEO-03 | 所有内容图必须有 `alt`（后台可编辑），装饰图 `alt=""`。 |
| P-SEO-04 | 新页面必须同时进 `sitemap.xml` 与主导航（经后台导航管理）。 |

### 3.10 竞品实测交互（I-xx，来源：脚本实测，禁止臆测）

来源脚本：`scripts/online-test/competitor-interactions.mjs`（Playwright 1440×900，完整 Chrome UA + `Referer`），
原始数据：`docs/competitor-ref/interactions-1440.json`。所有数值均为 `getComputedStyle` 的 hover/click 前后差值，不是估计值。

| 编号 | 目标 | 实测行为（竞品原值） | 我方要求 |
|---|---|---|---|
| I-NAV-01 | 一级导航文字 | hover：`#202020 → #11A8EA`，过渡 `all .3s ease` | 同值，含当前页高亮 |
| I-NAV-02 | 二级下拉面板 | 初始 `opacity:0` + `scaleY(0)`，hover 后 `opacity:1` + `scaleY(1)`，0.3s | 同上；移出「项+面板」整体才收起 |
| I-NAV-03 | 搜索图标 | 两个图标叠放：hover 时旧图标 `opacity 1→0 + scale(.6) translateY(-60%)`，新图标反向进入 | 若做搜索，按此双层交叉动画 |
| I-BTN-01 | 「Contact Us」 | hover：`bg #00a2e9 → transparent`，文字转 `#00a2e9`，`transition: .35s ease-in-out`（竞品 CSS 里颜色写成了非法的 `##00a2e9`，导致文字仍为白——按其**意图**实现） | 透明底 + 主色字 + 主色描边，0.35s |
| I-BTN-02 | Factory「MORE DISPLAY」 | 196×49、18px、`text-transform: uppercase`；hover：`bg #00a2e9 → transparent`，文字 `#fff → #00a2e9`，0.35s ease-in-out | 已按此实现（`.factory-cta .yq-btn`） |
| I-CARD-01 | 新闻/工厂卡片 | 卡片本身不变；`img` hover `scale(1.1)`，`transition: .35s`；图片容器 `overflow:hidden` | 卡片图统一 `scale(1.1)` / `.35s` |
| I-CARD-02 | 卡片内链接 | 「Learn More」`21px #36A9E1`，hover 无变化（颜色变化来自父级 `a` 的继承，非独立效果） | 不在 Learn More 上做额外 hover 变形 |
| I-SOC-01 | 订阅区社交图标 | `li:hover a { transform: rotate(15deg) }`，`transition: .35s ease-in-out`（`matrix(0.9659,0.2588,-0.2588,0.9659)` = 15°） | 同值，hover 整个 `li` 触发 |
| I-FOOT-01 | 页脚链接 | `#282828 → #FF9055`，`transition: .3s` | 同值 |
| I-FOOT-02 | 页脚排版 | 栏目标题 21px/600 黑色；链接 16px / 行高 36px；栏间 1px 竖线；上内边距 98px、下 92px；版权条 `border-top 1px #b9b9b9`、上下 18.5px | 同值（已实现） |
| I-GOTOP-01 | 回到顶部 | 固定 `right:50px; bottom:50px; 50×50`，`bg #00a2e9`，`box-shadow 0 0 8px rgba(0,0,0,.2)`；未滚动时 `opacity:0 + translateY(100%) + visibility:hidden`，滚动后加 `.active` 才显示；hover 时箭头 `translateY(-15px) scale(.5)` 淡出、`TOP` 文字 `translateY(10px)→0` 淡入 | 同值：滚动 >1 屏才出现，hover 有箭头/文案切换 |
| I-LANG-01 | 语言切换 | 初始 `opacity:0; visibility:hidden`，点击标题后下拉层高度 `431.8px → 42px` 收起/展开，0.3s | 下拉层淡入 + 高度过渡，点外部关闭 |
| I-FLOAT-01 | 询单浮层 | 右下角固定面板（`.inquiry-pop`），标题「Leave Your Message」常驻吸底，表单字段 Name / Email / Phone·WhatsApp·WeChat；已在首页吸底全宽实现 | 保持吸底全宽；展开/收起 0.3s |

**执行要求**：以上任一条与我方实现不一致时，以本表为准；改动后必须用同一脚本对我方站点复测，差值需归零（或写入 §9 已知偏差）。

---

### 3.11 产品列表页（Products）

**成果样本**：`docs/competitor-ref/products-all-competitor-932.png`（竞品有效样本）、`docs/competitor-ref/products-all-online-1440-v3.png`（我方旧版）；以 1920 视口验收。

**布局（1920 主基准，竞品 1464 规则）**
- 容器 1464 居中；1920 下左侧分类栏 396、栏间距 68、右侧主区 1000；≤1440 下侧栏 300、间距 20，三列卡片约 267px。
- 右侧产品网格固定 **3 列**，外层间距 15px 13px；每卡 `padding:9px`、整卡浅灰 `#F6F6F6`、圆角 0。
- 每页 **12** 条；单页也显示分页；移动端隐藏左侧树，改为顶部“Product Classification”折叠面板，无横向滚动。
- H1：1920 下 37px；≤1440 28px；≤1280 24px；≤560 20px；简介 18px。

**产品卡（必须逐项一致）**
| 项 | 规范值 |
|---|---|
| 卡片 | `background:#F6F6F6; padding:9px; border:0; border-radius:0` 无阴影 |
| 内层 | `background:transparent; padding:0;` 高度撑满 |
| 图片 | **1:1 方图**，图区白底并带 **10px 白色内衬**（`padding:10px; box-sizing:border-box`），图片 `object-fit:contain`，容器 `overflow:hidden`；hover 只缩放图片 `scale(1.1)`、`.35s ease` |
| 标题 | 16px / 400 / `#797979` / 行高 20px；居中，最多 2 行，最小高度 40px；hover `#FF9055`；固定规范，后台不提供可编辑项 |
| MORE | 13px / 400 / `#FF9055` / 行高 19px；大写，上距 6px、底部 padding 9px |
| 链接 | 整卡跳 `/products/:category/:slug`；hover 只变标题色，不改变卡片底色 |

**后台一致性**：产品编辑页图片上传提示必须写“1:1（建议 1200×1200）、白底/透明、主体居中留边；列表卡保留 10px 白色内衬，详情主图不保留内衬”；后台「产品页文案 → 产品列表页」必须声明卡片样式为固定规范，不提供可编辑项，避免前后台两套来源。

**产品详情首屏**
- 外框跟全站容器；首屏 `45% / 1fr`、gap 40；左侧图库、右侧信息顶部对齐。
- 图库：1px `#D0D0D0` 外框、白底、无 10px 内衬；主图 1:1、`object-fit:contain`；有附图时底部 20px；缩略图区左对齐并留 10px 内边距（2026-12-26）。
- 附图：总图最多 4 张（主图 + 3 张附图）；缩略图 85×85、外层 87×87、间距 12px；当前项 1px `#00A2E9`，其他 `#DDD`。
- 右侧顺序固定：H1 → 重要参数（`· 参数名 参数值`，最多 5 条）→ 分割线 → 产品描述 → 橙色 Contact Us（文字左、图标右）。
- Contact Us 跳 `/contact?product=<URL编码产品名>#contact-form`；不预填 message、不显示产品输入框，提交时隐藏 `interestedProduct`。
- 相关产品 4 个，沿用 1:1 产品卡。
- 移动端 ≤900 单列，Contact Us 通栏。

**左侧分类树**
- 标题块 Product Classification：整块 `#ff9055`、白字 21px / 400、行高 54px、左内边距 45px、左对齐、圆角 **10px**。
- 一级组 18px / 400 / `#797979`，行高 54px、右侧箭头、底边框 2px `#f1f1f1`，默认全部收起；仅当前组展开。
- 二级分类 14px / 400 / `#425664`；当前项及祖先组橙色 `#ff9055` 并加左侧 2px 竖线。
- 顶部导航一级组点击 → `/products?group=<slug>` 展开该组并只显示组内产品；分类点击 → `/products/:categorySlug`。
- 展开/收起只改变箭头方向与子项显隐，不做位移动画。

**分页**
- 12/页；数字页签 + `Next >` + `>>` + `Page x / y`；33px 高、1px `#ccc` 边框、桌面圆角 0、移动端 2px；当前页橙底白字；单页同样显示 `Page 1 / 1`。

### 3.11.1 富文本正文排版（竞品产品详情页实测，2026-12-25）

- 实测页面：`https://www.slocable.com.cn/crimp-free-connector-solar-connector-product/`、`.../slocable-20kw30kw40kw-on-wall-dc-ev-charger-product/`
- 实测视口：1920 / 1440 / 390，三档字号一致（两页互相印证）。
- 竞品实测：正文 `16px/400`；`li`/`td`/`a` 同为 `16px/400`；H1 `32px/700`；H2 `24px/700`；H3 `18.72px/700`（浏览器默认 1.17em）；H4 未出现。
- 补测记录：竞品详情正文容器 `.fl-rich-text` 无任何排版样式（正文与 body 均为 `Times New Roman`、链接为浏览器默认 `#0000EE`、表格 `1px outset`），字号层级即浏览器默认值；因此只对齐字号与字重，字体族/链接色/表格边框/`normal` 行高不照抄。
- 本项目规范（富文本内容区 `.yq-prose` 与后台富文本编辑器统一）：正文 **16px/400**、H1 **32px/700**、H2 **24px/700**、H3 **18px/700**（竞品 18.72 取整，用户 2026-12-25 确认）、H4 **16px/700**；行高保持 1.75（正文）/1.3–1.45（标题）。
- H4 为补充规范：竞品无 H4 样本，采用与正文同字号、700 字重。
- 后台编辑器：正文基准 16px，标题尺寸与前台一致；工具栏新增字号下拉 **12–40px**（步长 1，默认“默认 16”，写为 `span style="font-size:Npx"`），“清除格式”复位字号。
- 前台净化：`sanitize.ts` 只保留 `color`/`background-color`/`font-size`/`text-align`/`width`/`height` 六类内联样式；`font-size` 仅接受 px 并钳制 10–72。
- 该规范只作用于富文本正文区；全站导航、卡片、表格等非正文组件仍按各自规范。
- 证据：`docs/competitor-ref/slocable-product-typography-{1920,1440,390}.png`、`slocable-product-typography-measured-*.json`。

**竞品 / 我方三视口对照表（2026-12-25 补测）**

| 项 | 竞品 1920 | 竞品 1440 | 竞品 390 | 我方 1920 | 我方 1440 | 我方 390 | 结论 |
|---|---|---|---|---|---|---|---|
| 正文 | 16/400 | 16/400 | 16/400 | 16/400 | 16/400 | 16/400 | 一致 |
| H1 | 32/700 | 32/700 | 32/700 | 32/700 | 32/700 | 32/700 | 一致 |
| H2 | 24/700 | 24/700 | 24/700 | 24/700 | 24/700 | 24/700 | 一致 |
| H3 | 18.72/700 | 18.72/700 | 18.72/700 | 18/700 | 18/700 | 18/700 | 有意偏差：取整（用户确认） |
| H4 | 无样本 | 无样本 | 无样本 | 16/700 | 16/700 | 16/700 | 补充规范 |
| 表格单元格 | 16/400 | 16/400 | 16/400 | 16/400 | 16/400 | 16/400 | 一致 |
| 行高 | normal≈1.15 | 同 | 同 | 1.75 | 1.75 | 1.75 | 有意偏差：可读性 |
| 字体族 | Times New Roman（无样式） | 同 | 同 | 站点字体 | 同 | 同 | 有意偏差：竞品缺陷 |
| 链接色 | 默认蓝 `#0000EE` | 同 | 同 | 品牌蓝 | 同 | 同 | 有意偏差：竞品缺陷 |

> 我方数值来自 `rte-typography-test.mjs`（36/36）与线上 `rte-typography-online-test.mjs`；竞品数值来自两页实测 JSON（`crimp-free-connector-*`、`slocable-20kw30kw40kw-on-wall-dc-ev-charger-*`）。

### 3.12 首页行业应用（Industry Applications）

**成果样本**：`docs/competitor-ref/home-applications-online-1440-v2.png`（线上）、`docs/admin-ref/home-applications-light-v3.png`（本地）；以 1920 视口验收。

- 区块：白底，**满宽 100%**（不套 1464 容器）；5 列，gap 30，卡片 `aspect-ratio:268/381`，圆角 0，图片 `object-fit:cover`，hover `scale(1.1)`、`.35s ease`；1920 下单卡约 360px。
- 标题：区块标题沿用 G 系列 64px / 400 / `#29364E` + 90×2px `#00A2E9` 下划线；卡片标题默认 20px / 400 / `#36A9E1`，**左对齐**，底部 `padding:25px 8%`，hover `bottom:0→10px`、`.35s ease`。
- **底部双色浅灰渐变遮罩**（必须有肉眼可见层）：
  - CSS 变量：`--app-overlay-start-rgb:255,255,255`、`--app-overlay-start-opacity:0`、`--app-overlay-end-rgb:232,232,232`、`--app-overlay-end-opacity:1`、`--app-overlay-height:30%`（默认）。
  - 实现：`.application-card::after` 绝对定位贴底、高 `var(--app-overlay-height)`，`linear-gradient(to top, rgba(end,endOp) 0%, rgba(end,endOp*.75) 45%, rgba(start,startOp) 100%)`，`z-index:1`，标题 `z-index:2`。
  - 后台字段：`overlayStartColor`（默认 `#ffffff`）、`overlayStartOpacity`（默认 0，0–100）、`overlayEndColor`（默认 `#e8e8e8`）、`overlayEndOpacity`（默认 100，0–100）、`overlayHeight`（默认 30，20–70）；保存后刷新前台立即生效，不依赖静态重建。
  - 兼容：旧 `overlayColor` / `overlayOpacity` 作为结束色回退，新字段优先。
- 后台字段必须同时加入 `PublicSettingController.PUBLIC_KEYS` 与 `PageContentController` 白名单；任何一侧缺失都会导致“后台改了前台不变”。

### 3.13 首页三图区（Featured）

**成果样本**：竞品首页 Industry Applications 上方三张横幅（1920 下满宽，约 626×501/卡）。

- 区块：**满宽 100%**，不套 1464 容器；3 列，gap 20；1920 下单卡约 626px。
- 卡片：`aspect-ratio:5/4`，圆角 0，图片 `object-fit:cover`；文案右对齐叠在图上。
- 移动端 ≤768：保留 16px 左右内边距，单列，比例改 `4/5`。

### 3.14 产品模块水印「左上角」

- 水印排列模式新增 `top-left`（后台显示「左上角（品牌标识）」）。
- 位置：贴图片左上，左边距/上边距均约图片宽度的 4%；**固定水平、不旋转**。
- 推荐产品模块参数：文字 `YQ Wire Mesh`、颜色 `#00A2E9`、透明度 100%、字号 5%、左上角。首次开启产品水印即按这组参数生成模块配置，无需手动改；其他模块仍继承全局模板。
- 开关在「后台 → 水印设置 → 产品」；开启后产品列表/详情图统一生效，关闭恢复原图。

### 3.15 首页四大满宽模块（2026-12-24）

首页 **三图区、行业应用、展会区、工厂展示区** 四个展示模块统一满宽 100%，不套 `--yq-container`；仅这些模块例外，header/产品页主区/about/footer/News & Insights 等仍走 1464 容器。

- 三图区：3 列 gap 20，`aspect-ratio:5/4`；1920 单卡 627×501。
- 行业应用：5 列 gap 30，`aspect-ratio:268/381`；1920 单卡 360×512。
- 展会区（Exhibitions tabs）：3 图并排 gap 20，`aspect-ratio:587/580`；1920 单图 627×619。
- 工厂展示：4 列 gap 20，`aspect-ratio:4/3`；1920 单卡 465×349，标题/按钮居中。
- ≤768：三图区、展会区、工厂展示区保留 16px 左右内边距；行业应用保持全宽横滑。
- 首页后半段顺序固定为：展会区 → 工厂展示 → News & Insights → Our Partners → 页脚（2026-12-24 调整）。

---

## 4. 后台（Admin）

> 后台交互、视觉、组件与验收已独立为 `ADMIN-DESIGN-SPEC.md`（2026-12-23）。本节原有 A-PAGE / A-LIST / A-FORM / A-IMG / A-SLOT / A-DANGER / A-SORT 条目已原编号迁入该文件第 12 节，本文件不再维护。

---

## 5. 交互细节速查（实现时逐项核对）

| 元素 | 默认 | hover | active/focus | disabled | 时长 |
|---|---|---|---|---|---|
| 主按钮 | 主色底白字 | 深一档主色 | 可见 focus 环 | `opacity .6` + 禁用光标 | .15s |
| 文字链接 | 主色 | 主色 + 下划线 | focus 环 | 灰 | .15s |
| 导航项 | 深字 | 主色字 | accent 高亮 | — | .15s |
| 导航箭头 | 0° | 180° | — | — | .3s |
| 卡片图 | 1.0 | 1.02–1.05 | — | — | .45s |
| 抽屉 | -100% | — | 0 | — | .25s |
| 浮层询单 | 360×54 蓝色标签＋上箭头 | hover `#0077B3` | 点击向上展开 360px 面板 | — | .3s |
| 表格行 | 白 | `#F6F6F6` | — | — | .15s |

其他硬性要求：可点元素 `cursor: pointer`；禁用态同时加 `disabled` 属性；所有图标按钮带 `aria-label`；数字/单位用同一字体（避免 50GW 被按钮压字，见 `§9`）。

---

## 6. 验收断言清单（可直接落脚本）

**前台（1440 + 390 双视口，逐页）**
1. `h1` 数量 = 1；`scrollWidth - innerWidth ≤ 1`。
2. 区块数量断言：Hero 有背景图、Stats 4、Featured 3、Applications 5、Subscribe 1、Footer 栏 4。
3. 数据区有内容时：News 标签 3–4 个且可切换；图片未配置时出现占位卡而非空白。
4. 表单：5 字段（Name*/Email*/Phone-WhatsApp-WeChat/Country 选填/Company）+ 留言框，必填框聚焦未填描红；提交成功出成功文案、失败保留输入。
5. `/contact-us` 返回 301 → `/contact`；`canonical` 正确；JSON-LD 含 `ContactPage` / `LocalBusiness`；`sitemap.xml` 含新路由。
6. `console` 无 error、无 4xx 请求。
7. 移动端：无横向滚动、抽屉可开可关、浮层不压手势条。

**后台**：验收清单见 `ADMIN-DESIGN-SPEC.md`（不再在本文件维护）。

## 7. 变更与积累机制

1. 新需求方案里必须有一节「交互规范引用」，列出涉及的前台规则编号；后台规则引用 `ADMIN-DESIGN-SPEC.md` 的编号。
2. 上线后线上验收发现的偏差，写进 `§9 已知偏差`，注明「是否已修 / 计划需求」。
3. 每次需求闭环后追加一行到下表，不删除历史。

### 变更记录

| 日期 | 需求 | 新增/修订条目 |
|---|---|---|
| 2026-12-21 | REQ-31 首页细节 + Contact 页 | 初版整理：G-01~G-10、P-*、A-*、§6 断言清单 |
| 2026-12-21 | REQ-32 后台首页新闻槽位 | A-PAGE-01~04（有界滚动骨架）、A-SLOT-01~06（折叠摘要）、A-DANGER-01（禁用 `window.confirm`） |
| 2026-12-21 | REQ-31 竞品对齐返工 | 新增 P-PARITY-01~09：容器 1464/1300、标题 64px/#29364E+90×2 下划线、统计条竖线分隔且数字浅蓝 #36A9E1、卡片文字右上角右对齐、Learn More 蓝色按钮 150×37、图片 hover scale(1.1)/.35s、订阅区 5 图标+旋转 15°、询单浮层吸底全宽 |
| 2026-12-21 | REQ-33 首页新闻区拆分 | ① 新增 §3.10 竞品实测交互（I-xx）13 条 + AGENTS 第五节「交互必须实测」；② 标题下划线统一由 `.section-heading` 提供；③ 原「News & Insights」4 标签区更名 **Exhibitions**（后台「首页新闻展示」→「展会管理」），保留 4 槽位 × 3–4 图模型；④ 首页新增 News & Insights 网格区，照竞品 `.news_slide` 实测：3 列 2 行、卡片 `border 1px #c7c7c7` + `box-shadow 0 11px 13px rgba(0,0,0,.08)`、内边距 `25px 6% 55px`、标题 24px/#000 两行截断、日期 18px/#b4b4b4（YY-MM-DD）、Learn More 21px/#36A9E1、图 hover `scale(1.1)/.35s`；数据取已发布新闻按 `publishDate` 倒序前 6 条，无需后台单独配置 |
| 2026-12-22 | REQ-34b 询单面板二次对齐竞品 | ① 修复展开时页面横移：去掉 `overflow:hidden` 锁屏（竞品不锁，改用面板自身滚动）；② 入口按钮即面板标题栏——点开后原地升到面板顶部，箭头 180° 翻转，面板自下向上以 `max-height .32s` 展开；③ 去掉输入框/下拉框左侧蓝色竖条，改为 1px `#E5E5E5` + `border-radius:25px` 胶囊；④ Send 填充改竞品绿 `#86C953`（hover `#74B545`），高 34px 胶囊；⑤ 面板宽 340、标题栏高 46、正文字号 12/13（竞品实测）；⑥ 面板展开时右侧社交/回顶竖排按钮淡出避免遮挡；⑦ 后台「页面内容管理」隐藏 22 个前台未引用的文案键，卡片自动收起；⑧ 更新失败状态超过 24h 显示为琥珀色「历史记录」，仍可重试 |
| 2026-12-22 | REQ-34 首页细节 + 询单面板 | ① Logo 文字改主色 `#00A2E9`；② About 图区 `min-height:980px`（竞品实测 980，≤1200 视口 760）；③ Factory 标题→图片间距 100px（竞品实测）；④ 询单入口改为竞品式右下角 360×54 蓝色标签（上箭头，hover `#0077B3`），点击向上展开 360px 面板：55px 蓝底标题栏+×、字段高 39px/13px、左侧 3px 主色竖条；⑤ 三个电话字段合并为 `Phone / WhatsApp / WeChat`，新增 Country 下拉（选填）；⑥ 必填框（Name/Email/Message）在表单聚焦且为空时描红 `#E60012`；⑦ Send 按钮带右箭头（hover 右移 4px）；⑧ 面板上滑 24px + 淡入 `.3s cubic-bezier(.22,.61,.36,1)`；⑨ 后台询单表格 `table-layout:fixed`，固定列宽 96/150/96 与 sticky right 偏移对齐 |
| 2026-12-23 | REQ-45 后台规范分离 | 后台 A-* 条目迁入 `ADMIN-DESIGN-SPEC.md`；本文件收敛为前台专用 |
| 2026-12-23 | REQ-44 行业应用底部渐变 | 新增 `.application-card::after` 底部渐变层：高 38%（381→145px），终点 `#C0C0C0`，按竞品烘焙渐变实测曲线设 6 个色标（0% 100%、13% 89%、26% 70%、53% 27%、79% 3%、100% 0 的 `rgba(192,192,192)`）；标题加 `z-index:2`。与竞品实测像素最大差值 2/255，见 `docs/ours-ref/req44-*` |
| 2026-12-31 | REQ-52 Company Environment 页 | `/factory` 重写：全宽首图（clamp 240–400 cover、无叠字）→ 灰底面包屑（18/38、≤1280 16px、#efefef/#202020/#ff9055、容器左对齐）→ 居中 H1 32/700/48 #212121 margin30 → 工厂页类目分组（标题 h2 20/700/30 #666）→ PC≥641 双列 gap20（奇数最后半宽左对齐）/≤640 单列 gap20、原比例不裁切、caption 仅 alt、点击灯箱（Esc/前后/遮罩）→ 页脚；无询盘区、空状态、草稿/无图类目隐藏、onMounted 实时刷新。后台：「Company页配置」（菜单19项，19th）管理首图/文案SEO/按类目分组页面图；类目管理 4 页签（产品/新闻/工厂页/FAQ 类目，FAQ 类别只迁 UI 不迁表，仅 faq.view 可进仅见 FAQ）；FAQ页配置 2 页签；其他页面文案 3 页签；图片管理 3 页签（工厂图片 tab 移入首页配置→工厂展示页签内嵌 CRUD + 首页展示≤4合并，移除 showOnFactory）；迁移 038 默认类目+复制5旧图；页面单图增 Factory 与首图共用。线上自动重建窗口偶发 521，回归停稳后重跑。验收：本地 admin-company 71/71、layout 78/78 + 回归全过；线上 company 49/49、news 115/115、header-faq-contact 34/34、route 72/72、e2e 24/24、seo 10/10 |
| 2026-12-31 | REQ-51 后台配置整合 | ① News 6 板块开关（头部/筛选/Recent/Popular 列表与详情，默认开；off 时 sr-only H1/单栏铺满）；② 首页配置第 1 区块 Header 与询单占位：品牌文字/按钮文案/链接/询单占位 + 字号/颜色/粗细/斜体（全站 `.brand-text/.logo-mark` CSS 变量）；③ 统一颜色控件 `AdminColorField`（Element Plus 色块弹窗内可输色号并确定 + 外层可编辑 hex 输入，`#fff` 规范化 `#FFFFFF`、非法拦截、恢复默认；覆盖 HomeContent/RTE/ImageManager/Header）；④ Contact 页配置「询单表单：国家/地区」：占位 + 标签式一行一项列表（× 移除、拖动排序、内联改名、新增、限高滚动，最多 200 项/60 字，留空回退 43 项；Contact 与悬浮询单下拉共用）；⑤ FAQ 页配置第 3 页签「页面文案」6 字段 + 独立权限 `faq.page.edit`（仅 faq.view 只读）；其他页面文案 4 页签。线上前台数据经 onMounted/公开接口实时刷新（测试需等待 marker 出现而非固定 900ms）；自动重建期间容器滚动更新会有短暂 521，待稳定后回归通过。验收：本地新增/扩展脚本 + 回归全过；线上 34/34、115/115、72/72、24/24、10/10 |
| 2026-12-30 | REQ-50 News 页改版 | ① `/news` 重写：头图区（背景图+overlay+H1/描述+搜索输入/按钮）→ 筛选行（左下拉 News+全部类目，右 Submit，点击才应用并重置第 1 页，与关键词组合，URL 同步 category/q/page）→ 两栏（左 Recent Posts 58% 每页 12 条 publishDate 倒序 + 分页；右 Popular Posts 37% 灰底 #f1f1f1 padding 20/10、蓝条类目 18px #0198eb、overlay rgba(0,17,37,.67) 标题 #ff9055、取 isHot 按 hotSort 升序同值 publishDate 倒序最多 3 条、空提示 No posts yet.）；卡片 border 2px #e6e6e6、图文 58%/42%、时间 17px #898989（390 14px）、h2 21px #000 lh1.4（390 18px）、摘要 17px #898989、Learn more 17px #ff9055 右下、图 hover scale(1.1) .35s；栏目标题 37px lh55.5 600 #202020（390 28px）；分页 33×33 当前页 #ff9055 白字含 Page x/y；删除旧类目页签与旧右侧 Search 卡、无表单；390 卡片上下堆叠。② `/news/:slug` 重写：顶部仅头图（高 300/390 240，`news.page.detail.image` 缺省回退列表头图）、灰底 #efefef 面包屑（padding 11px 0、18px/38px、#ff9055 链、首项 #202020、`>` 分隔、390 12px 换行，Home > News > 类目 > 标题）、H1 + 居中 meta（类目/日期/来源/作者）、`.entry` 正文 16px/1.8 #666、a #0030FF、table th #eee/td 边框 #ccc、右 Popular Posts；无表单/无 Search 卡/无 Related News。③ 头图/搜索/栏目/空状态/SEO 文案来自 `news.page.*`（onMounted 实时重拉），热点/列表变更依赖自动重建更新预渲染 HTML。验收：本地 layout 117/117、admin 73/73；线上 114/114 |

---

## 8. 术语与组件对照

| 规范用词 | 实现 |
|---|---|
| 区块标题 | `SubHead.vue` / `.section-heading` |
| 顶栏 / 抽屉 | `PublicHeader.vue`（`.yq-header` / `.drawer`） |
| 浮层询单 / 浮动轨道 | `PublicFloating.vue`（`.inq-mask` / `.float-rail`） |
| 订阅区 | `PublicSubscribe.vue` |
| 页脚 | `PublicFooter.vue` |
| 底部分页 | `PublicPagination.vue` / `PaginationBar.vue` |
| 二次确认 | `ConfirmDialog.vue` |
| 图片选择 | `ImagePicker.vue` / `ImageUrlInput.vue` |
| 首页 News 标签 | `HomeNewsTabs.vue` |

---

## 9. 已知偏差（待清理）

| 编号 | 偏差 | 位置 | 处理 |
|---|---|---|---|
| D-01 | 仍用 `window.confirm` / `window.alert` | `views/Admin/Navigation.vue:227,228,254,255` | 改 `ConfirmDialog` + 行内错误条，随下一次导航相关需求修 |
| D-02 | 固定 CTA 与右下内容重叠（竞品同样固定悬浮，属预期） | `PublicFloating.vue` | 已改吸底全宽条，重叠范围与竞品一致 |
| D-03 | 后台缺少稳定 `data-locator` 令牌，UI 自动化只能靠 CSS 类名 | 全后台 | 后续需求统一引入 `data-locator` |
| D-04 | 应用卡底部灰色渐变：竞品烘焙在图片内（图片自带 `#C0C0C0` 渐隐），我方用 CSS `::after` 图层实现（有意偏离，用户 2026-12-23 明确要求） | `views/Public/Home.vue` `.application-card::after` | 已按竞品实测曲线实现，像素最大差值 2/255，保留 |




### 3.11.2 产品详情首屏改版（2026-12-26，覆盖 §3.11 中详情首屏数值）

- 顶部大图：图片管理 › 页面单图新增 products；全宽 100%（与首页轮播同宽），高度 360（≤1024 320、≤768 260），object-fit:cover。
- 首屏：42% / 50%、gap 40；图库 1px #D0D0D0 外框；主图 1:1；缩略图 4 张、85×85/外层 87、间距 12、当前 1px #00A2E9。
- 放大：≥1200 hover 出 lens（主图 40%）+ 右侧 420×420 放大窗；≤1199 不显示。
- 右侧：H1 45/600/#505050 → 参数（8px 黑点、18px）→ 卖点（单列黑点、无橙框）→ 描述（16px、上边框 1px #CCC）→ Contact（通栏 = 描述列宽、44px、#FF9055、hover #000）。
- 短描述分段（2026-12-27）：按 Enter 分段，每段独立成行；空行保留为 12px 段间距，连续空行只留一次，首尾空行忽略；不设硬上限（后台仅对 >3 段提示建议）；meta/JSON-LD 描述压平为单行。
- 移动端 ≤900 单列；Contact 通栏。

### 3.11.3 产品详情分类模块（2026-12-27）

- 数据归属：工艺流程 / 包装运输 / 安装问答均按**产品分类**配置，同分类产品共享；不同分类互不影响；模块为空时前台整段隐藏。
- 后台入口：产品管理行「详情配置」或产品编辑页「详情配置」→ `/admin/categories/:id/detail-config`；产品未设分类时列表行提示先设分类。
- 数量：工艺 ≤6、包装 ≤6、安装问答 ≤10；达到上限后添加按钮禁用；接口同步返回 400。
- 图片：工艺 6:5（建议 900×750），包装 3:2（建议 900×600）；必填，圆角 8，object-fit:cover；说明可选，前台可见，参与 SEO/GEO 文字覆盖，不写入 meta/JSON-LD。
- 前台顺序：正文/GEO 之后依次 Technological Process（3 列×2 行）、Packing Transportation（2 列×3 行）、Installation Keynotes（静态 Q/A，不折叠）→ Related Products → Related News；1920/1440 保持 3/2 列，≤1024 工艺 2 列，≤700 全部单列；390 无横滚。
- Related Products：排除当前产品；同类目按 sort 优先，不足 4 个用其它类目补足；SSR 固定顺序，挂载后用种子随机打乱补位项，sessionStorage 避免连续两次完全一致；总数不足按实际显示。
- Related News：接口 `GET /api/products/{slug}/related-news` 返回最多 2 条；四层：类目英文全名/slug 短语 → 本类目产品完整名称 → 今年任一产品名称 → 最新已发布；关键词大小写/单复数/连字符/词序不敏感，不做拼写容错；前台为横向卡片（缩略图 160×100 + 标题 + 日期），≤700 单列。
- 权限：配置页与接口统一使用 `product.edit`（角色权限管理「产品管理 › 编辑产品」）；无新增权限点；SALES 无入口、直接访问被重定向、接口 403/401。

### 3.12 后台系统设置与类目弹窗统一（2027-01-01，REQ-53）

- **系统设置页**：5 页签（Logo配置/菜单配置/公司信息/全局文案/系统维护）按权限显隐；Logo/菜单页签保存按钮为页面级右下吸底操作条（未修改/只读禁用），公司信息/全局文案复用 PageCopyPanel 吸底保存与未保存离开确认；菜单配置提供新增分组/恢复默认/分组与菜单项下上移、删除空分组（系统组与系统维护禁用）；无危险清库/恢复入口。
- **类目统一弹窗**：4 类目页签新增/编辑共用同一弹窗骨架；新建可选类型四选（产品/新闻/工厂页/FAQ），编辑态类型只读；底部固定「取消/保存」；状态下拉改草稿/下线时弹「下线确认」二次确认，取消后保持弹窗与已改选项但不落库；工厂页/FAQ 类型仅显示说明块；错误信息在弹窗内提示，保存成功关闭弹窗并刷新列表。
- **列表页文案页签**：产品管理顶部二级页签切换「产品列表 / 列表页文案」，保存走吸底「保存列表页文案」；`?tab=copy` 可刷新保持；无 `settings.view` 隐藏页签且直接访问回退产品列表；面包屑追加「列表页文案」。
- **产品列表侧栏**：组标题→一级分类→二级子类三级缩进递增（1440/390 文字 x 递增 ≥15px），子列表左侧 1px 引导线，无横向溢出。
- **系统品牌**：登录页与后台共用品牌配置；登录图标留空复用后台左上角图标；Logo 上传/图片库/恢复默认即时预览，保存后侧栏与登录页即时生效。

