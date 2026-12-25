<template>
  <div class="rte-shell" :class="{ 'is-fullscreen': fullscreen, 'is-source': sourceMode }" :style="{ '--rte-min-height': minHeight + 'px' }" tabindex="-1" @keydown.esc="fullscreen = false">
    <div v-if="!sourceMode" class="rte-toolbar" @mousedown="onToolbarMouseDown">
      <div class="rte-group">
        <select class="rte-select" :value="state.heading" aria-label="段落格式" @change="setHeading">
          <option value="p">正文</option>
          <option value="1">标题 1</option>
          <option value="2">标题 2</option>
          <option value="3">标题 3</option>
          <option value="4">标题 4</option>
        </select>
        <select class="rte-select rte-size-select" :value="state.fontSize" aria-label="字号" title="字号（默认 16px）" @change="setFontSizeValue">
          <option value="">默认 16</option>
          <option v-for="size in FONT_SIZES" :key="size" :value="size + 'px'">{{ size }}</option>
        </select>
      </div>
      <div class="rte-group">
        <button type="button" class="rte-btn" :class="{ active: state.bold }" title="加粗" aria-label="加粗" @click="run((e) => e.chain().focus().toggleBold().run())"><b>B</b></button>
        <button type="button" class="rte-btn" :class="{ active: state.italic }" title="斜体" aria-label="斜体" @click="run((e) => e.chain().focus().toggleItalic().run())"><i>I</i></button>
        <button type="button" class="rte-btn" :class="{ active: state.underline }" title="下划线" aria-label="下划线" @click="run((e) => e.chain().focus().toggleUnderline().run())"><u>U</u></button>
        <button type="button" class="rte-btn" :class="{ active: state.strike }" title="删除线" aria-label="删除线" @click="run((e) => e.chain().focus().toggleStrike().run())"><s>S</s></button>
      </div>
      <div class="rte-group">
        <label class="rte-color" title="文字颜色">
          <span>A</span>
          <input type="color" :value="state.color || '#29364E'" @input="setColor" />
        </label>
        <label class="rte-color rte-highlight" title="背景高亮">
          <span>▰</span>
          <input type="color" :value="state.highlight || '#FFF3BF'" @input="setHighlight" />
        </label>
      </div>
      <div class="rte-group">
        <button type="button" class="rte-btn" :class="{ active: state.align === 'left' }" title="左对齐" aria-label="左对齐" @click="setAlign('left')">左</button>
        <button type="button" class="rte-btn" :class="{ active: state.align === 'center' }" title="居中" aria-label="居中" @click="setAlign('center')">中</button>
        <button type="button" class="rte-btn" :class="{ active: state.align === 'right' }" title="右对齐" aria-label="右对齐" @click="setAlign('right')">右</button>
        <button type="button" class="rte-btn" :class="{ active: state.align === 'justify' }" title="两端对齐" aria-label="两端对齐" @click="setAlign('justify')">两端</button>
      </div>
      <div class="rte-group">
        <button type="button" class="rte-btn" :class="{ active: state.bulletList }" title="无序列表" aria-label="无序列表" @click="run((e) => e.chain().focus().toggleBulletList().run())">• 列表</button>
        <button type="button" class="rte-btn" :class="{ active: state.orderedList }" title="有序列表" aria-label="有序列表" @click="run((e) => e.chain().focus().toggleOrderedList().run())">1. 列表</button>
        <button type="button" class="rte-btn" :class="{ active: state.blockquote }" title="引用" aria-label="引用" @click="run((e) => e.chain().focus().toggleBlockquote().run())">引用</button>
        <button type="button" class="rte-btn" :class="{ active: state.codeBlock }" title="代码块" aria-label="代码块" @click="run((e) => e.chain().focus().toggleCodeBlock().run())">代码</button>
        <button type="button" class="rte-btn" title="分割线" aria-label="分割线" @click="run((e) => e.chain().focus().setHorizontalRule().run())">—</button>
      </div>
      <div class="rte-group">
        <button type="button" class="rte-btn" :class="{ active: state.link }" title="链接" aria-label="链接" @click="openLink">链接</button>
        <button v-if="enableImage" type="button" class="rte-btn" title="插入图片" aria-label="插入图片" @click="$emit('image')">图片</button>
        <button type="button" class="rte-btn" :class="{ active: tableOpen }" title="表格" aria-label="表格" @click="tableOpen = !tableOpen">表格</button>
      </div>
      <div class="rte-group rte-group-end">
        <button type="button" class="rte-btn" :disabled="!state.canUndo" title="撤销" aria-label="撤销" @click="run((e) => e.chain().focus().undo().run())">↶</button>
        <button type="button" class="rte-btn" :disabled="!state.canRedo" title="重做" aria-label="重做" @click="run((e) => e.chain().focus().redo().run())">↷</button>
        <button type="button" class="rte-btn" title="清除格式" aria-label="清除格式" @click="run((e) => e.chain().focus().unsetAllMarks().unsetFontSize().clearNodes().run())">清格式</button>
        <button type="button" class="rte-btn" :class="{ active: sourceMode }" title="HTML 源码" aria-label="HTML 源码" @click="toggleSource">源码</button>
        <button type="button" class="rte-btn" :class="{ active: fullscreen }" :title="fullscreen ? '退出全屏' : '全屏'" :aria-label="fullscreen ? '退出全屏' : '全屏'" @click="fullscreen = !fullscreen">{{ fullscreen ? '退出全屏' : '全屏' }}</button>
      </div>
    </div>

    <div v-if="linkOpen" class="rte-link-popover">
      <input v-model="linkUrl" class="a-input" placeholder="https://..." @keyup.enter="applyLink" />
      <button type="button" class="a-btn a-btn-primary a-btn-sm" @click="applyLink">应用</button>
      <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="removeLink">移除</button>
      <button type="button" class="rte-icon-btn" aria-label="关闭" @click="linkOpen = false">×</button>
    </div>

    <div v-if="tableOpen" class="rte-table-panel">
      <div class="rte-table-section">
        <span class="rte-table-title">表格</span>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())">插入 3×3</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().addRowBefore().run())">上方加行</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().addRowAfter().run())">下方加行</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().addColumnBefore().run())">左侧加列</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().addColumnAfter().run())">右侧加列</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().deleteRow().run())">删除行</button>
        <button type="button" class="rte-btn" @click="run((e) => e.chain().focus().deleteColumn().run())">删除列</button>
        <button type="button" class="rte-btn danger" @click="run((e) => e.chain().focus().deleteTable().run())">删除表格</button>
      </div>

      <div class="rte-table-section">
        <span class="rte-table-title">选区</span>
        <button type="button" class="rte-btn" :disabled="!state.inTable" @click="runCommand(selectWholeTable)">全选表格</button>
        <button type="button" class="rte-btn" :disabled="!state.canMerge" @click="run((e) => e.chain().focus().mergeCells().run())">合并单元格</button>
        <button type="button" class="rte-btn" :disabled="!state.canSplit" @click="run((e) => e.chain().focus().splitCell().run())">拆分单元格</button>
      </div>

      <div class="rte-table-section">
        <span class="rte-table-title">行高</span>
        <input v-model.number="rowHeightInput" class="a-input rte-row-height" type="number" min="24" max="800" step="2" aria-label="行高" />
        <span class="rte-unit">px</span>
        <button type="button" class="rte-btn" :disabled="!state.inTable" @click="applyRowHeight">应用行高</button>
        <span class="rte-table-hint">也可拖动行的下边界</span>
      </div>

      <div class="rte-table-section">
        <span class="rte-table-title">列宽</span>
        <button type="button" class="rte-btn" :disabled="!state.inTable" @click="runCommand(resetColumnWidths)">重置列宽</button>
        <span class="rte-table-hint">拖动列边界可调宽</span>
      </div>

      <div class="rte-table-section">
        <span class="rte-table-title">背景</span>
        <button
          v-for="color in TABLE_CELL_COLORS"
          :key="color.value"
          type="button"
          class="rte-swatch"
          :class="{ selected: state.cellBackground.toLowerCase() === color.value.toLowerCase() }"
          :style="{ background: color.value }"
          :title="color.label + ' ' + color.value"
          :aria-label="color.label"
          :disabled="!state.inTable"
          @click="applyBackground(color.value)"
        />
        <input type="color" class="rte-swatch-picker" :value="cellColor" aria-label="自定义背景色" :disabled="!state.inTable" @input="onCellColorInput" />
        <select v-model="backgroundScope" class="rte-select" aria-label="背景作用范围" :disabled="!state.inTable">
          <option v-for="scope in TABLE_SCOPE_LABELS" :key="scope.value" :value="scope.value">{{ scope.label }}</option>
        </select>
        <button type="button" class="rte-btn" :disabled="!state.inTable" @click="applyBackground(cellColor)">填充</button>
        <button type="button" class="rte-btn" :disabled="!state.inTable" @click="clearBackground">清除</button>
      </div>
    </div>

    <div
      v-if="contextMenu.show"
      class="rte-context-menu"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
      role="menu"
    >
      <button type="button" role="menuitem" :disabled="!state.canMerge" @click="contextAction('merge')">合并单元格</button>
      <button type="button" role="menuitem" :disabled="!state.canSplit" @click="contextAction('split')">拆分单元格</button>
      <button type="button" role="menuitem" @click="contextAction('row-background')">整行填充背景</button>
      <button type="button" role="menuitem" @click="contextAction('column-background')">整列填充背景</button>
      <button type="button" role="menuitem" @click="contextAction('table-background')">整表填充背景</button>
      <button type="button" role="menuitem" @click="contextAction('clear-background')">清除背景</button>
      <button type="button" role="menuitem" @click="contextAction('delete-row')">删除当前行</button>
      <button type="button" role="menuitem" @click="contextAction('delete-column')">删除当前列</button>
      <button type="button" role="menuitem" class="danger" @click="contextAction('delete-table')">删除表格</button>
    </div>

    <div v-if="sourceMode" class="rte-source">
      <div class="rte-source-head">
        <strong>HTML 源码</strong>
        <span>仅后台编辑；保存后前台按正文安全渲染。</span>
      </div>
      <textarea v-model="sourceHtml" spellcheck="false" />
      <div class="rte-source-actions">
        <button type="button" class="a-btn a-btn-primary a-btn-sm" @click="applySource">应用源码</button>
        <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="sourceMode = false">返回可视化</button>
      </div>
    </div>

    <EditorContent v-else class="rte-content" :editor="editor" />
    <div class="rte-foot">
      <span>{{ charCount }} 字符</span>
      <span v-if="maxLength">上限 {{ maxLength }} 字符</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle, FontSize } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import {
  TABLE_CELL_COLORS,
  TABLE_SCOPE_LABELS,
  activeCellBackground,
  applyTableBackground,
  isInTable,
  resetColumnWidths,
  selectWholeTable,
  setRowHeight,
  type TableBackgroundScope
} from './tableTools'

