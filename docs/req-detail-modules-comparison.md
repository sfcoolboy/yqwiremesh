# 产品详情模块竞品截图对照（2026-12-28 有效基准版）

竞品基准：`https://www.slocable.com.cn/slocable-2000v-aluminum-pv-cable-4-240mm%C2%B2-tuv-certified-product/`

## 有效性声明

- **旧对照（2026-12-27）作废**：`docs/competitor-ref/slocable-2000v-*.png` 为无样式/裸链接截图（竞品 CSS 未加载），不得作为整改或验收基准；`docs/req-detail-modules-comparison.md` 旧版中“仅按结构对照”“沿用本站设计体系”的结论一并作废。
- **新基准可复现步骤**：Playwright 以完整 Chrome UA 打开竞品页；外部 CDN 不可达时注入竞品真实样式表 `docs/competitor-ref/req43-style02.css` + `docs/competitor-ref/req43-public.css`；注入后实测 computed style 与真实 CSS 一致，方可截图：
  - FAQ：`.item_title` 26px / `rgb(1,152,235)`；Q 徽标 68×68 / 35px；`.item_desc` 18px / `rgb(51,51,51)` / `padding:15px 7% 15px 25px` / `background:#fff`。
  - Related News：`.prod_blog_slide` 588px（容器 1200，占 49%）；`.prod_blog_slide h3` 26px / 居中 / `rgb(51,51,51)` / padding `20px 5%`。
  - 截图时隐藏竞品固定悬浮栏；新闻图以竞品真实图片 URL 内嵌加载，避免 mixed-content 破图。
- **文案归一化**：FAQ 单条对照图将竞品 DOM 文案替换为与我方相同的问答文本，仅用于消除文案长度差异；样式仍是竞品真实 CSS/DOM，截图存 `competitor-faq-item1-normalized-1440.png`。

## 有效基准截图

| 模块 | 竞品（有效基准） | 我方（真实配置） |
|---|---|---|
| 工艺 | 2000V 详情页无对应工艺模块（页面仅有 FAQ / Related News / 参数表） | `docs/ours-ref/req-detail-modules-fix-process-{1920,1440,390}.png` |
| 包装 | 2000V 详情页无对应包装模块 | `docs/ours-ref/req-detail-modules-fix-packing-{1920,1440,390}.png` |
| 安装问答 | `docs/competitor-ref/valid/competitor-faqs-1440.png`、`competitor-faqs-main-1440.png`、`competitor-faq-item1-normalized-1152.png` | `docs/ours-ref/req-detail-modules-fix-installation-{1920,1440,390}.png`、`req-detail-modules-fix-faq-item1-1440.png` |
| Related News | `docs/competitor-ref/valid/competitor-related-news-1440.png`、`competitor-related-news-grid-1152.png` | `docs/ours-ref/req-detail-modules-fix-related-news-{1920,1440,390}.png`、`req-detail-modules-fix-related-news-grid-1440.png` |

## 对照结果（实测值 + compare_images）

| 项 | 竞品实测 | 我方实测 | 结论 |
|---|---|---|---|
| 工艺/包装标题 | 2000V 页无此模块 | 蓝色渐变斜切横幅：高 68px，标题 34px/700/白字；390 高 48px/22px；无 `.yq-section-head` | 按已确认方案实现；无竞品同页基准 |
| 工艺/包装图片 | 竞品工艺为整图信息图（旧方案已确认不做 3×3） | 5 张真实图均 `complete && naturalWidth>0`；显示比例与原图误差 0.000027（≤1%）；`object-fit: fill`（非 cover）；770/490/857 方图未裁剪，左上角水印完整；包装 2 图保留 | PASS，水印可完整看见 |
| FAQ 标题/问题/徽标 | 标题 48px 居中下边距 50；Q 68×68/35px/右距 30；问题 26px `#0198eb`；答案 18px/1.667 白底 padding `15px 7% 15px 25px`；间距 35 | 标题 48px 居中/50px；Q 68×68/35px/右距 30；问题 26px `#00A2E9`；答案 18px/1.6667 白底 padding `15px 7% 15px 25px`；间距 35；390：24/40/18/14 | 样式一致；品牌蓝 `#00A2E9` 为本站令牌（区别于竞品 `#0198eb`） |
| FAQ compare_images | — | 单条归一化对照：high/medium=0，low 1（A: 与首行基线略低，字体族差异） | 通过（low 已说明） |
| Related News 结构 | 两列各 49%（588/1200）、图片通栏在上、标题居中 26px `#333` padding `20px 5%`、无日期 | 两列 48.8%、上图下文、标题 26px/500 居中单行省略、无日期无 `News ›`；390 单列；桌面 padding `20px 5%` | 结构与尺寸一致；单行省略对齐竞品 |
| Related News compare_images | — | 卡片区同宽 1152 对照：issues=[]（high/medium=0）；整模块标题字体衬线/无衬线差异属本站字体令牌，low/medium 已书面说明 | 通过（字体令牌低差异） |

