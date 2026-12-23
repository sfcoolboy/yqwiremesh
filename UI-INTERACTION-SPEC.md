# 交互规范（前台 Public + 后台 Admin）

> 用途：本项目的**交互唯一依据**。写需求方案时对照引用编号（如 `P-NAV-03`），验收时逐条断言，复盘时只追加、不回改历史结论。
> 来源：从 REQ-13（后台有界滚动）、REQ-22（导航单箭头）、REQ-25~30（前台重构令牌/下拉/表单）、REQ-31（首页区块/News 标签/Contact）、REQ-32（后台首页新闻槽位可滚动/折叠）等已落地实现中反推，全部有代码或已验收结论支撑。
> 维护：每条规则必须能指向「代码位置或验收脚本」。新增需求若引入新交互，先在本文件追加条目，再落代码。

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
| G-05 | **可逆优先**：删除类操作先确认；不可恢复的删除必须直说「不可恢复」。 | `A-DANGER-01` |
| G-06 | **文案说人话**：面向客户用英文完整句；后台内部用中文，且空态/失败态必须写「下一步怎么做」。 | `A-EMPTY-01` |
| G-07 | **键盘可达**：可点击元素必须是 `button` / `a` / `label`，禁止 `div @click`；图标按钮必须有 `aria-label`。 | `PublicPagination`、`PublicFooter` |
| G-08 | **不阻塞**：耗时操作不得锁死整个页面（用局部 loading），不得使用同步 `alert` 作为主反馈。 | 见 `§9 已知偏差` |
| G-09 | **动效克制**：状态反馈 0.15–0.3s；超 0.4s 的动效只允许出现在图片 hover 这类装饰性场景；`prefers-reduced-motion: reduce` 时必须关闭位移动效。 | `style.css`、`Home.vue` `.factory-card img` 0.45s |
| G-10 | **中英不混排**：前台全英文（含 aria/alt/占位符），后台全中文。 | 全站现状 |

---

## 2. 全局令牌（Design Tokens）

| 类别 | 值 | 用途 |
|---|---|---|
| 主色 | `--color-primary: #00A2E9` | 主按钮、链接、激活下划线 |
| 深主色 | `--color-primary-deep: #002856` | Hero 遮罩、占位卡底、后台侧栏 |
| 强调橙 | `--color-accent: #FF9055` | **仅**「当前位置 / 激活态」 |
| 正文/标题 | `#212121` / `#111111` | 正文 18px、标题分级 |
| 弱化文字 | `#797979` | 说明、meta |
| 边框/浅底 | `#CCCCCC` / `#EFEFEF` / `#F6F6F6` | 卡片、分区 |
| 圆角 | `--radius: 0` | 前台与后台统一直角（圆形头像除外） |
| 字体 | `Montserrat → Inter → system-ui` | `body` 18px（前台） |
| 容器 | `--yq-container: 1440px` | 1440 视口下容器 = 1440（全宽） |
| 阴影 | `--shadow-soft: 0 8px 20px rgba(0,0,0,.12)` | 浮层、下拉面板 |
| 层级 | header 100 / mega 120 / float 900 / inq-mask 1000 / drawer-mask 1090 / drawer 1100 / confirm 200(局部) | 新增浮层必须落在这套阶梯内 |
| 图片上限 | 3MB，提示「图片太大，请控制在3MB以内上传」 | `api/index.ts:8` |

**断点**（只允许使用这几个值，禁止临时新增）：`1200 / 1100 / 992 / 900 / 768 / 767 / 700 / 560`。
- 前台栅格：4 列 → ≤900 变 2 列 → ≤560 变 1 列；3 列 → ≤992 变 2 列 → ≤768 变 1 列。
- 后台：≤768 隐藏侧栏，`main-content` 改为普通文档流。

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
| P-CARD-04 | 一行卡片数：Featured 固定 3 列，Applications 固定 5 列（≤1200 变 3 列，≤900 变 2 列），响应式下**不得出现半个卡片**。 |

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

## 4. 后台（Admin）交互规范



### 4.1 页面骨架（强制）

后台内容区是**有界滚动**：`AdminLayout` 的 `.main-content` 为 `height: 100vh; overflow: hidden`（REQ-13）。因此每个后台页面必须自带滚动容器，否则内容被裁掉且**页面没有滚动条**（REQ-32 的 bug 就是漏了这段）。

```css
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; } /* 编辑页底部 40px */
```

| 编号 | 规则 |
|---|---|
| A-PAGE-01 | 每个后台页面必须使用上面的 `.page` + `.page-body` 骨架；`.page-header` 固定（不随内容滚动）。 |
| A-PAGE-02 | 新建后台页面前先复制同类页面的骨架，禁止自写 `min-height:100%` 之类。 |
| A-PAGE-03 | 页面主操作（保存/新增）固定在 `.page-header` 右侧，长页面滚动时仍可见。 |
| A-PAGE-04 | 保存反馈就地显示在内容区底部（`.save-success` / `.save-error`），文案写清「是否生效、何时生效」。 |

### 4.2 列表与表格