const props = withDefaults(defineProps<{
  modelValue: string
  placeholder?: string
  maxLength?: number
  minHeight?: number
  enableImage?: boolean
}>(), {
  placeholder: '请输入正文…',
  maxLength: 0,
  minHeight: 480,
  enableImage: true,
})
const emit = defineEmits<{
  'update:modelValue': [value: string]
  image: []
}>()

const fullscreen = ref(false)
const sourceMode = ref(false)
const sourceHtml = ref('')
const linkOpen = ref(false)
const linkUrl = ref('')
const tableOpen = ref(false)
const tick = ref(0)
const backgroundScope = ref<TableBackgroundScope>('cell')
const cellColor = ref('#E5F6FD')
const rowHeightInput = ref(48)
const contextMenu = ref({ show: false, x: 0, y: 0 })

function sumWidths(widths: number[]): number {
  return widths.reduce((total, item) => total + item, 0)
}

function parseCellWidth(element: HTMLElement, fallback?: (dom: HTMLElement) => number[] | null): number[] | null {
  const data = element.getAttribute('data-colwidth')
  if (data) {
    const widths = data.split(',').map((item) => Number.parseInt(item, 10))
    if (widths.length && widths.every((item) => Number.isFinite(item) && item >= 0)) return widths
  }
  const width = element.getAttribute('width')
  if (width) {
    const parsed = Number.parseInt(width, 10)
    if (Number.isFinite(parsed) && parsed > 0) return [parsed]
  }
  return fallback ? fallback(element) : null
}