## 差异说明

- 保留差异：本站品牌蓝 `#00A2E9`（竞品 FAQ 用 `#0198eb`）、本站全局无衬线字体（竞品使用 Montserrat/衬线回退）、工艺/包装为可配置卡片而非竞品整图信息图（旧方案已确认）。
- 竞品 2000V 产品页没有“工艺/包装”同名模块，标题横幅按已确认的蓝底白字左竖条右斜切方案验收，不虚构竞品截图。
- 工具误判记录：FAQ 整模块不同文案/不同宽度截图对照曾报“间距过大/徽标偏高”，为内容行数与宽度比例导致的启发式误判；同宽归一化单条对照仅剩 1 条 low；Related News 整模块曾误报“左图右文”，同宽卡片区对照 `issues=[]`。

## 线上验收记录（2026-12-28）

- 部署提交：`c08c04b`（首次 `03df396` 含主体修复，`c08c04b` 微调标题单行省略与模块上间距）；`deploy-state/deployed_sha=c08c04bf41e314ce60cec9fec7394e79e2587fee`。
- 线上冒烟：详情页 200；管理接口未登录 401。
- 线上脚本 `scripts/online-test/category-detail-modules-online-test.mjs`：**31/31 PASS**；含保存后刷新即时显示新配置、合成配置样式、恢复后真实 3/2/2 配置视觉复核、390 无横滚、权限与清理；A 分类配置恢复 7/7、临时 SALES/上传清理无残留。
- 本地脚本 `scripts/local-test/category-detail-modules-ui-test.mjs`：**41/41 PASS**；全站路由回归 `req41-route-sweep.mjs` **81/81 PASS**；`vue-tsc --noEmit` + `vite build` 通过。

## 第二轮整改验收记录（2026-12-28 标题背景条/分割线/Related Products 标题/全页字体）

- 用户确认项：① 移除 Related Products 的 `Products ›`；② 字体范围覆盖详情页内容+Header/Footer+浮动询盘抽屉；③ Related Products 卡片标题同步竞品 21px/移动 18px Medium；④ 标题背景条 `100% 100%` 铺满且保留白色标题与左侧白竖条。
- 素材：根目录 `标题背景条.png`（805×113, 88241B）复制为 `frontend/public/images/title-bar-bg.png`，`.module-banner` 改 `url('/images/title-bar-bg.png') center / 100% 100% no-repeat`，删除旧渐变与 `::after` 斜切伪元素；桌面 68px/390 48px，白字 34/22px。
- 分割线：`.related` 改 `margin-top:64px; padding-top:0; border-top:none`；线上实测 FAQ 底到 Related 顶间距 64px，`borderTopStyle=none/width=0px`。
- Related Products 标题：改用 `.module-title`，移除 `Products ›`，与 Installation Keynotes 同 computed：1440 48px/600/center/margin-bottom 50px；1366 40px；1280 32px；390 24px；线上真实配置复核通过。
- 字体统一：`style.css` 新增 `MontserratDetail` 400/500/600/700 @font-face（`montserrat-{regular,medium,semibold,bold}.woff2`），`.product-detail-page` 作用域变量覆盖（含 Header/Footer），`body:has(.product-detail-page) .yq-float, ... *` 覆盖浮动询盘，`button,input,select,textarea { font-family: inherit }` 消除控件 UA Arial；`ProductDetail.vue` 字重映射：key-features/spec/overview 标题 600、规格表 th 400、prose 标题 600、Related 卡片标题 21px/500/#333（≤700 18px），保留 FAQ 问题 700/答案 400/News 卡片 500；全量可见 leaf 文本审计 `badFontCount=0`，`document.fonts.check` 4 字重 true，抽屉 `.float-cta span` 为 MontserratDetail。
- 部署：提交 `0dc3d82`；Actions run `52225807922` success；`deploy-state/deployed_sha=0dc3d8269de483d2142582ca2d0166bac0a9feda`；线上详情页 200，新增静态资源 200（背景 88241B/字体 37956B）。
- 线上测试：`category-detail-modules-online-test.mjs` **38/38 PASS**（新增背景/无分割线/Related 标题/链接移除/卡片 21px/字体审计/抽屉字体/真实配置恢复 7/7/清理）；本地 `category-detail-modules-ui-test.mjs` **49/49 PASS**；路由回归 **81/81 PASS**；`vue-tsc --noEmit` + `vite build` 通过。
- 视觉证据：`docs/ours-ref/req-detail-modules-fix-{process,packing,installation,related-news}-1440.png`、`req-detail-modules-fix2-related-1440.png`；实际截图确认标题背景条右侧斜切装饰块、白竖条+白字、Related Products 居中标题与无分割线、卡片标题 Medium 21px。

