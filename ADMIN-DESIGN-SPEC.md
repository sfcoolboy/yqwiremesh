# 管理后台设计规范（珍珠玻璃 · 浅色）

> 本文件是管理后台（`/admin/**`）的**唯一设计规范**，前台页面不适用。
> 设计来源：开源项目 `wbr664393425-lgtm/scaffold-master` 的 `DESIGN.md`「珍珠玻璃设计规范」（MIT，参考提交 `577079e`），按本站业务裁剪。
> 前台规范见 `UI-INTERACTION-SPEC.md` 与 `SLOCABLE-UI-DESIGN-SPEC.md`。两套规范不得混用。

## 1. 总则

1. 后台只提供**浅色模式**，固定标准表格密度；不做深色、跟随系统、密度切换、命令面板。
2. 所有后台样式必须限定在 `.admin-shell` 作用域内；后台令牌不得挂在 `:root`，不得影响前台。
3. 后台不再使用前台品牌变量 `--yq-*` / `#00A2E9`；主色为 `#236de9`，正常态青柠 `#58a021`，警示 `#e0443b`。
4. 页面结构固定：**页头（标题 + 主操作）→ 查询区 → 表格面板（工具栏 + 表格 + 分页）**；只补业务差异，不另写按钮、表格、弹窗、筛选布局。
5. 文案一律业务中文；区块标题只写中文，不加英文眉标与编号；位置信息由顶栏面包屑承担。
6. 不引入 GSAP、Canvas 图谱与第三方组件库；动效只做 CSS 过渡，`prefers-reduced-motion` 下关闭。

## 2. 令牌（浅色基线）

| 令牌 | 值 | 用途 |
| --- | --- | --- |
| `--ink` | `#101418` | 正文 / 标题 |
| `--ink-muted` | `#596368` | 次级正文 |
| `--ink-soft` | `#7e888c` | 标签 / 表头 |
| `--ink-faint` | `#99a2a5` | 元信息 |
| `--blue` | `#236de9` | 主操作 / 选中 |
| `--blue-soft` | `rgba(35,109,233,.1)` | 选中底 / 主色浅底 |
| `--leaf-text` | `#58a021` | 正常状态文字 |
| `--lime` / `--lime-soft` | `#82dd2d` / `rgba(130,221,45,.14)` | 状态点 / 正常底 |
| `--red` / `--red-text` / `--red-soft` | `#ff5a50` / `#e0443b` / `rgba(255,90,80,.11)` | 危险操作 / 警示 |
| `--r-xs…--r-xl` | 8 / 12 / 16 / 20 / 24 px | 控件到大容器圆角 |
| `--e1` / `--e2` / `--e3` | 接触 + 环境阴影 | 阅读面 / 高亮块 / 浮层 |
| `--rail-w` / `--topbar-h` | 232 / 64 px | 外壳尺寸 |
| `--control-h` / `-sm` | 36 / 30 px | 控件高度 |
| `--row-h` / `--cell-px` | 48 / 16 px | 表格行高与内距 |
| `--font-mono` | 系统等宽栈 | 数字、编码、时间 |

字族：`"SF Pro Display", "SF Pro Text", "PingFang SC", -apple-system, "Noto Sans SC", "Microsoft YaHei", sans-serif`；正文 13px / 1.5。

## 3. 材质

| 类 | 用途 | 规则 |
| --- | --- | --- |
| `a-rail` | 侧栏 | 近实色浅面 + 轻模糊，右侧 1px 细线 |
| `a-pill` | 选中导航、次级按钮 | 白边玻璃块 + 环境阴影 |
| `a-float` | 下拉、用户菜单、提示 | 高层级浮层 |
| `a-surface` | 表格、卡片、弹窗 | 近实色阅读面，优先保证可读性 |
| `a-groove` | 分段底座、导入槽 | 内凹槽，仅一道内高光 |

玻璃只做材质层级，不降低表格与正文可读性；状态必须同时有文字或图标，不能只靠颜色。

## 4. 外壳

- `.admin-shell`：左侧 232px 导航轨 + 右侧工作区；画布底色 `#f6f8f7`。
- 侧栏：品牌区（深色方块 + 青柠点 + 名称/版本）、按业务分组的一级导航、底部账号信息与退出。
- 顶栏 64px：左侧展开/收起（移动端抽屉）按钮与面包屑（分组 › 当前页），右侧用户胶囊（头像首字母、姓名、角色）。
- 内容区独立滚动，页面整体不横向溢出；顶栏在内容滚动后加一层浅底与分隔线。
- 移动端 ≤820px：侧栏改为 260px 抽屉 + 遮罩，选择菜单或点遮罩关闭；面包屑隐藏。
- 后台不套参考项目演示用的深色外框（10px 圆角框），直接铺满浏览器视口（有意裁剪）。

## 5. 页面结构

```
页头：标题（28px/740） + 说明（13px/--ink-muted） + 右侧主操作
查询区（可选）：字段 200px 一组，操作靠右
面板：标题（15px 带青柠点） + 条数 + 工具栏（刷新/导出/批量）
表格：表头 40px，行高 48px，操作列吸右
分页：面板底部，左「共 N 条」，右上一页/下一页
```

- 页头与面板间距 20px；区块之间 16px。
- 表格空状态居中，说明「暂无数据」，不显示空白表格体。
- 危险操作使用红色描边或红字，二次确认。
- 只读详情与编辑分离：详情只读，编辑按 `xxx.edit` 权限。

## 6. 组件

| 组件 | 规则 |
| --- | --- |
| 按钮 `a-btn` | 高 36px（小号 30），圆角 12；主操作为蓝底白字，次操作为玻璃块，危险操作为红字/红边 |
| 输入 `a-input` / `a-select` / `a-textarea` | 高 36，圆角 12，1px 细边；聚焦 2px 蓝环；错误红边 + 字段下红字 |
| 字段 `a-field` | 标签 12px/600，必填星号红色；提示 11.5px |
| 面板 `a-panel` | 圆角 20，阅读面；头部 60px，工具区右对齐 |
| 表格 `a-table` | 13px；表头 12px `--ink-soft`；行 hover 浅底；操作列 sticky right |
| 标签 `a-tag` | 22px 高胶囊；`tone-ok/info/danger/neutral` |
| 分页 `a-pager` | 左信息右按钮；单页不显示 |
| 弹窗 `a-modal` | 圆角 24，最大高 `100dvh - 48px`，头/体/脚分区，底部按钮右对齐 |
| 空状态 `a-empty` | 46px 图标底 + 标题 + 说明 |
| 焦点 | 键盘可见 2px 蓝环；弹窗/下拉 Escape 关闭并归还焦点 |

## 7. 交互与动效

> 来源：参考项目 `DESIGN.md`「动效与键盘」与 `motion.ts` / `focus.ts`；按本站“纯浅色、无 GSAP、无 Canvas”裁剪为 CSS 实现。

### 7.1 原则

1. 每条动效必须对应一种状态变化，能说出语态；说不出语态的一律不做。
2. 只动 `transform` / `opacity`，不动 `width/height/top/left`，避免布局抖动；表格正文、表单文字不参与入场动画。
3. 页面在后台标签页、元素离屏、`prefers-reduced-motion: reduce` 时直接进入终态。
4. 同一属性不得同时挂 CSS 过渡和脚本动画；后台不引入 GSAP。
5. 动效不得延迟真实操作：提交、保存、删除以接口结果为准，动画只做反馈。

### 7.2 语态

| 语态 | 含义 | 后台用在哪 | 实现 |
| --- | --- | --- | --- |
| 蓄 Charge | 输入 / 按下 | 按钮按下、输入聚焦 | `scale(.955)`，140ms |
| 放 Discharge | 开始工作 | 主按钮、提交、批量浮条升起、弹窗展开 | `translate + opacity`，420–560ms |
| 导 Conduct | 进行中 | 局部加载、刷新旋转、进度条 | 仅加载态允许循环，1.2s linear |
| 结 Crystallize | 交付落定 | 读数、列表刷新完成、Toast | 200ms 淡入 + 4px 上移 |
| 停摆 Halt | 取消 / 回退 | 弹窗关闭、抽屉收回、批量取消 | 200ms 退场 |