function cellAttributes(parent: Record<string, unknown>) {
  const parentColwidth = (parent.colwidth || {}) as { parseHTML?: (dom: HTMLElement) => number[] | null }
  return {
    ...parent,
    colwidth: {
      ...parentColwidth,
      parseHTML: (element: HTMLElement) => parseCellWidth(element, parentColwidth.parseHTML),
      renderHTML: (attributes: { colwidth?: number[] | null }) => {
        if (!Array.isArray(attributes.colwidth) || !attributes.colwidth.length) return {}
        return {
          'data-colwidth': attributes.colwidth.join(','),
          width: String(sumWidths(attributes.colwidth))
        }
      }
    },
    backgroundColor: {
      default: null,
      parseHTML: (element: HTMLElement) => element.style.backgroundColor || null,
      renderHTML: (attributes: { backgroundColor?: string | null }) =>
        attributes.backgroundColor ? { style: `background-color: ${attributes.backgroundColor}` } : {}
    }
  }
}

const StyledTableCell = TableCell.extend({
  addAttributes() {
    return cellAttributes((this.parent?.() || {}) as Record<string, unknown>)
  }
})

const StyledTableHeader = TableHeader.extend({
  addAttributes() {
    return cellAttributes((this.parent?.() || {}) as Record<string, unknown>)
  }
})

