<template>
  <div class="block-images">
    <div class="images-head">
      <div>
        <h3>区块图片</h3>
        <p class="hint">{{ hint }}</p>
      </div>
      <span class="count" :class="{ warn: images.length < min }">{{ images.length }} / {{ max }} 张</span>
    </div>

    <div class="image-actions">
      <label v-if="canCreate" class="btn-add" :class="{ disabled: images.length >= max }">
        + 上传图片
        <input type="file" accept="image/*" :disabled="images.length >= max || uploading" @change="onFileSelect" />
      </label>
      <button v-if="canCreate" class="btn-add" :disabled="images.length >= max || uploading" @click="pickerVisible = true">
        从图片库选择
      </button>
      <span v-if="uploading" class="uploading">处理中...</span>
      <span v-if="images.length >= max" class="limit-tip">已达上限 {{ max }} 张，需先删除再上传</span>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <div class="image-list">
      <div v-for="(img, index) in images" :key="img.id" class="image-row">
        <img :src="img.imageUrl" class="thumb" :alt="img.title || img.caption || '图片'" />
        <div class="meta">
          <div class="meta-title">{{ img.title || img.caption || '未填写标题' }}</div>
          <div class="meta-sub">{{ img.subtitle || img.linkUrl || '—' }}</div>
          <div class="meta-state">{{ img.enabled === false ? '已停用（前台不显示）' : '启用中' }}</div>
        </div>
        <div class="ops">
          <button v-if="canEdit" class="btn-op" :disabled="index === 0" @click="move(index, -1)">上移</button>
          <button v-if="canEdit" class="btn-op" :disabled="index === images.length - 1" @click="move(index, 1)">下移</button>
          <button v-if="canEdit" class="btn-op" @click="openEdit(img)">编辑</button>
          <button v-if="canDelete" class="btn-op danger" @click="deleteTarget = img">删除</button>
        </div>
      </div>
      <div v-if="!images.length" class="empty">还没有图片</div>
    </div>

    <div v-if="modalOpen" class="modal-mask" @click.self="closeEdit">
      <div class="modal">
        <div class="modal-head">
          <h3>{{ editing?.id ? '编辑图片' : '添加图片' }}</h3>
          <button class="x" @click="closeEdit">×</button>
        </div>
        <div class="modal-body">
          <img :src="form.imageUrl" class="preview" alt="预览" />
          <label class="field">
            <span>{{ titleLabel }}</span>
            <input v-model="form.title" type="text" />
          </label>
          <label class="field">
            <span>{{ subtitleLabel }}</span>
            <input v-model="form.subtitle" type="text" />
          </label>
          <label class="field">
            <span>{{ linkLabel }}</span>
            <input v-model="form.linkUrl" type="text" placeholder="/products 或 https://..." />
          </label>
          <label class="field">
            <span>说明文字（可选，部分区块显示在图片下方）</span>
            <input v-model="form.caption" type="text" />
          </label>
          <label class="checkbox-row">
            <input v-model="form.enabled" type="checkbox" />
            <span>前台显示</span>
          </label>
          <p v-if="modalError" class="error">{{ modalError }}</p>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeEdit">取消</button>
          <button class="btn-save" :disabled="saving" @click="saveEdit">{{ saving ? '保存中...' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
    <ConfirmDialog
      :visible="Boolean(deleteTarget)"
      title="删除图片"
      :message="`删除「${deleteTarget?.title || deleteTarget?.caption || '这张图片'}」？删除后前台不再显示。`"
      confirm-text="确认删除"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { api, IMAGE_SIZE_LIMIT_MESSAGE, MAX_IMAGE_UPLOAD_SIZE } from '../../api'
import { hasPermission } from '../../utils/auth'
import ImagePicker from '../../components/ImagePicker.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const props = withDefaults(defineProps<{
  images: any[]
  type: string
  page?: string
  min: number
  max: number
  hint: string
  titleLabel?: string
  subtitleLabel?: string
  linkLabel?: string
}>(), {
  page: 'home',
  titleLabel: '标题',
  subtitleLabel: '副标题',
  linkLabel: '点击跳转链接',
})

const emit = defineEmits<{ (e: 'changed'): void }>()

const canCreate = computed(() => hasPermission('image.create'))
const canEdit = computed(() => hasPermission('image.edit'))
const canDelete = computed(() => hasPermission('image.delete'))

const uploading = ref(false)
const error = ref('')
const pickerVisible = ref(false)
const modalOpen = ref(false)
const editing = ref<any>(null)
const saving = ref(false)
const modalError = ref('')
const deleteTarget = ref<any>(null)
const deleting = ref(false)

type ImageForm = {
  imageUrl: string
  caption: string
  title: string
  subtitle: string
  linkUrl: string
  enabled: boolean
  sort: number
  page: string
  type: string
  showOnFactory: boolean
  showOnHome: boolean
}

const form = ref<ImageForm>({
  imageUrl: '', caption: '', title: '', subtitle: '', linkUrl: '', enabled: true,
  sort: 1, page: 'home', type: '', showOnFactory: false, showOnHome: true,
})

function nextSort(): number {
  const maxSort = props.images.reduce((max, img) => Math.max(max, Number(img.sort) || 0), 0)
  return maxSort + 1
}

async function createImage(imageUrl: string) {
  if (props.images.length >= props.max) {
    error.value = `最多 ${props.max} 张，请先删除再上传`
    return
  }
  await api.factoryImages.create({
    imageUrl,
    caption: '',
    title: '',
    subtitle: '',
    linkUrl: '',
    enabled: true,
    sort: nextSort(),
    page: props.page,
    type: props.type,
    showOnFactory: false,
    showOnHome: true,
  })
  emit('changed')
}