### 7.3 时长与缓动（基准值）

| 名称 | 参考值 | CSS 对应 |
| --- | --- | --- |
| 显现 reveal | `expo.out` | `cubic-bezier(.16, 1, .3, 1)` |
| 滑行 glide | `power4.out` | `cubic-bezier(.22, 1, .36, 1)` |
| 退场 exit | `power2.in` | `cubic-bezier(.4, 0, 1, 1)` |
| 落定 settle | `back.out(1.6)` | `cubic-bezier(.34, 1.56, .64, 1)`（仅按钮/浮条落位） |
| 按下 press | 140ms | — |
| 松开 release | 460ms | — |
| hover 进/出 | 340 / 420ms | 后台控件统一 200ms |
| 导航滑块 slide | 520ms | — |
| 页面退 / 进 | 180 / 620ms | — |
| 浮层进 / 出 | 420 / 200ms | 常规弹窗 320 / 200ms |

后台常规控件以 150–250ms 为准；页面与浮层 180–420ms；超 600ms 只允许页面入场。

### 7.4 组件交互（必须按此实现）

- **侧栏导航**：选中块在项间滑动 520ms（glide）；文字/图标 hover 变色 200ms；不做位移、不做缩放。
- **按钮**：hover 背景/阴影 200ms；按下 `scale(.955)` 140ms；主按钮不使用无限脉冲或装饰光效。
- **表格**：行 hover 背景 150ms；操作列吸右；刷新只让表体淡入 200ms，不整表闪烁、不跳动列宽。
- **弹窗**：遮罩淡入 220ms；面板 `opacity 0→1` + `scale(.98)→1`（或 `y 8→0`）320ms；关闭 200ms 退场；打开后焦点进入第一个输入，`Escape` 只关闭最上层。
- **抽屉**：右侧进入 `x 36→0` + 淡入 420ms；退出 200ms；关闭后焦点回到触发按钮。
- **下拉/菜单**：`opacity` + `y -6→0` 180–220ms；支持 `↑/↓/Enter/Escape/Tab`。
- **批量操作浮条**：底部深色玻璃条 `y 40→0` + 淡入 560ms（Discharge）；取消时 `y 30` + 淡出 220ms（Halt）。
- **Toast**：淡入 + 4px 上移 200ms，3s 自动消失，可手动关闭；不阻塞操作。
- **页面切换**：旧页 180ms 淡出，新页 620ms 淡入；同屏区块最多 6 项、每项级联 50ms，其余直接显示。
- **加载**：只做局部 loading（按钮内/表格内），不锁全页、不用同步 `alert`。

### 7.5 浮层层级与键盘

1. 浮层层级：遮罩 200；嵌套下拉在所在浮层 +10；Toast 400。
2. 后打开的浮层置顶；`Tab` 在当前最上层内循环；`Escape` 只关最上层，不连带关闭下层。
3. 关闭后焦点回到触发控件；禁用元素不进入焦点序列。
4. 所有图标按钮必须有中文 `aria-label`；选择、危险、停用状态必须同时有文字或图标。

### 7.6 禁止项

- 禁止装饰性循环动画（呼吸、粒子、光晕扫描）、滚动视差、卡片 hover 位移。
- 禁止在动画中读取布局（强制同步布局）、禁止用动画掩盖接口失败。
- 禁止照搬前台交互值（前台图片 hover `scale(1.1)/.35s` 等只属于前台，后台不适用）。

## 8. 状态与颜色

- 成功/启用：青柠文字 + 浅青柠底；失败/禁用：红字 + 浅红底；中性：`--ink-muted` + 灰底。
- 删除、清空、停用等破坏性操作一律红色，且需要二次确认。
- 数字列使用等宽数字（`.tnum`），时间与编码用等宽字体。

## 9. 响应式

- ≥1200：标准双栏外壳。
- 820–1199：查询字段自动换行，表格自身横向滚动，操作列保持吸右。
- ≤820：侧栏抽屉；页头操作换行；表格保持容器内滚动，页面不得整体横滚。
- 所有可点元素触控目标不小于 30×30。

## 10. 可访问性

- 图标按钮必须有中文 `aria-label`；表单控件保留 `<label>` 关联。
- 焦点顺序按视觉顺序；弹窗打开后焦点进入，关闭后回到触发按钮。
- 颜色对比：正文 ≥ 4.5:1；大号标题 ≥ 3:1；状态标签必须带文字。
- `prefers-reduced-motion: reduce` 时关闭过渡与动画。

## 11. 与前台的分界（硬约束）

1. 前台：`src/style.css` + `--yq-*` + `PublicHeader/PublicFooter`，规范为 `UI-INTERACTION-SPEC.md`。
2. 后台：`src/styles/admin/*` + `.admin-shell` 内令牌（`--ink/--blue/--lime/--surface…`）+ `components/admin/*`，规范为本文件。
3. 后台页面禁止引用前台变量、前台组件、前台字体与 #00A2E9 主色；前台禁止引用后台样式层。
4. 新增后台页面必须复用本文件第 5、6 节的页面结构与组件；未复用视为未完成。
5. `SLOCABLE-UI-DESIGN-SPEC.md` 是**竞品前台**参考规范，后台不得引用；后台唯一来源为参考项目 `DESIGN.md` + 本文件。

## 12. 后台行为规则（2026-12-23 自 `UI-INTERACTION-SPEC.md` §4 迁入，编号不变）

> 这些是行为/可用性硬规则，与第 5、6 节的视觉规范同等有效；`UI-INTERACTION-SPEC.md` 今后只保留前台条目。

**页面骨架**
- `A-PAGE-01` 每页使用有界滚动骨架：页头固定、内容区独立滚动（`.a-content` / 页面自身滚动容器），不得整页无滚动条。
- `A-PAGE-02` 新页面复制同类页骨架，禁止自写 `min-height:100%`。
- `A-PAGE-03` 页面级操作按钮（新增/保存/草稿/发布/更新/下线/预览/详情配置/上传/设置/重新加载/查看前台等）统一放在页面右下角吸底操作条 `AdminActionBar`（按钮+背景条一起吸底，长页滚动不位移、不遮挡内容）；返回按钮留在页头；搜索区查询/重置、弹窗确认/取消、表格行内操作保持原位。
- `A-PAGE-04` 保存反馈就地显示在内容区顶部（`.a-stack` 内），文案写清“是否生效、何时生效”。

**列表与表格**
- `A-LIST-01` 行 hover 有底色；操作右对齐；危险操作红描边。
- `A-LIST-02` 分页统一 `Pagination`（上一页 / 第 x / y 页 · 共 n 条 / 下一页），禁用态可见。
- `A-LIST-03` 空态说明下一步（如“点右上角新增开始”）。
- `A-LIST-04` 无查看权限 → 菜单不出现；无编辑权限 → 按钮隐藏，不得点了才 403。
- `A-LIST-05` 状态用文字/开关表达，不能只靠颜色。

**表单**
- `A-FORM-01` 字段按业务分组；标签位置同页一致。
- `A-FORM-02` 必填校验提交时统一触发，一次只报第一条，指明字段与原因。
- `A-FORM-03` 保存中按钮禁用并改文案，防重复提交。
- `A-FORM-04` 有未保存修改离开页面需二次确认。
- `A-FORM-05` 多语言/富文本标注语言与用途；富文本输出统一走 `sanitize`。

**图片**
- `A-IMG-01` 上传限 3MB；不支持类型用 `accept` 拦截。
- `A-IMG-02` 入口三件套：本地上传 / 图片库选择 / 删除；顺序即前台顺序。
- `A-IMG-03` 每张图提供 `alt` 入口。
- `A-IMG-04` 上传后立即显示缩略图与 `n/max` 计数；满额禁止继续并说明原因。
- `A-IMG-05` 提示尺寸/比例，且数值必须与前台实测一致。

