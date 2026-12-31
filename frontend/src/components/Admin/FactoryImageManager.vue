<template>
  <section class="factory-manager a-surface field-group">
    <div class="fm-head">
      <div>
        <h3>首页工厂展示图片（最多 4 张）</h3>
        <p class="group-desc">仅用于首页「工厂展示」区块（前台满宽 4 列）；勾选后点右下角「保存本区块」生效。Company Environment 页面图片请在「Company页配置」中按类目维护。</p>
      </div>
      <button
        v-if="canCreate"
        type="button"
        class="a-btn a-btn-secondary a-btn-sm btn-add-factory-image"
        :disabled="uploading"
        @click="openModal()"
      >添加工厂图片</button>
    </div>

    <p v-if="notice" class="a-success-text ok" role="status">{{ notice }}</p>
    <p v-if="localError" class="a-error-text" role="alert">{{ localError }}</p>

    <div v-if="images.length" class="fm-grid">
      <article v-for="img in paged" :key="img.id" class="fm-card">
        <div class="fm-thumb">
          <img v-if="img.imageUrl" :src="img.imageUrl" alt="" loading="lazy" />
          <span v-else class="fm-empty-thumb">未上传</span>
        </div>
        <div class="fm-body">
          <label class="fm-select" :class="{ disabled: !canSelect || (!isSelected(img.id) && selected.length >= 4) }">
            <input
              type="checkbox"
              :checked="isSelected(img.id)"
              :disabled="!canSelect || (!isSelected(img.id) && selected.length >= 4)"
              @change="toggleSelect(img.id, $event)"
            />
            <span>首页展示</span>
          </label>
          <strong class="fm-title">{{ img.caption || img.title || '（无说明）' }}</strong>
          <span class="fm-sort">排序 {{ img.sort ?? 0 }}</span>
        </div>
        <div class="fm-actions">
          <button v-if="canEditImage" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openModal(img)">编辑</button>
          <button v-if="canDeleteImage" type="button" class="a-btn a-btn-danger a-btn-sm" @click="deleteTarget = img">删除引用</button>
        </div>
      </article>
    </div>
    <div v-else class="a-empty-inline">暂无工厂图片；{{ canCreate ? '点击右上角「添加工厂图片」上传。' : '暂无可展示的图片。' }}</div>

    <Pagination v-if="pages > 1" :page="page" :pages="pages" :total="images.length" @prev="prevPage" @next="nextPage" />

    <p class="factory-count" :class="{ warn: selected.length > 4 }">
      已选 {{ selected.length }} / 4 张（未选 {{ Math.max(0, images.length - selected.length) }} 张）
    </p>
    <p v-if="selected.length > 4" class="a-error-text">
      当前已选超过 4 张，请先取消勾选到 4 张以内再保存（首页只展示前 4 张）。
    </p>

    <div v-if="modalOpen" class="fm-modal-overlay" @click.self="closeModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="fm-modal-title">
        <div class="a-modal-head">
          <h2 id="fm-modal-title" class="a-modal-title">{{ form.id ? '编辑工厂图片' : '添加工厂图片' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <div class="a-field is-wide">
              <span class="a-field-label">图片 <span class="req">*</span></span>
              <div class="image-buttons">
                <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: uploading }">
                  {{ uploading ? '上传中…' : '上传图片' }}
                  <input type="file" accept="image/*" :disabled="uploading" @change="onFileSelect" />
                </label>
                <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="pickerVisible = true">从图片库选择</button>
              </div>
              <div v-if="form.imageUrl" class="fm-preview">
                <img :src="form.imageUrl" alt="工厂图片预览" />
              </div>
              <small class="a-field-hint">建议 4:3（560×420）横向图片，单张不超过 20MB。</small>
            </div>
            <label class="a-field">
              <span class="a-field-label">说明文字（可选）</span>
              <input v-model="form.caption" class="a-input" type="text" maxlength="120" placeholder="如 Production Workshop" />
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="form.sort" class="a-input" type="number" min="0" />
            </label>
          </div>
          <p v-if="modalError" class="a-error-text" role="alert">{{ modalError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="closeModal">取消</button>
          <button type="button" class="a-btn a-btn-primary btn-save-factory-image" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除工厂图片引用"
      :message="deleteMessage"
      confirm-text="删除引用"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ImagePicker from '../ImagePicker.vue'
import ConfirmDialog from '../ConfirmDialog.vue'
import Pagination from './Pagination.vue'

const props = defineProps<{
  images: any[]
  selected: number[]
  canSelect: boolean
}>()
const emit = defineEmits<{
  (e: 'update:selected', value: number[]): void
  (e: 'reload'): void
}>()

const PAGE_SIZE = 8
const page = ref(1)
const pages = computed(() => Math.max(1, Math.ceil(props.images.length / PAGE_SIZE)))
const paged = computed(() => props.images.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
watch(() => props.images.length, () => {
  if (page.value > pages.value) page.value = pages.value
})

const canCreate = computed(() => hasPermission('image.create'))
const canEditImage = computed(() => hasPermission('image.edit'))
const canDeleteImage = computed(() => hasPermission('image.delete'))

const notice = ref('')
const localError = ref('')
const uploading = ref(false)
const saving = ref(false)
const deleting = ref(false)
const pickerVisible = ref(false)
const deleteTarget = ref<any>(null)
const modalOpen = ref(false)
const modalError = ref('')
const form = reactive<{ id: number | null; imageUrl: string; caption: string; sort: number }>({
  id: null, imageUrl: '', caption: '', sort: 0,
})

function notify(text: string): void {
  notice.value = text
  window.setTimeout(() => { if (notice.value === text) notice.value = '' }, 3000)
}

function isSelected(id: number): boolean {
  return props.selected.includes(id)
}

function toggleSelect(id: number, event: Event): void {
  if (!props.canSelect) {
    (event.target as HTMLInputElement).checked = isSelected(id)
    return
  }
  const checked = (event.target as HTMLInputElement).checked
  if (checked) {
    if (props.selected.includes(id)) return
    if (props.selected.length >= 4) {
      (event.target as HTMLInputElement).checked = false
      localError.value = '首页最多展示 4 张工厂图片，请先取消一张'
      return
    }
    emit('update:selected', [...props.selected, id])
  } else {
    emit('update:selected', props.selected.filter((item) => item !== id))
  }
}

function prevPage(): void { if (page.value > 1) page.value-- }
function nextPage(): void { if (page.value < pages.value) page.value++ }

function openModal(img?: any): void {
  modalError.value = ''
  localError.value = ''
  if (img) {
    form.id = img.id
    form.imageUrl = img.imageUrl || ''
    form.caption = img.caption || ''
    form.sort = Number(img.sort ?? 0)
  } else {
    form.id = null
    form.imageUrl = ''
    form.caption = ''
    form.sort = props.images.length ? Math.max(...props.images.map((i: any) => Number(i.sort || 0))) + 1 : 1
  }
  modalOpen.value = true
}

function closeModal(): void {
  if (saving.value) return
  modalOpen.value = false
  modalError.value = ''
}

async function onFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file) return
  uploading.value = true
  modalError.value = ''
  try {
    const res = await api.upload.image(file, 'factory')
    if (res && typeof res.url === 'string') form.imageUrl = res.url
  } catch (err: unknown) {
    modalError.value = '上传失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    uploading.value = false
  }
}

function onPickImage(url: string): void {
  pickerVisible.value = false
  if (url) form.imageUrl = url
}

async function save(): Promise<void> {
  if (saving.value) return
  modalError.value = ''
  if (!form.imageUrl.trim()) { modalError.value = '请上传或选择图片'; return }
  if ((form.caption || '').length > 120) { modalError.value = '说明文字不能超过 120 个字符'; return }
  const sort = Number(form.sort)
  if (!Number.isInteger(sort) || sort < 0) { modalError.value = '排序必须是非负整数'; return }
  saving.value = true
  try {
    const payload: Record<string, unknown> = {
      imageUrl: form.imageUrl.trim(),
      caption: (form.caption || '').trim(),
      sort,
      type: 'factory',
    }
    if (form.id) {
      const existing = props.images.find((img: any) => img.id === form.id) || {}
      await api.factoryImages.update(form.id, { ...existing, ...payload })
      notify('工厂图片已更新，网站将在约 2-10 分钟内自动更新')
    } else {
      await api.factoryImages.create({
        ...payload,
        title: '',
        subtitle: '',
        linkUrl: '',
        page: 'home',
        enabled: true,
        showOnFactory: false,
        showOnHome: false,
        deleted: false,
      })
      notify('工厂图片已添加，网站将在约 2-10 分钟内自动更新')
    }
    modalOpen.value = false
    emit('reload')
  } catch (err: unknown) {
    modalError.value = '保存失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    saving.value = false
  }
}

const deleteMessage = computed(() => {
  const img = deleteTarget.value
  if (!img) return ''
  return `确定删除工厂图片「${img.caption || img.title || img.imageUrl || '未命名'}」的引用吗？只删除引用记录，不删除上传的图片文件；如该图正在首页展示，删除后首页将不再展示。`
})

async function confirmDelete(): Promise<void> {
  const img = deleteTarget.value
  if (!img || deleting.value) return
  deleting.value = true
  localError.value = ''
  try {
    await api.factoryImages.delete(img.id)
    deleteTarget.value = null
    notify('工厂图片引用已删除，网站将在约 2-10 分钟内自动更新')
    emit('reload')
  } catch (err: unknown) {
    localError.value = '删除失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.factory-manager { padding: 18px; }
.fm-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.fm-head h3 { margin: 0 0 4px; font-size: 14px; }
.group-desc { margin: 0 0 12px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.fm-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.fm-card { border: 1px solid var(--line); border-radius: var(--r-sm); overflow: hidden; background: #fff; display: flex; flex-direction: column; }
.fm-thumb { aspect-ratio: 4 / 3; background: #eef3f7; overflow: hidden; }
.fm-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fm-empty-thumb { display: flex; width: 100%; height: 100%; align-items: center; justify-content: center; color: var(--ink-muted); font-size: 12px; }
.fm-body { padding: 8px 10px 4px; display: flex; flex-direction: column; gap: 4px; }
.fm-select { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--ink); cursor: pointer; }
.fm-select.disabled { opacity: .55; cursor: not-allowed; }
.fm-select input { accent-color: var(--blue); }
.fm-title { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm-sort { font-size: 11.5px; color: var(--ink-muted); }
.fm-actions { display: flex; gap: 6px; padding: 6px 10px 10px; }
.factory-count { margin: 10px 0 0; font-size: 12.5px; color: var(--ink-muted); }
.factory-count.warn { color: var(--red-text); }
.fm-modal-overlay { position: fixed; inset: 0; z-index: 200; background: rgba(16, 24, 40, .42); display: flex; align-items: center; justify-content: center; padding: 20px; }
.fm-preview { width: 220px; aspect-ratio: 4 / 3; margin: 6px 0; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; background: #eef3f7; }
.fm-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.image-buttons { display: flex; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
@media (max-width: 1100px) {
  .fm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
