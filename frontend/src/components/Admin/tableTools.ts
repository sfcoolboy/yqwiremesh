import type { Editor } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import type { ResolvedPos } from '@tiptap/pm/model'
import { CellSelection, TableMap, cellAround } from '@tiptap/pm/tables'

export type TableBackgroundScope = 'cell' | 'row' | 'column' | 'table'

export const TABLE_SCOPE_LABELS: { value: TableBackgroundScope; label: string }[] = [
  { value: 'cell', label: '单元格' },
  { value: 'row', label: '整行' },
  { value: 'column', label: '整列' },
  { value: 'table', label: '整表' }
]

export const TABLE_CELL_COLORS = [
  { label: '白', value: '#FFFFFF' },
  { label: '浅灰', value: '#F5F7FA' },
  { label: '品牌浅蓝', value: '#E5F6FD' },
  { label: '浅黄', value: '#FFF3BF' },
  { label: '浅绿', value: '#E6F4EA' },
  { label: '浅橙', value: '#FDEBDD' },
  { label: '浅红', value: '#FDE8E8' }
]

const HEX_COLOR = /^#[0-9a-f]{6}$/i

export interface Rect {
  left: number
  right: number
  top: number
  bottom: number
}

function findTable($pos: ResolvedPos): { node: PMNode; pos: number } | null {
  for (let depth = $pos.depth; depth >= 0; depth -= 1) {
    const node = $pos.node(depth)
    if (node.type.spec.tableRole === 'table') {
      return { node, pos: depth > 0 ? $pos.before(depth) : 0 }
    }
  }
  return null
}

export function isInTable(editor: Editor | null | undefined): boolean {
  if (!editor) return false
  return Boolean(findTable(editor.state.selection.$anchor))
}

function scopeRect(scope: TableBackgroundScope, base: Rect, map: TableMap): Rect {
  if (scope === 'row') return { left: 0, right: map.width, top: base.top, bottom: base.bottom }
  if (scope === 'column') return { left: base.left, right: base.right, top: 0, bottom: map.height }
  if (scope === 'table') return { left: 0, right: map.width, top: 0, bottom: map.height }
  return base
}

function selectionRect(editor: Editor, map: TableMap, offset: number, scope: TableBackgroundScope): Rect | null {
  const { selection } = editor.state
  if (selection instanceof CellSelection) {
    const rect = map.rectBetween(selection.$anchorCell.pos - offset, selection.$headCell.pos - offset)
    return scopeRect(scope, rect, map)
  }
  const $cell = cellAround(selection.$anchor)
  if (!$cell) return null
  const base = map.findCell($cell.pos - offset)
  return scopeRect(scope, base, map)
}

export function applyTableBackground(editor: Editor, scope: TableBackgroundScope, color: string | null): boolean {
  if (color !== null && !HEX_COLOR.test(color)) return false
  const table = findTable(editor.state.selection.$anchor)
  if (!table) return false
  const map = TableMap.get(table.node)
  const offset = table.pos + 1
  const rect = selectionRect(editor, map, offset, scope)
  if (!rect) return false
  const tr = editor.state.tr
  for (const cellPos of map.cellsInRect(rect)) {
    const node = editor.state.doc.nodeAt(offset + cellPos)
    if (!node) continue
    tr.setNodeMarkup(offset + cellPos, undefined, { ...node.attrs, backgroundColor: color })
  }
  if (!tr.docChanged) return false
  editor.view.dispatch(tr)
  return true
}

function cellRowPos(editor: Editor, offset: number, cellPos: number): number {
  const $cell = editor.state.doc.resolve(offset + cellPos)
  for (let depth = $cell.depth; depth >= 0; depth -= 1) {
    if ($cell.node(depth).type.name === 'tableRow') return $cell.before(depth)
  }
  return -1
}

export function selectedRowRects(editor: Editor): { map: TableMap; offset: number; rows: number[] } | null {
  const table = findTable(editor.state.selection.$anchor)
  if (!table) return null
  const map = TableMap.get(table.node)
  const offset = table.pos + 1
  const rect = selectionRect(editor, map, offset, 'row')
  if (!rect) return null
  const rows: number[] = []
  for (let row = rect.top; row < rect.bottom; row += 1) rows.push(row)
  return { map, offset, rows }
}

export function setRowHeight(editor: Editor, height: number): boolean {
  const clamped = Math.min(800, Math.max(24, Math.round(height / 2) * 2))
  const info = selectedRowRects(editor)
  if (!info) return false
  const tr = editor.state.tr
  const done = new Set<number>()
  for (const row of info.rows) {
    const cells = info.map.cellsInRect({ left: 0, right: info.map.width, top: row, bottom: row + 1 })
    if (!cells.length) continue
    const rowPos = cellRowPos(editor, info.offset, cells[0])
    if (rowPos < 0 || done.has(rowPos)) continue
    done.add(rowPos)
    const node = editor.state.doc.nodeAt(rowPos)
    if (!node) continue
    tr.setNodeMarkup(rowPos, undefined, { ...node.attrs, rowHeight: clamped })
  }
  if (!tr.docChanged) return false
  editor.view.dispatch(tr)
  return true
}

export function resetColumnWidths(editor: Editor): boolean {
  const table = findTable(editor.state.selection.$anchor)
  if (!table) return false
  const map = TableMap.get(table.node)
  const offset = table.pos + 1
  const tr = editor.state.tr
  for (const cellPos of map.cellsInRect({ left: 0, right: map.width, top: 0, bottom: map.height })) {
    const node = editor.state.doc.nodeAt(offset + cellPos)
    if (!node) continue
    tr.setNodeMarkup(offset + cellPos, undefined, { ...node.attrs, colwidth: null })
  }
  if (!tr.docChanged) return false
  editor.view.dispatch(tr)
  return true
}

export function selectWholeTable(editor: Editor): boolean {
  const table = findTable(editor.state.selection.$anchor)
  if (!table) return false
  const map = TableMap.get(table.node)
  const offset = table.pos + 1
  const first = map.positionAt(0, 0, table.node)
  const last = map.positionAt(map.height - 1, map.width - 1, table.node)
  const selection = CellSelection.create(editor.state.doc, offset + first, offset + last)
  editor.view.dispatch(editor.state.tr.setSelection(selection))
  return true
}

export function activeCellBackground(editor: Editor | null | undefined): string {
  if (!editor) return ''
  return String(editor.getAttributes('tableCell').backgroundColor || editor.getAttributes('tableHeader').backgroundColor || '')
}