**多槽位编辑器**
- `A-SLOT-01` ≤4 个槽位默认只展开 1 个，其余折叠为摘要。
- `A-SLOT-02` 同时最多展开一个。
- `A-SLOT-03` 折叠摘要显示“是否已配置 + 张数”。
- `A-SLOT-04` 槽位排序作用于槽位本身，首尾禁用。
- `A-SLOT-05` 清空需确认或可撤销，不得残留图片引用。
- `A-SLOT-06` 预览区 sticky，真实反映前台 3 张/4 张布局。

**危险操作 / 排序**
- `A-DANGER-01` 删除/清空/停用二次确认，统一 `ConfirmDialog`；禁止 `window.confirm/alert`。
- `A-DANGER-02` 确认文案带对象名，删除类含“不可恢复”。
- `A-DANGER-03` 删除失败用页面内错误条，不弹窗。
- `A-SORT-01` 排序用上移/下移或拖拽，二选一，同页不混用，即时反映 `sort`。
- `A-SORT-02` 启停开关切换后立即保存并给出行内反馈。

## 13. 验收

1. 23/23 后台路由通过 `scripts/local-test/admin-design-contract.mjs`（结构、令牌、无横滚、无 JS 错误）。
2. 0 处后台页面使用 `var(--yq-red)`；0 处页面重复定义 `.page/.page-header/.data-table/.modal`。
3. 外壳与令牌数值与第 2、4 节一致；1440 与 390 截图各 23 张（`docs/admin-ref/`）。
4. 固定浅色：全站无深色/密度切换入口。
5. 既有业务脚本（REQ-42/43/44）与角色走查全过；前台 26 路由回归零差异。
6. **功能回归（硬约束，2026-12-23 用户强调）**：每个页面改造必须跑真实功能路径——列表加载、查询/重置、分页、查看、新建、编辑、删除（用专用测试数据并清理）、权限按钮显隐、保存后刷新、失败分支；不允许用截图或只看样式代替功能验收。
7. 依赖旧类名的既有脚本（如 `req42-ui-contract-test.mjs`、`req43-home-align-test.mjs`）必须在同一批修订并通过，不得留到以后。
8. 本地通过后，线上用同一套核心用例复跑；任一项失败不得上线或必须回滚。

## 14. 页面骨架模板（新页面直接复制）

> `AdminLayout.vue` 已提供 `.admin-shell`、侧栏、顶栏与内容滚动区；页面**不要**再套 `.admin-shell`，从 `.a-page` 开始。

```vue
<template>
  <div class="a-page">
    <PageHeader title="用户管理" desc="维护后台账号、角色与状态">
      <button type="button" class="a-btn a-btn-primary" @click="openCreate">新增用户</button>
    </PageHeader>

    <div class="a-stack">
      <!-- 查询区：没有查询就不写 -->
      <form class="a-search-form a-surface" @submit.prevent="search">
        <label class="a-field">
          <span class="a-field-label">关键字</span>
          <input v-model="query.keyword" class="a-input" placeholder="用户名 / 姓名" />
        </label>
        <div class="a-search-actions">
          <button type="button" class="a-btn a-btn-secondary" @click="reset">重置</button>
          <button type="submit" class="a-btn a-btn-primary">查询</button>
        </div>
      </form>

      <!-- 面板：标题 + 条数 + 工具栏 + 表格 + 分页 -->
      <Panel title="用户列表" :meta="`共 ${total} 条`">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>用户名</th>
                <th>角色</th>
                <th>状态</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id">
                <td>{{ row.username }}</td>
                <td>{{ row.roleName }}</td>
                <td><StatusTag :tone="row.active ? 'ok' : 'danger'">{{ row.active ? '启用' : '禁用' }}</StatusTag></td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button type="button" class="a-btn a-btn-text" @click="edit(row)">编辑</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="4">
                  <EmptyState title="还没有用户" desc="点右上角「新增用户」开始" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="total" @prev="prev" @next="next" />
      </Panel>
    </div>
  </div>
</template>
```

弹窗：

```vue
<div v-if="open" class="a-modal-overlay" @click.self="close">
  <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
    <div class="a-modal-head">
      <h2 id="user-modal-title" class="a-modal-title">编辑用户</h2>
      <p class="a-modal-sub">保存后立即生效</p>
    </div>
    <div class="a-modal-body">
      <label class="a-field">
        <span class="a-field-label">用户名 <span class="req">*</span></span>
        <input v-model="form.username" class="a-input" />
      </label>
      <p v-if="error" class="a-field-error">{{ error }}</p>
    </div>
    <div class="a-modal-foot">
      <button type="button" class="a-btn a-btn-secondary" @click="close">取消</button>
      <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存' }}
      </button>
    </div>
  </div>
</div>
```

## 15. 组件与类名速查

| 组件 / 类 | 用途 | 关键规则 |
| --- | --- | --- |
| `PageHeader.vue` | 页头 | 标题 28px/740；右侧默认插槽放主操作；全页只一个 `h1` |
| `Panel.vue` | 表格/内容面板 | 标题走 `a-section-label`；`meta` 显示条数；`#tools` 右对齐 |
| `StatusTag.vue` | 状态标签 | `tone="ok/info/danger/neutral"`；必须带文字 |
| `EmptyState.vue` | 空状态 | 标题 + 下一步说明 |
| `Pagination.vue` | 分页 | `pages <= 1` 不渲染；文案「第 x / y 页 · 共 n 条」 |
| `a-btn` + `a-btn-primary/secondary/ghost/danger/text` | 按钮 | 高 36，圆角 12；小号 `a-btn-sm` 高 30 |
| `a-icon-btn`（`is-bordered`） | 图标按钮 | 必须 `aria-label` |
| `a-input` / `a-select` / `a-textarea` | 输入 | 高 36；错误加 `is-invalid` |
| `a-field` / `a-field-label` / `a-field-hint` / `a-field-error` | 字段 | 必填星号 `.req` |
| `a-checkbox` | 勾选 | 使用原生 checkbox + `accent-color` |
| `a-search-form` / `a-search-actions` | 查询区 | 字段 200px，宽字段 260px；操作靠右 |
| `a-table-wrap` / `a-table` / `col-actions` | 表格 | 行高 48；操作列 sticky right；长文本 `.a-cell-ellipsis` |
| `a-tag` + `tone-*` | 标签 | 22px 胶囊 |
| `a-pager` | 分页容器 | 左信息右按钮 |
| `a-modal-overlay` / `a-modal` / `a-modal-lg` / `a-modal-xl` | 弹窗 | 头/体/脚分区；体独立滚动；脚右对齐 |
| `a-empty` | 空状态 | 居中 44px 内距 |
| `a-metrics` / `a-metric` / `a-metric-value` / `a-metric-unit` | 看板读数 | 等宽数字；4 列，≤1200 两列，≤820 单列 |
| `a-float-bar` | 批量操作浮条 | 底部深色玻璃；560ms 升起 |
| 材质 | `a-surface` / `a-pill` / `a-float` / `a-rail` / `a-groove` | 见第 3 节 |

> 现有公共组件 `ConfirmDialog.vue`、`DetailDialog.vue`、`PaginationBar.vue` 继续复用，换皮时统一到上述类名；不新增第二套确认/详情组件。