const StyledTableRow = TableRow.extend({
  addAttributes() {
    return {
      ...(this.parent?.() || {}),
      rowHeight: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const match = /^(\d{1,4})px$/.exec(element.style.height || '')
          return match ? Number(match[1]) : null
        },
        renderHTML: (attributes: { rowHeight?: number | null }) =>
          attributes.rowHeight ? { style: `height: ${attributes.rowHeight}px` } : {}
      }
    }
  }
})

const ROW_EDGE = 5

function rowInfoAt(view: EditorView, event: MouseEvent): { pos: number; height: number } | null {
  const target = event.target as HTMLElement | null
  const row = target?.closest('tr')
  if (!row) return null
  const rect = row.getBoundingClientRect()
  if (Math.abs(event.clientY - rect.bottom) > ROW_EDGE) return null
  const domPos = view.posAtDOM(row, 0)
  const $pos = view.state.doc.resolve(domPos)
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    if ($pos.node(depth).type.name === 'tableRow') {
      return { pos: $pos.before(depth), height: rect.height }
    }
  }
  return null
}

const RowResize = Extension.create({
  name: 'rowResize',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            mousemove: (view, event) => {
              view.dom.style.cursor = rowInfoAt(view, event as MouseEvent) ? 'row-resize' : ''
              return false
            },
            mousedown: (view, event) => {
              const info = rowInfoAt(view, event as MouseEvent)
              if (!info) return false
              event.preventDefault()
              const startY = (event as MouseEvent).clientY
              const startHeight = info.height
              const onMove = (moveEvent: MouseEvent) => {
                const node = view.state.doc.nodeAt(info.pos)
                if (!node) return
                const next = Math.min(800, Math.max(24, Math.round((startHeight + moveEvent.clientY - startY) / 2) * 2))
                if (node.attrs.rowHeight === next) return
                view.dispatch(view.state.tr.setNodeMarkup(info.pos, undefined, { ...node.attrs, rowHeight: next }))
              }
              const onUp = () => {
                window.removeEventListener('mousemove', onMove)
                window.removeEventListener('mouseup', onUp)
                document.body.style.userSelect = ''
              }
              window.addEventListener('mousemove', onMove)
              window.addEventListener('mouseup', onUp)
              document.body.style.userSelect = 'none'
              return true
            }
          }
        }
      })
    ]
  }
})

