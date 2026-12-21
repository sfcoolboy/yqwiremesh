<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <div>
          <h1>展会管理</h1>
          <p class="sub">管理首页 Exhibitions 区的 4 个展位；每个展位对应 1 条展会新闻，每个展位配置 3–4 张图。</p>
        </div>
        <button class="btn-save" :disabled="saving" @click="save">
          {{ saving ? '保存中...' : '保存展示配置' }}
        </button>
      </div>
    </div>

    <div class="page-body">
      <div class="notice">
        每个展位必须选择一条已发布的展会新闻，并配置 3–4 张竖图。少于 3 条合格展会时，前台整个 Exhibitions 区不会显示。
      </div>

      <div class="layout">
        <div class="slots">
          <section v-for="(slot, index) in slots" :key="index" class="slot-card" :class="{ active: activeIndex === index }">
            <div class="slot-head">
              <button class="slot-index" @click="toggleSlot(index)">标签 {{ index + 1 }}</button>
              <span class="slot-status">{{ slotStatus(slot) }}</span>
              <div class="slot-actions">
                <button :disabled="index === 0" @click="move(index, -1)">上移</button>
                <button :disabled="index === slots.length - 1" @click="move(index, 1)">下移</button>
                <button class="danger" @click="clearSlot(index)">清空</button>
              </div>
            </div>

            <div v-show="activeIndex === index" class="slot-body">
              <label class="field-label">对应新闻</label>
              <select v-model="slot.newsId" class="news-select" @change="activeIndex = index">
                <option :value="null">请选择新闻</option>
                <option v-for="news in newsList" :key="news.id" :value="news.id">
                  {{ news.title }}
                </option>
              </select>

              <div class="image-head">
                <span>首页展示图（{{ slot.images.length }}/4）</span>
                <div class="image-actions">
                  <label class="upload-btn">
                    上传图片
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple @change="onUpload($event, index)" />
                  </label>
                  <button class="picker-btn" @click="openPicker(index)">从图片库选择</button>
                </div>
              </div>

              <p class="hint">建议统一使用 3:4 竖图（如 900×1200）；3 张布局时前台约按 1:1 裁切，主体请居中。</p>

              <div class="image-grid">
                <div v-for="(image, imageIndex) in slot.images" :key="image.url + imageIndex" class="image-item">
                  <img :src="image.url" :alt="image.alt || '首页新闻图'" />
                  <input v-model="image.alt" maxlength="200" placeholder="图片 alt（可选）" />
                  <div class="image-item-foot">
                    <button :disabled="imageIndex === 0" @click="moveImage(index, imageIndex, -1)">←</button>
                    <button :disabled="imageIndex === slot.images.length - 1" @click="moveImage(index, imageIndex, 1)">→</button>
                    <button class="danger" @click="removeImage(index, imageIndex)">删除</button>
                  </div>
                </div>
                <div v-if="!slot.images.length" class="image-empty">尚未添加图片</div>
              </div>
            </div>
          </section>
        </div>

        <aside class="preview-card">
          <h2>前台预览</h2>
          <div class="preview-tabs">
            <button
              v-for="(slot, index) in filledSlots"
              :key="index"
              :class="{ active: previewIndex === index }"
              @click="previewIndex = index"
            >{{ newsTitle(slot.newsId) }}</button>
          </div>
          <div v-if="previewSlot && previewSlot.images.length" class="preview-stage" :class="'count-' + previewSlot.images.length">
            <div v-for="(image, i) in previewSlot.images" :key="i" class="preview-image">
              <img :src="image.url" :alt="image.alt || ''" />
            </div>
          </div>
          <div v-else class="preview-empty">选择新闻并添加图片后显示预览</div>
          <p class="preview-note">{{ previewSlot && previewSlot.images.length === 3 ? '3 张：3 列，单张约 1:1' : '4 张：4 列，单张 3:4' }}</p>
        </aside>
      </div>

      <div v-if="error" class="save-error">{{ error }}</div>
      <div v-if="success" class="save-success">已保存，前台刷新即可看到最新展示。</div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, MAX_IMAGE_UPLOAD_SIZE, IMAGE_SIZE_LIMIT_MESSAGE } from '../../api'
import ImagePicker from '../../components/ImagePicker.vue'

interface SlotImage {
  url: string
  alt: string
}

interface Slot {
  newsId: number | null
  images: SlotImage[]
}

const newsList = ref<any[]>([])
const slots = ref<Slot[]>(Array.from({ length: 4 }, () => ({ newsId: null, images: [] })))
const activeIndex = ref(0)
const previewIndex = ref(0)
const pickerVisible = ref(false)
const pickerIndex = ref(0)
const saving = ref(false)
const error = ref('')
const success = ref(false)