## 16. 实现文件映射

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 令牌 | `src/styles/admin/tokens.css` | 颜色、圆角、阴影、尺寸；只挂 `.admin-shell` |
| 基础 | `src/styles/admin/base.css` | 重置、焦点环、滚动条、工具类 |
| 材质 | `src/styles/admin/materials.css` | `a-rail/a-pill/a-float/a-surface/a-groove` |
| 组件 | `src/styles/admin/components.css` | 按钮/表单/面板/表格/标签/分页/弹窗/空态 |
| 布局 | `src/styles/admin/layout.css` | 外壳、侧栏、顶栏、页面头、移动抽屉 |
| 业务差异 | `src/styles/admin/pages.css` | 登录、看板读数、批量浮条 |
| 入口 | `src/styles/admin/index.css` | 按上表顺序 `@import` |
| 外壳 | `src/layouts/AdminLayout.vue` | 232 侧栏 + 64 顶栏 + 面包屑 + 用户菜单 + 抽屉 |
| 登录 | `src/views/Admin/Login.vue` | 浅色珍珠玻璃登录卡 |
| 公共组件 | `src/components/admin/*` | PageHeader/Panel/StatusTag/EmptyState/Pagination |

引入方式：`AdminLayout.vue` 与 `Login.vue` 各自 `import '../../styles/admin/index.css'`（登录页不在外壳内，必须单独引入）。

## 17. 页面清单与改造批次（23 页）

| 批次 | 页面文件 | 路由 | 结构类型 | 状态 |
| --- | --- | --- | --- | --- |
| P0 | `Login.vue` | `/admin/login` | 登录 | 已改造（本地验证） |
| P1 | `Dashboard.vue` | `/admin/dashboard` | 看板 + 图表 | 已改造（本地 27/27） |
| P1 | `Users.vue` | `/admin/users` | 列表 + 弹窗 | 已改造（增删改查已验） |
| P1 | `Roles.vue` | `/admin/roles` | 列表 + 权限矩阵 | 已改造（查看/编辑/矩阵已验） |
| P1 | `Inquiries.vue` | `/admin/inquiries` | 列表 + 详情弹窗 | 已改造（查询/详情/分配弹窗已验） |
| P1 | `AuditLogs.vue` | `/admin/audit-logs` | 列表 | 已改造（筛选/重置已验） |
| P2 | `Products.vue` | `/admin/products` | 列表 |（P2） |
| P2 | `ProductEdit.vue` | `/admin/products/new`、`/:id` | 编辑页 |（P2） |
| P2 | `Categories.vue` | `/admin/categories` | 列表 + 弹窗 |（P2） |
| P2 | `ProductParams.vue` | `/admin/categories/params` | 参数列表 + 弹窗 | 已改造（参数 CRUD/分配/停用 38/38） |
| P2 | `News.vue` | `/admin/news` | 列表 |（P2） |
| P2 | `NewsEdit.vue` | `/admin/news/new`、`/:id` | 编辑页 |（P2） |
| P2 | `ExhibitionSlotsEditor.vue` | 首页内容「新闻与展会」内嵌 | 4 槽位编辑器 | 已并入（P3c 24/24；旧 `/admin/home-news` 重定向） |
| P2 | `Pages.vue` | `/admin/pages` | 列表 |（P2） |
| P2 | `PageEdit.vue` | `/admin/pages/new`、`/:id` | 编辑页 |（P2） |
| P2 | `Faq.vue` | `/admin/faq` | 列表 + 弹窗 |（P2） |
| P3 | `Navigation.vue` | `/admin/navigation` | 列表 + 弹窗 | 已改造（P3 23/23） |
| P3 | `HomeContent.vue` | `/admin/content/home` | 分组表单 + 展会编辑器 | 已改造（P3b 21/21；P3c 24/24） |
| P3 | `Settings.vue` | `/admin/settings` | 分组表单 | 已改造（8 页签） |
| P3 | `EmailSettings.vue` | `/admin/email-settings` | 表单 | 已改造（保存/恢复已验） |
| P3 | `FactoryImages.vue` | 未挂路由 | 历史文件 | 由 P4 ImageManager 工厂页签覆盖 |
| P4 | `ImageManager.vue` | `/admin/image-manager` | 4 页签网格 + 弹窗 | 已改造（P4a 17/17） |
| P4 | `Docs.vue` | `/admin/docs` | 竖版书本卡 + 上传 | 已改造（P4b 19/19） |
| P4 | `DocReader.vue` | `/admin/docs/:id` | 目录/正文阅读器 | 已改造（P4b 19/19） |

## 17.1 表单、图片操作与富文本编辑器（2026-12-25）

- **Panel**：默认插槽必须包在 `.a-panel-body` 内，内边距 `0 20px 20px`；表格列表使用 `<Panel flush>`，保持表格贴边。
- **图片操作**：统一使用 `Admin/ImageActions.vue`，上传图片/从图片库选择/通过链接添加三按钮使用 `.a-btn a-btn-secondary`，36px 高、8px 间距、焦点环；禁止使用原生 file input 裸露。
- **富文本编辑器**：统一使用 `Admin/RichTextEditor.vue`（Tiptap 3）；产品/新闻/页面正文共用，FAQ 使用紧凑高度并关闭图片按钮。工具栏含标题、字号、颜色、高亮、对齐、列表、引用、代码、链接、图片、表格、撤销重做、清格式、源码、全屏、字数。
- **编辑器字号**：正文基准 16px，标题 32/24/18/16（700），与前台 `.yq-prose` 一致；工具栏字号下拉 12–40px，默认“默认 16”，输出 `span style="font-size:Npx"`；“清除格式”复位字号。表格内文字同为 16px。
- 桌面编辑区默认 560px（`min-height: clamp(480px, 60vh, 720px)`），移动端 380px；内容区 24px 内边距；全屏覆盖视口。
- **GEO 内容区**：只使用后台令牌 `--ink/--line/--blue/--r-sm`，禁止 `--yq-*` 与硬编码 `#1677ff/#c00/#999`。

## 17.2 富文本表格（2026-12-25）

- 入口：工具栏「表格」打开**内联面板**（位于工具栏下方、进入文档流，不悬浮遮挡正文），点击正文任意位置自动收起。
- 结构操作：插入 3×3、上下加行、左右加列、删除行/列/表格。
- 列宽：拖动列边界（Tiptap 原生 `column-resize-handle`）调整，序列化为 `data-colwidth` + `width`，保存后前台按保存宽度渲染；「重置列宽」清空。
- 行高：拖动行下边界（距边界 5px 内出现 `row-resize` 光标），或输入 24–800px 数值后「应用行高」；步进 2px，写入 `tr` 的 `style="height:Npx"`。
- 背景：色板 7 色（白/浅灰/品牌浅蓝 `#E5F6FD`/浅黄/浅绿/浅橙/浅红）+ 自定义取色；作用范围 单元格/整行/整列/整表；「清除」置空。Tiptap 属性 `backgroundColor`，输出内联 `background-color`。
- 选区：同一表格内 Shift+点击或拖拽跨格选择（prosemirror-tables `CellSelection`），可批量填背景、合并（矩形校验）。
- 右键菜单：表格内右键出现 合并/拆分/整行背景/整列背景/整表背景/清除背景/删除行/删除列/删除表格；点击别处或按 Esc 关闭。
- 前台渲染：`.yq-prose` 表格 16px；背景/行高/列宽沿用内联样式；≤600 视口表格 `display:block; overflow-x:auto`，页面不横向溢出。
- 净化：`sanitize.ts` 内联样式仅保留 `color/background-color/font-size/text-align/width/height`，宽度/高度钳制 8–4000px，拒绝 `url()`、`expression`、引号与反斜杠。

## 17.3 About 页面配置（2026-12-29 改版）