const editor = useEditor({
  content: props.modelValue || '<p></p>',
  extensions: [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true },
    }),
    Image.configure({ allowBase64: false }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TextStyle,
    FontSize,
    Color,
    Highlight.configure({ multicolor: true }),
    Table.configure({ resizable: true, handleWidth: 6, cellMinWidth: 60, lastColumnResizable: false, allowTableNodeSelection: true }),
    StyledTableRow,
    StyledTableHeader,
    StyledTableCell,
    RowResize,
    Placeholder.configure({ placeholder: props.placeholder }),
    CharacterCount.configure({ limit: props.maxLength || undefined }),
  ],
  editorProps: {
    attributes: { class: 'rte-prosemirror' },
    handleDOMEvents: {
      mousedown: () => {
        if (tableOpen.value) tableOpen.value = false
        if (contextMenu.value.show) contextMenu.value.show = false
        return false
      },
      contextmenu: (view, event) => {
        const target = event.target as HTMLElement | null
        if (!target?.closest('table')) return false
        event.preventDefault()
        const host = view.dom.closest('.rte-shell') as HTMLElement | null
        const hostRect = host?.getBoundingClientRect()
        contextMenu.value = {
          show: true,
          x: event.clientX - (hostRect?.left || 0),
          y: event.clientY - (hostRect?.top || 0)
        }
        return true
      }
    }
  },
  onUpdate: ({ editor: current }) => emit('update:modelValue', current.getHTML()),
  onTransaction: () => { tick.value++ },
})

const state = computed(() => {
  tick.value
  const current = editor.value
  return {
    bold: current?.isActive('bold') ?? false,
    italic: current?.isActive('italic') ?? false,
    underline: current?.isActive('underline') ?? false,
    strike: current?.isActive('strike') ?? false,
    bulletList: current?.isActive('bulletList') ?? false,
    orderedList: current?.isActive('orderedList') ?? false,
    blockquote: current?.isActive('blockquote') ?? false,
    codeBlock: current?.isActive('codeBlock') ?? false,
    link: current?.isActive('link') ?? false,
    heading: current?.isActive('heading') ? String(current.getAttributes('heading').level) : 'p',
    align: current?.getAttributes('paragraph').textAlign || (current?.isActive('heading') ? current.getAttributes('heading').textAlign : '') || '',
    color: current?.getAttributes('textStyle').color || '',
    fontSize: current?.getAttributes('textStyle').fontSize || '',
    highlight: current?.getAttributes('highlight').color || '',
    inTable: isInTable(current),
    canMerge: current?.can().mergeCells() ?? false,
    canSplit: current?.can().splitCell() ?? false,
    cellBackground: activeCellBackground(current),
    canUndo: current?.can().undo() ?? false,
    canRedo: current?.can().redo() ?? false,
  }
})

const charCount = computed(() => {
  tick.value
  return editor.value?.storage.characterCount?.characters?.() ?? 0
})

function onToolbarMouseDown(event: MouseEvent) {
  if ((event.target as HTMLElement).closest('button')) event.preventDefault()
}

function run(action: (current: NonNullable<typeof editor.value>) => void) {
  if (editor.value) action(editor.value)
}

function setHeading(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (!editor.value) return
  if (value === 'p') editor.value.chain().focus().setParagraph().run()
  else editor.value.chain().focus().toggleHeading({ level: Number(value) as 1 | 2 | 3 | 4 }).run()
}

function setAlign(align: 'left' | 'center' | 'right' | 'justify') {
  editor.value?.chain().focus().setTextAlign(align).run()
}

function runCommand(action: (current: NonNullable<typeof editor.value>) => boolean) {
  if (editor.value) action(editor.value)
}

function onCellColorInput(event: Event) {
  cellColor.value = (event.target as HTMLInputElement).value
}