async function onFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  error.value = ''
  if (file.size > MAX_IMAGE_UPLOAD_SIZE) {
    error.value = IMAGE_SIZE_LIMIT_MESSAGE
    return
  }
  uploading.value = true
  try {
    const res = await api.upload.image(file, 'home')
    await createImage(res.url)
  } catch (err: any) {
    error.value = '上传失败：' + err.message
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function onPickImage(url: string) {
  pickerVisible.value = false
  error.value = ''
  try {
    await createImage(url)
  } catch (err: any) {
    error.value = '添加失败：' + err.message
  }
}

function openEdit(img: any) {
  editing.value = img
  modalError.value = ''
  form.value = {
    imageUrl: img.imageUrl ?? '',
    caption: img.caption ?? '',
    title: img.title ?? '',
    subtitle: img.subtitle ?? '',
    linkUrl: img.linkUrl ?? '',
    enabled: img.enabled !== false,
    sort: Number(img.sort) || 1,
    page: img.page ?? props.page,
    type: img.type ?? props.type,
    showOnFactory: img.showOnFactory ?? false,
    showOnHome: img.showOnHome !== false,
  }
  modalOpen.value = true
}

function closeEdit() {
  modalOpen.value = false
  editing.value = null
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  modalError.value = ''
  try {
    await api.factoryImages.update(editing.value.id, form.value)
    modalOpen.value = false
    editing.value = null
    emit('changed')
  } catch (err: any) {
    modalError.value = '保存失败：' + err.message
  } finally {
    saving.value = false
  }
}

async function move(index: number, direction: -1 | 1) {
  const list = [...props.images]
  const target = index + direction
  if (target < 0 || target >= list.length) return
  const current = list[index]
  list[index] = list[target]
  list[target] = current
  error.value = ''
  try {
    for (let i = 0; i < list.length; i++) {
      const img = list[i]
      if (Number(img.sort) !== i + 1) {
        await api.factoryImages.update(img.id, { ...img, sort: i + 1 })
      }
    }
    emit('changed')
  } catch (err: any) {
    error.value = '排序失败：' + err.message
  }
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  error.value = ''
  try {
    await api.factoryImages.delete(deleteTarget.value.id)
    deleteTarget.value = null
    emit('changed')
  } catch (err: any) {
    error.value = '删除失败：' + err.message
  } finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.block-images { background: #fff; border: 1px solid #e6e6e6; border-radius: 6px; padding: 16px; }
.images-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.images-head h3 { margin: 0 0 6px; font-size: 15px; }
.hint { margin: 0; font-size: 12px; color: #888; line-height: 1.6; }
.count { flex: 0 0 auto; font-size: 12px; color: #666; background: #f5f6f8; padding: 4px 10px; border-radius: 12px; }
.count.warn { color: #c0392b; background: #fdecea; }
.image-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
.btn-add { position: relative; display: inline-block; padding: 7px 14px; border: 1px solid #00a2e9; color: #00a2e9; border-radius: 4px; font-size: 13px; cursor: pointer; background: #fff; }
.btn-add.disabled { opacity: .5; cursor: not-allowed; }
.btn-add input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.uploading { font-size: 12px; color: #888; }
.limit-tip { font-size: 12px; color: #c0392b; }
.error { color: #c0392b; font-size: 12px; margin: 6px 0; }
.image-list { display: flex; flex-direction: column; gap: 8px; }
.image-row { display: flex; align-items: center; gap: 12px; border: 1px solid #eee; border-radius: 4px; padding: 8px; }
.thumb { width: 84px; height: 56px; object-fit: cover; border-radius: 4px; background: #f2f4f5; }
.meta { flex: 1; min-width: 0; }
.meta-title { font-size: 13px; color: #333; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta-sub { font-size: 12px; color: #888; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta-state { font-size: 11px; color: #999; margin-top: 2px; }
.ops { display: flex; gap: 6px; flex: 0 0 auto; }
.btn-op { padding: 4px 8px; font-size: 12px; border: 1px solid #dcdcdc; background: #fff; border-radius: 3px; cursor: pointer; }
.btn-op:disabled { opacity: .4; cursor: not-allowed; }
.btn-op.danger { color: #c0392b; border-color: #f0c8c8; }
.empty { text-align: center; color: #999; font-size: 13px; padding: 24px; border: 1px dashed #e0e0e0; border-radius: 4px; }
.modal-mask { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 1200; }
.modal { width: 520px; max-width: 94vw; background: #fff; border-radius: 6px; }
.modal-head { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid #eee; }
.modal-head h3 { margin: 0; font-size: 16px; }
.x { border: 0; background: transparent; font-size: 20px; cursor: pointer; color: #888; }
.modal-body { padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; max-height: 70vh; overflow-y: auto; }
.preview { width: 100%; max-height: 200px; object-fit: contain; background: #f5f6f8; border-radius: 4px; }
.field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #555; }
.field input { padding: 7px 10px; border: 1px solid #dcdcdc; border-radius: 4px; font-size: 13px; }
.checkbox-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #555; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 12px 18px; border-top: 1px solid #eee; }
.btn-cancel { padding: 7px 16px; background: #fff; border: 1px solid #ccc; border-radius: 4px; cursor: pointer; }
.btn-save { padding: 7px 18px; background: #00a2e9; border: 1px solid #00a2e9; color: #fff; border-radius: 4px; cursor: pointer; }
.btn-save:disabled { opacity: .6; cursor: not-allowed; }
</style>