- 侧栏移除顶级「页面管理」；「页面配置」子项顺序：导航管理 → 首页内容 → **About 页面** → 其他页面文案 → FAQ 页配置。
- `About 页面`（`/admin/page-config/about`）：独立 `AboutConfig.vue`，无页签栏；8 个分组（首屏 Banner 与 SEO、数据概览 Counter、Vision & Mission、公司介绍 Brand、Manufacturing Strength、Capabilities、Certifications & Standards、底部 CTA）；所有文案/图片可编辑上传，4 类数组支持增删/上下移（counter≤4、vision≤2、strength≤4、capabilities≤12、cert items≤8、logos≤8）；底部吸底操作条；只读账号禁用保存/上传。
- 接口：`GET/PUT /api/admin/page-content/about`，仅接受 `ABOUT_KEYS`（`about.page.*` + `seo.about.*`），未知键 400，数组/长度/必填校验，审计 `更新About页配置`，有变更时入队重建；公开白名单 `PUBLIC_KEYS` 增加全部 `about.page.*`，旧 `about.*` 键保留不删。
- 前台 `/about`：8 区块（Banner+面包屑、Counter、Vision、Brand、Strength、Capabilities、Certifications、CTA），SSR key `about.page.settings` + onMounted 重拉；字体统一 `MontserratDetail`（600/500/400）；三视口 1920/1440/390 无溢出、H1=1；移动端 Strength 原生横向 scroll-snap；底部 CTA 默认跳 `/contact`，旧联系表单移除；SEO/localBusiness/breadcrumb JSON-LD 保留。
- 顶部公司数据卡只读展示 年产能/工厂面积/认证/主营产品；按钮「前往公司信息」→ `/admin/settings?tab=global`；「查看前台 About」新窗口打开。
- 「其他页面文案」保留 7 个页签（全局文案/公司信息/产品/新闻/FAQ/工厂/Contact），不再出现 About。
- 自定义页：后台入口与 `/admin/pages*` 路由删除，`custom_page` 表、`/api/admin/pages`、公开 `/about/:slug`、sitemap 与预渲染保留（历史兼容）。
- 权限：`page.view`/`page.manage` 保留在接口层；角色权限弹窗隐藏「页面管理」分组，`settings.view` 展示名改为「首页/About/其他页面文案」。

## 18. 参考来源与许可

- 来源：`https://github.com/wbr664393425-lgtm/scaffold-master`，参考提交 `577079e9a347555fadddd3865fc0bbcdb00d9fb4`。
- 规范原文：该仓库 `DESIGN.md`（珍珠玻璃）、`docs/admin-redesign-architecture.md`；实现参考：`scaffold-vue/src/styles/*`、`components/layout/*`、`components/ui/*`、`composables/{motion,focus}.ts`。
- 许可：MIT；本项目只取设计令牌、布局与交互口径，不搬运其业务模块与 GSAP 动效。
- 有意裁剪（不算偏差）：不套演示用深色外框；固定浅色、不做深色/密度/命令面板；不引入图谱/Canvas/看板拖拽；主色使用规范 `#236de9`，后台不再使用品牌蓝 `#00A2E9`。
- 竞品前台规范 `SLOCABLE-UI-DESIGN-SPEC.md` 与本文件无关，后台不得引用。

## 19. 维护与变更记录

1. 新增后台页面：复制第 14 节骨架；只允许在 `pages.css` 或页面 scoped 样式中写业务差异，不得重写按钮/表格/弹窗/筛选。
2. 新增组件：放 `src/components/admin/`，类名以 `a-` 前缀，样式写进 `components.css`，并在第 15 节登记。
3. 改令牌：只改 `tokens.css`；禁止在页面里硬编码颜色/圆角/阴影（图表色、图片底色除外，需在本文件登记）。
4. 改结构/交互：先改本文件，再改代码；编号沿用现有 `A-*`。
5. 每批完成后在本表追加一行，记录改动、提交号、验证结果。

| 日期 | 需求 | 变更 |
| --- | --- | --- |
| 2026-12-23 | REQ-45 | 初版：浅色珍珠玻璃令牌、外壳、页面结构、组件、动效、A-* 行为规则迁入；P0 外壳/登录落地 |
| 2026-12-23 | REQ-45 P1 | 看板/用户/角色/询单/系统日志改造；新增功能回归硬约束；`req42` 20/20、`req43` 20/20、P1 功能 27/27 |
| 2026-12-23 | REQ-45 P3 | 导航/首页内容/其他页面文案/邮件通知四页改造；导航弹窗规范化；首页内容双栏与 4 图上限保留；p3a 23/23、p3b 21/21，req42 24/24；线上 p3a 23/23、p3b 21/21、P1 21/21、P2 30/30、参数 38/38 |
| 2026-12-23 | REQ-45 P3c | 展会管理并入首页内容「新闻与展会」：4 槽位编辑器内嵌、侧栏入口移除、旧地址重定向；隐藏未使用的新闻区副标题；本地 24/24、线上 20/20 |
| 2026-12-23 | REQ-45 P4 | 图片管理 4 页签卡片化与水印规范弹窗；资料库竖版 3:4 书本卡；阅读器目录/正文双面板与移动折叠；本地 P4a 17/17、P4b 19/19；req20 12/12、req27 13/13；线上 P4 18/18 |
| 2026-12-24 | REQ-45 验收 | 最终验收：本地 23 路由 1440/390 截图与 95/95 检查；SALES 真账号菜单/越权走查；线上 21 路由健康 64/64；无阻断问题 |
| 2026-12-24 | REQ-45 优化 | 询单分配列=详情列 96px、表格固定 1684 修复横向滚动漂移；资料目录 sticky；产品/新闻移至运营；本地专项 13/13、验收 95/95、线上 8/8 |\n| 2026-12-25 | REQ-47 B | 产品图片 1:1、详情附图（主图+3 张）、首屏参数勾选；列表/详情/Contact 链路；本地 40/40、线上 30/30 |\n| 2026-12-25 | REQ-47 C | 产品发布预检、管理员预览弹窗、slug/分类锁定、首屏下核心卖点；本地 30/30 |\n| 2026-12-25 | 编辑器/表单 第一步 | Panel 默认 20px 内边距+flush；图片操作统一；GEO 改后台令牌；正文区加高；本地 12/12、线上 8/8 |\n| 2026-12-25 | 编辑器/表单 第二步 | Tiptap 3 替换 WangEditor；产品/新闻/页面/FAQ 接入；本地 20/20、P2 31/31；线上 21/21 |\n| 2026-12-25 | 流量统计 | 看板 UV/PV 改为按天/按月分别去重累加；设备标签联动主卡/第三卡；今日/本月卡可点击切换；悬停显示 UV+PV；顶部 UV/PV 按月累加；本地 31/31、线上 22/22 |
| 2026-12-30 | REQ-50 | 新增 News页配置（14 字段/4 分组/吸底条/只读禁用）；新闻热点列与编辑页热点/排序（news.edit）；其他页面文案 6 页签；菜单 18 项；本地 admin-news 73/73、layout 117/117，线上 114/114 |
| 2026-12-31 | REQ-51 修订 | 国家/地区标签从一行一项改为一行多个流式全量展开（标签高 30px、单行完整不截断、不限高）；双击文字重命名+绿色圆白勾保存图标（24px/30px 热区）；× 外置右上角（18px/28px 热区）；只读隐藏 ×；本地 contact 51/51、线上冒烟 12/12；提交 2e23025 |
| 2026-12-31 | REQ-51 | News 6 板块开关（6 分组 20 键）；首页配置第 1 区块 Header 与询单占位（4 字段+4 样式含斜体）；统一 AdminColorField（Element Plus 色块+弹窗色号输入+hex 输入）；Contact 国家/地区占位+标签式可拖拽列表编辑器；FAQ 第 3 页签页面文案+独立权限 faq.page.edit（037）；其他页面文案 4 页签；本地新增/扩展 6 脚本 + 回归全过；线上 34/34、115/115、72/72、24/24、10/10 |





## 17.4 左侧菜单重组、图标与选中态（2026-12-25）

- 分组：概览 / 运营 / 页面 / 资源 / 系统（原「内容」改名「页面」）。
- 运营顺序：询单管理 → 类目管理 → 产品管理 → 新闻管理。
- 页面组（取消「页面配置」父级）：首页配置 → About页配置 → FAQ页配置 → 其他页面文案 → 导航管理；URL 保持不变。
- 面包屑：两级「页面 › 当前页」；角色权限弹窗分组改名「页面」，模块顺序 settings→faq→navigation→home.news。
- 图标：12 个 SVG 为白色填充，原 <img> 在浅色侧栏上不可见。改为 <span class="a-nav-ico" :style="--icon-url"> + CSS mask-image + ackground: currentColor，16 项全部显示并随 hover/选中变色（18×18）。
- 选中态：--nav-active-bg: #E9F1FD 浅蓝底 + #236DE9 文字 + 左侧 3px 圆角蓝条；hover 未选中用 --surface-muted。