const filledSlots = computed(() => slots.value.filter((slot) => slot.newsId !== null))

const previewSlot = computed(() => filledSlots.value[previewIndex.value] || null)

function newsTitle(id: number | null): string {
  if (id === null) return '未选择'
  return newsList.value.find((news) => Number(news.id) === Number(id))?.title || '未选择'
}

function ensurePreviewIndex() {
  if (previewIndex.value >= filledSlots.value.length) {
    previewIndex.value = Math.max(0, filledSlots.value.length - 1)
  }
}

async function load() {
  try {
    const [news, saved] = await Promise.all([api.news.list(), api.homeNews.adminList()])
    newsList.value = Array.isArray(news) ? news : []
    const next: Slot[] = Array.from({ length: 4 }, () => ({ newsId: null, images: [] }))
    for (let i = 0; i < Math.min(4, Array.isArray(saved) ? saved.length : 0); i++) {
      const item = saved[i]
      next[i] = {
        newsId: item.newsId,
        images: (item.images || []).map((image: any) => ({
          url: image.url,
          alt: image.alt || '',
        })),
      }
    }
    slots.value = next
  } catch (e: any) {
    error.value = e.message || '加载失败'
  }
}

function move(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= slots.value.length) return
  const copy = slots.value.slice()
  const temp = copy[index]
  copy[index] = copy[target]
  copy[target] = temp
  slots.value = copy
  activeIndex.value = target
}

function clearSlot(index: number) {
  slots.value[index] = { newsId: null, images: [] }
  ensurePreviewIndex()
}

function removeImage(slotIndex: number, imageIndex: number) {
  slots.value[slotIndex].images.splice(imageIndex, 1)
}

function moveImage(slotIndex: number, imageIndex: number, delta: number) {
  const images = slots.value[slotIndex].images
  const target = imageIndex + delta
  if (target < 0 || target >= images.length) return
  const temp = images[imageIndex]
  images[imageIndex] = images[target]
  images[target] = temp
}

async function onUpload(event: Event, slotIndex: number) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  const slot = slots.value[slotIndex]
  for (const file of files) {
    if (slot.images.length >= 4) break
    if (file.size > MAX_IMAGE_UPLOAD_SIZE) {
      error.value = IMAGE_SIZE_LIMIT_MESSAGE
      continue
    }
    try {
      const res = await api.upload.image(file, 'news')
      slot.images.push({ url: res.url, alt: '' })
    } catch (e: any) {
      error.value = e.message || '上传失败'
    }
  }
  ensurePreviewIndex()
}

function openPicker(slotIndex: number) {
  pickerIndex.value = slotIndex
  pickerVisible.value = true
}

function onPickImage(url: string) {
  const slot = slots.value[pickerIndex.value]
  if (slot.images.length >= 4) {
    error.value = '每条新闻最多 4 张首页图'
  } else if (!slot.images.some((image) => image.url === url)) {
    slot.images.push({ url, alt: '' })
  }
  pickerVisible.value = false
  ensurePreviewIndex()
}

function toggleSlot(index: number) {
  activeIndex.value = activeIndex.value === index ? -1 : index
}

function slotStatus(slot: Slot) {
  if (slot.newsId === null) return slot.images.length ? `未选新闻 · 已有 ${slot.images.length} 张图` : '未配置'
  const title = newsTitle(slot.newsId)
  const short = title.length > 18 ? title.slice(0, 18) + '…' : title
  return `${short} · ${slot.images.length}/4 张`
}

function validate(): string {
  const selected = slots.value.filter((slot) => slot.newsId !== null)
  if (!selected.length) return '请至少选择 1 条新闻'
  const ids = new Set<number>()
  for (let i = 0; i < slots.value.length; i++) {
    const slot = slots.value[i]
    if (slot.newsId === null) {
      if (slot.images.length) return `标签 ${i + 1} 未选择新闻，但已有图片`
      continue
    }
    if (ids.has(Number(slot.newsId))) return '同一条新闻不能重复配置'
    ids.add(Number(slot.newsId))
    if (slot.images.length < 3 || slot.images.length > 4) {
      return `《${newsTitle(slot.newsId)}》必须配置 3–4 张首页图`
    }
  }
  return ''
}