---

## 第三轮验收记录（2026-12-28：标题背景 60% / Packing 居中 / 隐藏规格表 / 正文去标题 / 首屏仅勾选 / Installation 通栏浅蓝 / 真实前台预览）

- 前台实现：ProductDetail.vue 以 showSpecSection=false 隐藏 .spec-section；product-content 保留 .yq-prose 富文本仅移除 \Product Overview\ 标题；heroSpecs 仅取 \eatured=true\（最多 5 条，无回退前 3）；\.module-banner\ 桌面 60%（实测 691.19/1152）、≤700 满宽（实测 334.19/334.19）；\.packing-card h3,p\ 全断点居中；Installation 通栏 100vw 背景 \#e9f1fd\、内层 \.installation-inner\ 对齐容器（left/width diff=0）、padding 56/32px、三视口无横滚。
- 预览实现：新增 \/product-preview\（\AdminProductPreview\，登录+product.view 守卫、noindex、robots Disallow、移除静态 canonical、不写访问埋点/不预渲染）；\ProductPreview.vue\ 读取 sessionStorage 草稿并渲染真实 \ProductDetail preview-mode\；\ProductEdit.vue\ 改为全屏覆盖层 + iframe，草稿覆盖名称/短描述/规格首屏勾选/正文 HTML/图库/卖点，未保存即时生效、关闭/卸载清理 token；删除旧自定义弹窗与纯文本 Description。
- 本地测试：\ue-tsc --noEmit\ + \ite build\ 通过；\category-detail-modules-ui-test.mjs\ **55/55**；\product-preview-parity-test.mjs\ **23/23**（富文本 strong/table/img、草稿不写库、1440/390 关键 computed 全一致、规格隐藏/正文无标题/无 Description、noindex 无 canonical/产品 schema、无效 token/未登录拦截、草稿清理）；\product-desc-multiline-test.mjs\ **22/22**；\eq47-batchC-test.mjs\ **34/34**；\eq41-route-sweep.mjs\ **81/81**；前端 Playwright e2e **14/14**。
- 部署：代码提交 \73e54c4\，测试修正提交 \99db842\；Actions run \52249704987\ success；\deploy-state/deployed_sha=99db842db552d3f787112e49f892ebc41163247d\；线上详情页与预览路由正常。
- 线上测试：\category-detail-modules-online-test.mjs\ **43/43 PASS**（真实配置复核横幅 60%、规格表 0、Overview 标题 0、Packing 居中、Installation rgb(233,241,253) 通栏 1440/390 对齐容器 padding 56/32、字体/卡片/新闻/权限与配置恢复均通过）；\product-preview-parity-online-test.mjs\ **18/18 PASS**（线上真实产品 Stainless Steel Bar Grating 未保存改标题/短描述/首屏勾选 → 全屏 iframe 草稿即时生效、预览与前台 1440/390 关键 computed 与容器宽一致、规格隐藏/正文无标题/无 Description、noindex 无 canonical/产品 schema、关闭清理、未写库、无效 token 与未登录拦截、无 JS 报错）。
- 视觉证据：\docs/ours-ref/req-detail-modules-fix4-parity-public-1440.png\、\eq-detail-modules-fix4-parity-public-content-1440.png\、\eq-detail-modules-fix4-preview-1440.png\、\eq-detail-modules-fix4-preview-390.png\、\eq-detail-modules-fix4-preview-content-1440.png\；线上 \eq-detail-modules-fix4-online-public-1440.png\、\eq-detail-modules-fix4-online-preview-1440.png\、\eq-detail-modules-fix4-online-preview-content-1440.png\、\eq-detail-modules-fix-{process,packing,installation,related-news}-1440.png\、\eq-detail-modules-online-{1920,1440,390}.png\。截图确认：背景条缩短 60%、Packing 标题居中、Installation 通栏浅蓝且内容对齐、预览与前台首屏到正文一致且草稿修改即时生效。