function closeContextMenu() {
  contextMenu.value.show = false
}

function applyBackground(color: string) {
  if (!editor.value) return
  applyTableBackground(editor.value, backgroundScope.value, color)
  closeContextMenu()
}

function clearBackground() {
  if (!editor.value) return
  applyTableBackground(editor.value, backgroundScope.value, null)
  closeContextMenu()
}

function applyRowHeight() {
  if (!editor.value) return
  const height = Number(rowHeightInput.value)
  if (!Number.isFinite(height)) return
  setRowHeight(editor.value, height)
}

function contextAction(action: string) {
  const current = editor.value
  if (!current) return
  if (action === 'merge') current.chain().focus().mergeCells().run()
  else if (action === 'split') current.chain().focus().splitCell().run()
  else if (action === 'row-background') applyTableBackground(current, 'row', cellColor.value)
  else if (action === 'column-background') applyTableBackground(current, 'column', cellColor.value)
  else if (action === 'table-background') applyTableBackground(current, 'table', cellColor.value)
  else if (action === 'clear-background') applyTableBackground(current, 'cell', null)
  else if (action === 'delete-row') current.chain().focus().deleteRow().run()
  else if (action === 'delete-column') current.chain().focus().deleteColumn().run()
  else if (action === 'delete-table') current.chain().focus().deleteTable().run()
  closeContextMenu()
}

function onDocumentMouseDown(event: MouseEvent) {
  if (!contextMenu.value.show) return
  if ((event.target as HTMLElement | null)?.closest('.rte-context-menu')) return
  closeContextMenu()
}

if (typeof window !== 'undefined') window.addEventListener('mousedown', onDocumentMouseDown)
onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('mousedown', onDocumentMouseDown)
})

const FONT_SIZES = Array.from({ length: 29 }, (_, index) => 12 + index)

function setFontSizeValue(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  const current = editor.value
  if (!current) return
  if (!value) {
    current.chain().focus().unsetFontSize().run()
    return
  }
  const size = Number.parseInt(value, 10)
  if (!Number.isFinite(size) || size < 12 || size > 40) return
  current.chain().focus().setFontSize(`${size}px`).run()
}

function onColorInput(event: Event) {
  return (event.target as HTMLInputElement).value
}

function setColor(event: Event) {
  editor.value?.chain().focus().setColor(onColorInput(event)).run()
}

function setHighlight(event: Event) {
  editor.value?.chain().focus().toggleHighlight({ color: onColorInput(event) }).run()
}

function openLink() {
  linkUrl.value = editor.value?.getAttributes('link').href || ''
  linkOpen.value = true
}

function applyLink() {
  const href = linkUrl.value.trim()
  if (!href) {
    removeLink()
    return
  }
  const url = /^(https?:\/\/|mailto:|tel:)/i.test(href) ? href : 'https://' + href
  editor.value?.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  linkOpen.value = false
}

function removeLink() {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
}

function toggleSource() {
  sourceMode.value = !sourceMode.value
  if (sourceMode.value) sourceHtml.value = editor.value?.getHTML() || ''
  else applySource()
}

function applySource() {
  editor.value?.commands.setContent(sourceHtml.value || '<p></p>', { emitUpdate: true })
  sourceMode.value = false
}

function insertImage(url: string) {
  editor.value?.chain().focus().setImage({ src: url }).run()
}

defineExpose({ insertImage })

watch(
  () => props.modelValue,
  (value) => {
    if (!editor.value) return
    if (value !== editor.value.getHTML()) {
      editor.value.commands.setContent(value || '<p></p>', { emitUpdate: false })
    }
  },
)
</script>