| 编号 | 规则 |
|---|---|
| A-LIST-01 | 表格行 hover 有底色变化；行操作按钮右对齐，危险操作用 `.danger` 红色描边。 |
| A-LIST-02 | 分页统一 `PaginationBar`（上一页 / 第 x / y 页 · 共 n 条 / 下一页），禁用态 `opacity .45`。 |
| A-LIST-03 | 列表空态文案必须说明下一步：例「还没有数据，点右上角『新增』开始」。 |
| A-LIST-04 | 权限区分两种表达：**无查看权限** → 菜单不出现；**无编辑权限** → 按钮隐藏（`v-if="canEdit"`），不得显示为可点后报 403。 |
| A-LIST-05 | 状态列用文字或开关表达，不用颜色单独表达（色盲可用）。 |

### 4.3 表单

| 编号 | 规则 |
|---|---|
| A-FORM-01 | 字段按业务分组，每组一个小标题；标签在左/上方保持一致，同一页不得混用。 |
| A-FORM-02 | 必填校验在提交时统一触发，错误文案指明「哪个字段、为什么」；一次只报第一条错误（与现有 `validate()` 一致）。 |
| A-FORM-03 | 保存中按钮禁用并改文案（`保存中...`），防止重复提交。 |
| A-FORM-04 | 有未保存修改时离开页面需二次确认（后续需求实现时按此条验收）。 |
| A-FORM-05 | 多语言/富文本字段必须标明语言与用途，富文本输出前统一走 `sanitize`。 |

### 4.4 图片上传与图片库

| 编号 | 规则 |
|---|---|
| A-IMG-01 | 上传限制 3MB，超限提示固定文案；不支持的类型直接不给选（`accept`）。 |
| A-IMG-02 | 上传入口三件套：上传本地 / 从图片库选择 / 删除；已有图可排序（←/→）且顺序即前台顺序。 |
| A-IMG-03 | 每张图提供 `alt` 输入框（可留空但要有入口），alt 用于前台 SEO。 |
| A-IMG-04 | 上传后立刻显示缩略图与「n/max」计数，满额时禁止继续添加并给出原因。 |
| A-IMG-05 | 图片类型与用途必须在界面上写明尺寸/比例建议（如 Hero 1920×640、新闻竖图 900×1200、地图 1200×900）。 |

### 4.5 多槽位编辑器（4 个 News 标签这类）

| 编号 | 规则 |
|---|---|
| A-SLOT-01 | 槽位数量固定且少（≤4）时，**默认只展开 1 个**，其余折叠为一行摘要（状态 + 张数 + 上移/下移/清空），避免 4 份大表单堆叠导致下方槽位不可达（REQ-32）。 |
| A-SLOT-02 | 点击槽位标题可展开/收起，同一时刻最多展开一个。 |
| A-SLOT-03 | 折叠状态下摘要必须能看出「是否已配置、配了几张图」，不允许只显示「标签 2」。 |
| A-SLOT-04 | 排序（上移/下移）作用于槽位本身，首尾槽位对应按钮禁用。 |
| A-SLOT-05 | 「清空」属于破坏性操作，需二次确认或可撤销；清空后不得残留图片引用。 |
| A-SLOT-06 | 右侧预览区 `position: sticky`，随编辑区滚动保持可见；预览必须真实反映 3 张/4 张两种前台布局。 |

### 4.6 危险操作与确认

| 编号 | 规则 |
|---|---|
| A-DANGER-01 | 删除/清空/停用必须二次确认；确认组件统一 `ConfirmDialog`（可控 loading、按钮文案可定制），**新代码禁止 `window.confirm` / `window.alert`**。 |
| A-DANGER-02 | 确认文案必须带对象名（「确定删除导航『Products』吗？」），删除类默认文案含「不可恢复」字样。 |
| A-DANGER-03 | 删除接口失败用页面内错误条（`.save-error` 形态）反馈，不用弹窗。 |

### 4.7 排序与启停

| 编号 | 规则 |
|---|---|
| A-SORT-01 | 可排序列表必须提供上移/下移或拖拽（二选一，同页不混用），并即时反映为 `sort` 值。 |
| A-SORT-02 | 启用/禁用用开关或明确按钮，切换后立即保存并给出行内反馈。 |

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

**后台（每个管理页）**
1. 页面可滚动到底：`document.querySelector('.page-body').scrollHeight > clientHeight` 时能滚到最后一个元素（REQ-32 回归点）。
2. 4 槽位编辑器：默认只展开 1 个；逐个展开可编辑；折叠摘要显示新闻名与张数。
3. 保存：保存中有禁用态；成功文案出现；刷新后数据回显一致。
4. 危险操作走 `ConfirmDialog`；取消不产生请求。
5. 权限：无编辑权限账号看不到编辑按钮；无查看权限账号看不到菜单项。
6. 空态/错误态文案存在且可指导下一步。

---

## 7. 变更与积累机制

1. 新需求方案里必须有一节「交互规范引用」，列出涉及的规则编号；若需要新交互，先在本文件追加条目（编号沿用 `P-*` / `A-*` / `G-*`）。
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
| 2026-12-23 | REQ-44 行业应用底部渐变 | 新增 `.application-card::after` 底部渐变层：高 38%（381→145px），终点 `#C0C0C0`，按竞品烘焙渐变实测曲线设 6 个色标（0% 100%、13% 89%、26% 70%、53% 27%、79% 3%、100% 0 的 `rgba(192,192,192)`）；标题加 `z-index:2`。与竞品实测像素最大差值 2/255，见 `docs/ours-ref/req44-*` |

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