async function save() {
  error.value = ''
  success.value = false
  const message = validate()
  if (message) {
    error.value = message
    return
  }
  saving.value = true
  try {
    const payload = slots.value
      .filter((slot) => slot.newsId !== null)
      .map((slot) => ({
        newsId: slot.newsId,
        images: slot.images.map((image) => ({ url: image.url, alt: image.alt })),
      }))
    await api.homeNews.save({ slots: payload })
    success.value = true
    await load()
  } catch (e: any) {
    error.value = e.message || '保存失败'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { background: #fff; padding: 20px 24px; border-bottom: 1px solid #eee; }
.header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
.header h1 { font-size: 22px; margin: 0 0 6px; }
.sub { margin: 0; color: #888; font-size: 13px; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 40px; }
.notice { background: #f4f9ff; border: 1px solid #d9ecff; color: #24547a; padding: 12px 14px; font-size: 13px; margin-bottom: 16px; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 20px; align-items: start; }
.slots { display: flex; flex-direction: column; gap: 16px; }
.slot-card { background: #fff; border: 1px solid #e7e7e7; padding: 16px; }
.slot-card.active { border-color: #00a2e9; box-shadow: 0 0 0 1px #00a2e9 inset; }
.slot-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.slot-index { border: 0; background: #002856; color: #fff; padding: 6px 12px; cursor: pointer; font-weight: 600; }
.slot-status { flex: 1; font-size: 12px; color: #888; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.slot-body { margin-top: 4px; }
.slot-actions { display: flex; gap: 6px; }
.slot-actions button, .image-item-foot button, .picker-btn, .upload-btn { border: 1px solid #ccc; background: #fff; padding: 5px 9px; cursor: pointer; font-size: 12px; }
.slot-actions button:disabled, .image-item-foot button:disabled { opacity: .4; cursor: not-allowed; }
.danger { color: #c62828; border-color: #e5b5b5 !important; }
.field-label { display: block; font-size: 12px; color: #777; margin-bottom: 4px; }
.news-select { width: 100%; border: 1px solid #ccc; padding: 9px 10px; font-size: 14px; background: #fff; }
.image-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 16px; font-size: 14px; font-weight: 600; }
.image-actions { display: flex; gap: 6px; }
.upload-btn { position: relative; overflow: hidden; display: inline-block; }
.upload-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.hint { font-size: 12px; color: #999; margin: 6px 0 10px; }
.image-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.image-item { border: 1px solid #eee; background: #fafafa; padding: 6px; }
.image-item img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; background: #eee; }
.image-item input { width: 100%; border: 1px solid #ddd; padding: 6px; font-size: 12px; margin-top: 6px; box-sizing: border-box; }
.image-item-foot { display: flex; gap: 4px; margin-top: 6px; }
.image-item-foot button { flex: 1; padding: 4px; }
.image-empty { grid-column: 1 / -1; border: 1px dashed #ccc; padding: 24px; text-align: center; color: #999; font-size: 13px; }
.preview-card { background: #fff; border: 1px solid #e7e7e7; padding: 16px; position: sticky; top: 16px; }
.preview-card h2 { font-size: 16px; margin: 0 0 12px; }
.preview-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; }
.preview-tabs button { border: 1px solid #ddd; background: #f7f7f7; padding: 5px 7px; font-size: 11px; cursor: pointer; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.preview-tabs button.active { background: #00a2e9; border-color: #00a2e9; color: #fff; }
.preview-stage { display: grid; gap: 6px; }
.preview-stage.count-4 { grid-template-columns: repeat(4, 1fr); }
.preview-stage.count-3 { grid-template-columns: repeat(3, 1fr); }
.preview-image img { width: 100%; height: 100%; object-fit: cover; display: block; background: #eee; }
.preview-stage.count-4 .preview-image { aspect-ratio: 3 / 4; }
.preview-stage.count-3 .preview-image { aspect-ratio: 587 / 580; }
.preview-empty { border: 1px dashed #ccc; padding: 30px 12px; text-align: center; color: #999; font-size: 12px; }
.preview-note { font-size: 12px; color: #888; margin: 8px 0 0; text-align: center; }
.btn-save { background: #00a2e9; color: #fff; border: 0; padding: 9px 18px; cursor: pointer; }
.btn-save:disabled { opacity: .6; }
.save-error { margin-top: 16px; color: #c62828; background: #fff4f4; border: 1px solid #f1caca; padding: 10px 12px; }
.save-success { margin-top: 16px; color: #1a7f37; background: #f2fbf5; border: 1px solid #cdebd6; padding: 10px 12px; }
@media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } .preview-card { position: static; } }
@media (max-width: 700px) { .image-grid { grid-template-columns: repeat(2, 1fr); } .header { flex-direction: column; } }
</style>