## 17.5 资料库封面与内边距（2026-12-25）

- 封面：/images/docs-cover.jpg（720×960，3:4，≈110KB，纸张拼贴风）；卡片 .book-cover 3:4、object-fit: cover、hover scale(1.02)。
- 标题：叠加封面中上部（top:5%，左右 5%），白色 **13px**、line-height:1.25、柔和阴影；按真实测量宽度切分（目标比例 55%/80%/100%），极短 1 行、较短 2 行、较长 3 行，首行明显短于次行，尽量显示全名；放不下时字号降档 13→12→11，仍放不下才省略号；title 保留全名。
- 徽标：No.xxx 回到封面左下角（left:54px、bottom:41px），白色字 + 半透明深底 + 白色描边，与封面右下角“总经办”白字左右边距/底边平齐。
- 信息行顺序：日期在前、文件大小在后（book-time → book-size）。
- 内边距：Docs.vue 去掉 <Panel flush>（flush 仅用于表格），恢复 .a-panel-body 左右 20px；.book-grid 保留自身 4px/16px 间距。


## 17.6 产品页顶部大图与水印口径（2026-12-26）

- 图片管理 › 页面单图：新增 products（产品页顶部大图，列表/详情共用），提示“建议 1920×640（宽屏），前台全宽铺满、桌面高 360 自动裁切，主体居中；保存后约 2–10 分钟更新”。
- 水印：仅对**新上传**按模块生效；老图需 uploads-original + .meta 才能重生成，缺失时后台“缺原图清单”提示，不做反推。

## 17.7 图片管理与水印验收口径（2026-12-26）

- 图片管理「所有图片」只做引用查看：显示“产品：X（附图）/（正文）”等来源；被引用图片不可删除；产品附图列表在产品编辑页维护。
- 水印只在新上传时按模块参数生成；老图需 uploads-original+.meta 才能重生成，缺失时提示“缺原图”。
- 水印/hero 保存后前台约 2–10 分钟重建生效；判断“没变”前必须先无痕+客户端导航复核，必要时比对上传文件 mtime/MD5 与像素分布。

## 17.8 图片管理分页（2026-12-26）

- 「所有图片」每页 **24** 张（4 列 × 6 行）；「工厂图片」每页 **24** 张；「Logo」保持 **20** 张/页（首页仅展示一张，无翻页需求）。
- 分页条文案：第 X / Y 页 · 共 N 条；筛选 chip 切换时回到第 1 页；pages ≤ 1 不显示分页条。

## 17.9 图片上传格式兼容（2026-12-27）

- 支持：JPG/JPEG、PNG、GIF、BMP（后端按**文件头**识别真实格式，输出统一为 JPG；PNG 保持 PNG）。
- WebP：后端 ImageIO 无解码器；**前端上传前自动转 JPG**（白底、质量 0.92、文件名改 .jpg），用户可直接选 WebP。
- 改名伪装（如 GIF/SVG 命名 .jpg）：后端按内容识别；GIF 转 JPG 成功；SVG 等不支持格式返回 **400 + “图片格式不受支持，请另存为标准 JPG/PNG/WebP 后重试”**。
- 编码前统一归一化为 TYPE_INT_RGB（白底），规避索引色/CMYK/透明通道导致 Bogus input colorspace。

## 17.10 图片批量清理与回收站（2026-12-27）

- 入口：「图片管理 › 所有图片」工具栏「清理未引用图片」「回收站」，权限沿用 image.deleteFile。
- 引用口径：统计**管理员全量内容**（含 DRAFT），避免草稿/未发布内容的图片被误判为未引用；单张删除同一口径。
- 预检：默认仅统计 **48 小时前** 上传的未引用图，可切换「清理全部」；弹窗展示候选数量、总大小与前 20 张文件名，候选为 0 时执行按钮禁用。
- 执行：文件移入 uploads/.trash/<批次号>/（含未加水印原图与 .meta），并清理资料库图片登记；单张删除仍为物理删除。
- 回收站：保留 **7 天**，展示批次时间/张数/大小/到期时间，可一键恢复；到期在下次清理或打开回收站时自动删除。
- 审计：批量清理记录「清理未引用图片」，恢复记录「恢复回收站图片」。

## 17.11 产品短描述分段（2026-12-27）

- 产品编辑 › 基本信息 › 短描述：textarea 4 行，支持 Enter 分段；提示「每段一句，空行保留为段间距，建议不超过 3 段（超出仅提示不限制）」。
- 发布预检新增「短描述段数」：>3 段显示建议项，不阻断发布。
- 后台「预览」与前台一致：逐段渲染，空行 12px、连续空行只留一次。
- SEO 描述与 JSON-LD 自动压平为单行，无需运营另行处理。

## 17.12 产品详情分类配置（2026-12-27）

- 页面：`/admin/categories/:id/detail-config`，标题「产品详情配置 · 分类名」，顶部「返回产品管理」「保存配置」；三块 Panel 分别为 Technological Process、Packing Transportation、Installation Keynotes。
- 入口：产品管理表格行「详情配置」、产品编辑页「详情配置」；权限 `product.edit`，SALES 不可见。
- 工艺/包装卡片：图片预览 6:5 / 3:2、上传/图片库/链接、标题（≤200）、说明（≤1000，可选）、上移/下移/删除；上限 6/6，达到后添加按钮禁用。
- 安装问答：问题（≤500）、答案（≤5000，多行纯文本）、上移/下移/删除；上限 10。
- 校验：图片必须 `/uploads/`；缺图、空标题、空问题/答案、超长、超数量均 400 并在页内提示；保存后触发 CATEGORY 预渲染重建，提示「约 2–10 分钟更新」。
- 共享提示：页面说明「该分类下所有产品共用」；未保存离开使用 ConfirmDialog 拦截。
- 图片引用：工艺/包装图片纳入图片管理引用统计（管理员全量口径），避免误清。
- 验收截图：`docs/competitor-ref/` 与 `docs/ours-ref/req-detail-modules-*`；工艺 3 列、包装 2 列、FAQ 静态列表与竞品对应模块一致。

## 17.13 News 页配置与新闻热点（2026-12-30，REQ-50）

- 菜单：侧栏「页面」组新增 `News页配置`（`/admin/page-config/news`，`settings.view` 入口、`settings.edit` 保存/上传），位于 Contact页配置之后、其他页面文案之前（页面组顺序：首页配置 → About页配置 → Contact页配置 → News页配置 → 其他页面文案 → FAQ页配置 → 导航管理；菜单总数 18）。
- 页面 `NewsConfig.vue`：无页签栏，4 分组 14 字段——列表页头图与搜索区（列表页头图、头图标题、头图描述、搜索框占位文字、搜索按钮文字，提示实测 1440×471 / 390 高 240）、详情页头图（留空回退列表页头图，提示 300/240）、列表栏目与筛选文案（Recent Posts 标题、Popular Posts 标题、筛选默认项、筛选提交按钮文字）、空状态与 SEO（列表空状态、热点空状态、SEO 标题、SEO 描述）；底部吸底操作条「保存 News 页配置」；只读账号保存/上传禁用并显示只读提示。
- 接口：`GET/PUT /api/admin/page-content/news`，白名单 14 键 `news.page.*` + `seo.news.*`，未知键 400、长度校验；审计 `更新News页配置`，changed>0 入队重建；公开接口含 `news.page.*`；旧 `news.*` 键保留。
- 「其他页面文案」页签 7→6（移除 News 页签）。
- 热点管理：新闻管理列表新增「热点」「热点排序」列（按钮 设为热点/取消热点；排序输入失焦保存，非负整数，负数提示「热点排序必须为非负整数」且不落库）；新闻编辑页新增热点复选框与热点排序输入（提示「值越小越靠前」）；`news.edit` 可改、`news.view` 只读（按钮/输入隐藏，接口 403）。
- 数据：`news.is_hot TINYINT(1) DEFAULT 0`、`news.hot_sort INT DEFAULT 0`（Liquibase `036-news-hot-fields`）；公开新闻接口返回 `isHot/hotSort`。
- 验收：本地 `admin-news-page-test.mjs` 73/73、`news-public-layout-test.mjs` 117/117；线上 `news-page-online-test.mjs` 114/114；截图 `docs/admin-ref/news-config-{1440,390}.png`、`news-list-hot-1440.png`。