<style scoped>
.rte-shell { position: relative; border: 1px solid var(--line-strong); border-radius: var(--r-sm); background: #fff; overflow: hidden; }
.rte-toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 8px 10px; border-bottom: 1px solid var(--line); background: rgba(251,252,252,.96); backdrop-filter: blur(8px); }
.rte-group { display: flex; align-items: center; gap: 2px; padding-right: 6px; margin-right: 2px; border-right: 1px solid var(--line); }
.rte-group:last-child { border-right: 0; }
.rte-group-end { margin-left: auto; }
.rte-btn, .rte-select { height: 30px; border: 1px solid transparent; border-radius: var(--r-xs); background: transparent; color: var(--ink-muted); font-size: 12px; cursor: pointer; }
.rte-btn { min-width: 28px; padding: 0 7px; }
.rte-select { padding: 0 22px 0 8px; border-color: var(--line-strong); background: var(--input-bg); color: var(--ink); }
.rte-size-select { min-width: 86px; }
.rte-btn:hover, .rte-btn.active { border-color: var(--line-strong); background: var(--blue-soft); color: var(--blue); }
.rte-btn:disabled { opacity: .35; cursor: not-allowed; }
.rte-color { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 30px; cursor: pointer; color: var(--ink); font-size: 13px; }
.rte-color input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.rte-highlight { border-left: 2px solid var(--line); }
.rte-content { min-height: var(--rte-min-height, 480px); max-height: none; overflow-y: auto; }
.rte-shell :deep(.rte-prosemirror) { min-height: var(--rte-min-height, 480px); padding: 22px 24px; outline: none; font-size: 16px; line-height: 1.75; color: var(--ink); }
.rte-shell :deep(.rte-prosemirror p) { margin: 0 0 12px; }
.rte-shell :deep(.rte-prosemirror h1) { font-size: 32px; font-weight: 700; line-height: 1.3; margin: 20px 0 12px; }
.rte-shell :deep(.rte-prosemirror h2) { font-size: 24px; font-weight: 700; line-height: 1.35; margin: 18px 0 10px; }
.rte-shell :deep(.rte-prosemirror h3) { font-size: 18px; font-weight: 700; line-height: 1.4; margin: 16px 0 8px; }
.rte-shell :deep(.rte-prosemirror h4) { font-size: 16px; font-weight: 700; line-height: 1.45; margin: 14px 0 8px; }
.rte-shell :deep(.rte-prosemirror ul), .rte-shell :deep(.rte-prosemirror ol) { padding-left: 24px; margin: 0 0 12px; }
.rte-shell :deep(.rte-prosemirror blockquote) { margin: 12px 0; padding: 8px 14px; border-left: 3px solid var(--blue); background: var(--blue-soft); color: var(--ink-muted); }
.rte-shell :deep(.rte-prosemirror code) { padding: 1px 5px; border-radius: 4px; background: var(--groove-bg); font-family: var(--font-mono); font-size: .92em; }
.rte-shell :deep(.rte-prosemirror pre) { padding: 14px; border-radius: var(--r-xs); background: #18202a; color: #e8eef4; overflow-x: auto; }
.rte-shell :deep(.rte-prosemirror pre code) { background: transparent; color: inherit; padding: 0; }
.rte-shell :deep(.rte-prosemirror a) { color: var(--blue); text-decoration: underline; }
.rte-shell :deep(.rte-prosemirror img) { display: block; max-width: 100%; height: auto; margin: 14px 0; border-radius: var(--r-xs); }
.rte-shell :deep(.rte-prosemirror table) { width: 100%; border-collapse: collapse; margin: 14px 0; }
.rte-shell :deep(.rte-prosemirror th), .rte-shell :deep(.rte-prosemirror td) { min-width: 60px; padding: 8px 10px; border: 1px solid var(--line-strong); vertical-align: top; position: relative; }
.rte-shell :deep(.rte-prosemirror th) { background: var(--hover-bg); font-weight: 650; }
.rte-shell :deep(.rte-prosemirror td p), .rte-shell :deep(.rte-prosemirror th p) { margin: 0; }
.rte-shell :deep(.rte-prosemirror .selectedCell::after) { content: ''; position: absolute; inset: 0; background: rgba(35, 109, 233, .12); pointer-events: none; }
.rte-shell :deep(.rte-prosemirror .column-resize-handle) { position: absolute; top: 0; bottom: -2px; width: 3px; background: var(--blue); pointer-events: none; }
.rte-shell :deep(.rte-prosemirror .tableWrapper) { overflow-x: auto; }
.rte-shell :deep(.rte-prosemirror .is-empty::before) { content: attr(data-placeholder); float: left; height: 0; color: var(--ink-faint); pointer-events: none; }
.rte-foot { display: flex; justify-content: space-between; gap: 12px; padding: 7px 12px; border-top: 1px solid var(--line); font-size: 11px; color: var(--ink-faint); }
.rte-link-popover { position: absolute; z-index: 5; top: 48px; left: 10px; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; max-width: calc(100% - 20px); padding: 8px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: var(--surface-solid); box-shadow: var(--e2); }
.rte-link-popover .a-input { width: 280px; }
.rte-table-panel { display: grid; gap: 8px; margin: 8px 10px 10px; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: var(--surface-solid); box-shadow: var(--e1); }
.rte-table-section { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.rte-table-title { min-width: 40px; font-size: 11.5px; color: var(--ink-muted); }
.rte-table-hint { font-size: 11px; color: var(--ink-faint); }
.rte-unit { font-size: 11.5px; color: var(--ink-muted); }
.rte-row-height { width: 76px; height: 30px; padding: 0 8px; }
.rte-swatch { width: 22px; height: 22px; padding: 0; border: 1px solid var(--line-strong); border-radius: 4px; cursor: pointer; }
.rte-swatch.selected { outline: 2px solid var(--blue); outline-offset: 1px; }
.rte-swatch:disabled { opacity: .45; cursor: not-allowed; }
.rte-swatch-picker { width: 30px; height: 26px; padding: 0; border: 1px solid var(--line-strong); border-radius: 4px; background: var(--input-bg); cursor: pointer; }
.rte-context-menu { position: absolute; z-index: 6; display: grid; min-width: 150px; padding: 5px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: var(--surface-solid); box-shadow: var(--e2); }
.rte-context-menu button { height: 28px; padding: 0 10px; border: 0; border-radius: var(--r-xs); background: transparent; color: var(--ink); font-size: 12.5px; text-align: left; cursor: pointer; }
.rte-context-menu button:hover { background: var(--hover-bg); }
.rte-context-menu button:disabled { color: var(--ink-faint); cursor: not-allowed; background: transparent; }
.rte-context-menu button.danger { color: var(--danger, #d33); }
.rte-icon-btn { width: 24px; height: 24px; border: 0; background: transparent; color: var(--ink-soft); font-size: 18px; cursor: pointer; }
.rte-source { padding: 14px 16px; }
.rte-source-head { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 10px; font-size: 12px; color: var(--ink-muted); }
.rte-source textarea { width: 100%; min-height: 420px; box-sizing: border-box; padding: 14px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: #18202a; color: #e8eef4; font-family: var(--font-mono); font-size: 12.5px; line-height: 1.6; }
.rte-source-actions { display: flex; gap: 8px; margin-top: 10px; }
.rte-shell.is-fullscreen { position: fixed; inset: 12px; z-index: 2000; display: flex; flex-direction: column; box-shadow: 0 30px 80px rgba(0,0,0,.28); }
.rte-shell.is-fullscreen .rte-content, .rte-shell.is-fullscreen .rte-source { flex: 1; min-height: 0; overflow-y: auto; }
.rte-shell.is-fullscreen :deep(.rte-prosemirror) { min-height: calc(100vh - 180px); }
@media (max-width: 700px) {
  .rte-toolbar { gap: 2px; padding: 7px 8px; }
  .rte-group { padding-right: 3px; }
  .rte-group-end { margin-left: 0; }
  .rte-content, .rte-shell :deep(.rte-prosemirror) { min-height: min(var(--rte-min-height, 480px), 380px); }
  .rte-link-popover { top: 84px; }
  .rte-link-popover .a-input { width: 100%; flex: 1 1 100%; }
  .rte-table-panel { gap: 6px; margin: 6px 8px 8px; }
}
</style>