## 17.14 后台配置整合（2026-12-31，REQ-51）

- **News 页配置**：分组 4→6（列表页头图与搜索区 / 筛选区 / Recent Posts 列表 / Popular Posts / 详情页头图 / 空状态与 SEO），字段 14 + 6 个板块开关 = 20 可编辑键；每分组标题右侧 checkbox（`news.page.{hero,filter,recent,popular}.visible`、`news.page.detail.{hero,popular}.visible`，默认 `true`、缺省视为开、仅 `true/false`、只读禁用；Popular 组含「列表页显示/详情页显示」；空状态与 SEO 无开关）。前台关闭规则：头图关后保留 `sr-only` H1；筛选行独立隐藏；只显示 Recent 或 Popular 时单栏铺满；详情头图关后面包屑 4 项与正文仍在；详情 Popular 关后正文铺满。
- **首页配置第 1 区块「Header 与询单占位」**：全站生效，4 字段（`global.header.brandText` / `global.header.cta` / `global.header.ctaUrl` / `global.inquiry.contact.ph`）+ 品牌文字样式 4 项（`Size` 10–72、`Color` hex、`Weight` 400/500/700、`Italic` `normal|italic`）；作用 `.brand-text` 与 `.logo-mark`（CSS 变量 `--brand-size/color/weight/style`）；无区块显示开关、无图片；`phone/whatsapp/wechat.ph` 不再展示（DB 保留）。
- **统一颜色控件**：新增 `AdminColorField.vue`（Element Plus `el-color-picker` 0 新增依赖）：色块触发面板（面板底部可输色号并点确定）+ 常显可编辑 hex 输入（支持 `#fff`/无 `#` 自动规范化为 `#RRGGBB`；非法提示不保存；留空=默认）+ 预定义色板 + 恢复默认；替换 HomeContent 文字样式色与普通 color 字段（渐变遮罩等）、RichTextEditor 文字颜色/高亮/单元格背景（compact）、ImageManager 水印颜色、Header 品牌色；全后台无原生 `<input type="color">`。
- **Contact 页配置新增「询单表单：国家/地区」**：`global.inquiry.country.ph`（占位 ≤100 字符）+ `global.inquiry.country.options`（存储仍为多行文本；后台 `CountryListEditor.vue` 于 2026-12-31 修订为**多标签流式自动换行、按内容全量展开（不限高、无内部纵向滚动）**，标签高 30px、文字默认单行完整显示不截断；默认只读纯文本，**双击文字**进入编辑态（输入框随文字自适应宽 + 绿色圆底白色对勾保存按钮 24px/点击热区 30px，回车/点击外部也可保存、Esc 取消，非法保存禁用并提示）；**× 外置在标签右上角外侧**（18px 小圆徽标/点击热区 28px，常显浅灰、悬停红）；⋮⋮ 支持跨行拖动排序并显示插入线；新增输入+添加+计数 n/200；只读隐藏 ×、禁用拖动与双击编辑；留空或全部移除保存=前台回退默认 43 项）；后端校验 ≤200 项/单项 ≤60/重复 400/总长 ≤8000；Contact 表单与悬浮询单下拉共用。
- **FAQ 页配置**：新增第 3 页签「页面文案」（6 字段：`faq.hero.title` / `faq.hero.desc` / `faq.empty` / `faq.breadcrumb.about` / `faq.seo.title` / `faq.seo.description`，各字段可恢复默认 + 独立「保存页面文案」）；独立权限 `faq.page.edit`（显示名「页面文案管理」，ACTION，parent `faq.view`，sort 36，Liquibase `037-faq-page-copy-permission`，授予现持 `faq.manage` 角色 + SUPER_ADMIN/ADMIN）；接口 `GET/PUT /api/admin/faq/page-content`（GET 需 `faq.view`，PUT 需 `faq.page.edit`，未知键/超长 400，审计「更新FAQ页配置」，changed>0 入队重建）；仅 `faq.view` 只读。
- **「其他页面文案」**：页签 6→4（全局文案 / 公司信息 / 产品页文案 / 工厂页文案）；原 FAQ 页签与「Header 与询单占位」页签移除。
- 验收：本地 `admin-news-page-test` 97/97、`news-public-layout-test` 153/153、`admin-home-header-test` 39/39、`admin-color-field-test` 11/11、`contact-page-config-test` 37/37、`admin-faq-page-test` 31/31；回归 menu 36/36、about 101/101、p2 30/30、p3b 21/21、sticky 159/159、req49 30/30、req41 route 81/81、req47 route 84/84、e2e 14/14；线上 `header-faq-contact-online-test` 34/34、`news-page-online-test` 115/115、`route-sweep-online` 72/72、`e2e-l3-online-test` 24/24、`req7-seo-test` 10/10。截图 `docs/admin-ref/home-header-{1440,390}.png`、`faq-page-config-{1440,390}.png`、`contact-page-config-{1440,390}.png`、`news-config-{1440,390}.png`、`docs/ours-ref/req51-online-*`。

## 17.15 Company Environment 页改版（2026-12-31，REQ-52）

- **前台 `/factory`**（`Public/Factory.vue` 重写）：页面结构＝全宽首图（`height:clamp(240px,20.833vw,400px)`、`object-fit:cover`、无叠字）→ 灰底面包屑（#efefef、padding 11px 0、18px/38px、≤1280 16px、首项 #202020/其余 #ff9055、`>` 分隔、容器左对齐）→ 居中 H1（32px/700/48px #212121，margin 30px 0）→ 工厂页类目分组图片（分类标题 h2 20px/700/30px #666 左对齐）→ 页脚；**无底部询盘区**。容器沿用 `--yq-container` 但页面内不设 24px 水平 padding（1920/1440/1024/390 = 1464/1200/1004/382 居中）。图片：PC≥641 双列等宽（gap 20px，奇数最后一张占左列半宽不拉伸）、≤640 单列（gap 20px）；保持原比例 `width:100%;height:auto` 不裁切；caption 仅 alt 不显示；点击灯箱（Esc/前后/遮罩关闭）；草稿/下线类目、无图类目不显示，全空显示 `company.page.empty`；onMounted 实时重拉设置与 `/api/company-page` 数据。
- **后端/迁移**：changeSet `038-company-page-env`（`factory_image` 加 `category_id BIGINT NULL` + 索引；幂等建默认 FACTORY 类目 Manufacturing Facility；幂等将 `type=factory AND show_on_factory=1` 旧图复制为 `factory-env` 页面图，旧行保留）；`CompanyPageController`：公开 `GET /api/company-page`；`GET/PUT /api/admin/page-content/company`（5 键 `company.page.title/breadcrumb.about/empty` + `seo.factory.title/description`，审计「更新Company页配置」）；`GET /api/admin/company-page`；`PUT /api/admin/company-page/hero`（upsert `page-hero/page=factory`，审计「更新Company页首图」）；`POST/PUT/DELETE /api/admin/company-page/images`（校验 FACTORY 类目/站内 URL/caption≤200/sort≥0，强制 `factory-env`，仅删引用行，审计「更新Company页配置：新增/更新/删除页面图」）；均入队重建。`CategoryService` 类型白名单 PRODUCT/NEWS/FACTORY、工厂页类目禁改类型、删除带页面图类目 409；`ImageReferenceServiceImpl` 将 `factory-env` 归 factory 引用（label「Company页图片：caption」）、factory label 改「首页工厂图片」。`PublicSettingController` 公开 3 新键；`SecurityConfig` permit `/api/company-page`。
- **「Company页配置」**（`/admin/page-config/company`，菜单页面组 19 项；`Admin/CompanyConfig.vue`）：首图卡片（预览/上传/图片库/恢复默认/保存首图，建议 1920×400）；页面文案与 SEO 5 字段（各恢复默认 + 吸底保存）；按工厂页类目分组的页面图管理（草稿标签、新增/编辑弹窗：所属类目/排序/上传/图片库/说明；编辑/删除引用；跳转类目管理）；只读禁用、未保存离开确认。
- **类目管理**（`Admin/Categories.vue`）：4 页签（产品类目/新闻类目/工厂页类目/FAQ 类目）；工厂页类目仅名称(≤80)/排序/状态、类型锁定、隐藏无关字段；**FAQ 类目迁入**（复用 `faq_category` 表/接口/权限/下线二次确认/关联问答删除拦截/审计，只迁 UI 不迁表）；支持 `?type=FACTORY|FAQ`；入口与页签按 `category.view`/`faq.view` 显示（仅 faq.view 账号可进仅见 FAQ 类目页签且无写按钮）。
- **FAQ 页配置**（`Admin/Faq.vue`）：移除 FAQ 类别页签（3→2：问答管理/页面文案），保留类别读取用于筛选/新增问答；空状态提示去「类目管理 → FAQ 类目」。
- **首页工厂图片合并**：`ImageManager.vue` 移除工厂图片 tab（4→3：导航 Logo/页面单图/所有图片），移除 factory 弹窗/`showOnFactory` 勾选，所有图片筛选 label「首页工厂图片」，页面单图关联页面增 `factory`（1920×400，与 Company页配置共用）；新增 `Admin/FactoryImageManager.vue` 嵌入 `HomeContent.vue` 工厂展示区块（type=factory 列表/分页 8/页/计数/缩略图/说明/排序/首页展示 checkbox/编辑/删除引用/添加工厂图片弹窗（上传/图片库）），勾选≤4 张并沿用保存本区块写 showOnHome，CRUD 即时保存并保留勾选；按钮按 image.* 权限显示。
- **其他页面文案**（`Settings.vue`）：移除工厂页文案（4→3：全局文案/公司信息/产品页文案）；旧 `factory.*` 键与旧 factory 行保留不再展示/使用。
- 验收：本地 `admin-company-page-test` 71/71、`factory-public-layout-test` 78/78；回归 menu 37/37、about 101/101、news 97/97、faq 32/32、p3b 21/21、req49 30/30、image-pagination 10/10、image-cleanup-batch 19/19、req41 route 81/81、req47 route 84/84、e2e 14/14；线上 `company-page-online-test` 49/49、`news-page-online-test` 115/115、`header-faq-contact-online-test` 34/34、`route-sweep-online` 72/72、`e2e-l3-online-test` 24/24、`req7-seo-test` 10/10。截图 `docs/competitor-ref/company-environment-{1920,1440,390}.png`、`docs/ours-ref/factory-req52-*`、`docs/ours-ref/factory-online-req52-*`、`docs/admin-ref/company-config-*`、`company-categories-*`、`categories-faq-*`、`home-factory-images-*`。

## 17.16 系统设置/菜单配置/类目弹窗统一/列表页文案页签（2027-01-01，REQ-53）

- **系统设置**（`/admin/system`，系统组首项，菜单总数保持 19）：5 页签「Logo配置 / 菜单配置 / 公司信息 / 全局文案 / 系统维护」；新权限 `system.view`（MENU）+ `system.edit`（ACTION，Liquibase `039-system-settings-permissions`，授予 SUPER_ADMIN/ADMIN）；入口对 `system.view` 或 `settings.view` 任一开放；仅 `system.view` 只见 Logo/菜单/系统维护且写接口 403，仅 `settings.view` 只见公司信息/全局文案（旧内容角色不丢入口）；只读隐藏保存操作条。
- **Logo配置**：后台左上角图标（34×34，留空黑底绿点）、登录页图标（留空复用左上角，均空显示 YQ）、后台名称（≤20，默认源钧泉）、副标题（≤30，默认管理后台 v1.0）、favicon（默认 `/favicon.svg`；仅作用后台/登录页/标签页，不影响官网 Logo）；字段键 `admin.brand.logo/name/sub`、`admin.login.logo`、`admin.brand.favicon`；公开 `GET /api/admin-branding`，保存 `PUT /api/admin/system-settings/brand`（`system.edit`，站内图片 URL 校验）；保存后侧栏/登录页即时生效，审计「更新系统Logo配置」。
- **菜单配置**：`admin.menu.config` JSON；5 分组（概览/运营/页面/资源/系统）+ 19 菜单项；可改分组名称/排序、新增分组（≤12）、删除空分组（系统组不可删）、菜单名称/归属分组/排序；不改权限/路由守卫；保存即时更新侧栏与面包屑，支持恢复默认，未知路径/超长/非法 id/排序负等 400；审计「更新菜单配置」；不触发前台重建。品牌/菜单保存按钮位于页面级吸底操作条。
- **文案迁移**：删除「其他页面文案」；全局文案（34 字段）与公司信息（10 字段，隐藏 `company.markets`）→系统设置页签（共享 `PageCopyPanel`，恢复默认/保存/未保存离开确认/只读）；`seo.home.title/description`→首页配置顶部「首页 SEO」独立面板；产品页文案→产品管理顶部二级页签「产品列表 / 列表页文案」（`/admin/products?tab=copy`，仅 `settings.view` 可见，面包屑 运营 › 产品管理 › 列表页文案，23 可见字段沿用原隐藏 UNUSED 规则，保存需 `settings.edit`）。旧 `/admin/settings` 重定向（`tab=home→system?tab=company`、`tab=products→products?tab=copy`、其他→`system?tab=global`）；`/admin/products/page-config`→`products?tab=copy`。
- **类目统一弹窗**：`CategoryEditModal.vue`，4 页签（产品/新闻/工厂页/FAQ 类目）新增/编辑共用宽度/标题/字段顺序/底部「取消/保存」（移除保存草稿/发布/保存并发布/下线按钮）；统一「类别名称」maxlength 160/160/80/120；状态选项 已发布/草稿（新建默认草稿）；已发布→草稿统一「下线确认」二次确认（FAQ 文案与产品类目阻止说明区分）；编辑态类型只读；工厂页/FAQ 仅说明块；产品类目保留归属导航/GEO/参数拖动排序/分类图片；保留删除确认与 FAQ 关联问答删除拦截。
- **产品列表侧栏缩进**：`ProductCatalogSidebar.vue` 树 padding-left 20；组标题 padding-left 34；一级分类 `margin-left:42px; padding:4px 8px; border-left:2px solid transparent`；二级子列表 `margin-left:42px; border-left:1px solid #ececec`，`.is-child` 13px、padding-left 24；1440/390 一级分类文字比组标题右移 18px（≥15），无横向溢出。
- 验收：本地 `admin-system-settings-test` 56/56、`product-page-config-test` 25/25、`category-modal-unify-test` 26/26、`product-catalog-indent-test` 11/11；回归 menu 38/38、company 71/71、about 101/101、news 97/97、faq 32/32、p3b 21/21、sticky 153/153、contact 51/51、route 81/81、e2e 14/14；线上 system 30/30、news 115/115、header-faq-contact 34/34、route-sweep-online 72/72、e2e-l3-online 24/24、req7-seo 10/10。截图 `docs/admin-ref/system-*`、`product-page-config-*`、`category-modal-unified-*`、`docs/ours-ref/products-catalog-indent-*`、`docs/ours-ref/system-online-req53-*`。

