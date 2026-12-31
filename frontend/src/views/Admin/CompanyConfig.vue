<template>
  <div class="a-page has-action-bar">
    <PageHeader
      title="Company页配置"
      desc="维护 Company Environment（/factory）页首图、页面文字与 SEO、按工厂页类目分组的页面图；类目在「类目管理 → 工厂页类目」维护"
    >
      <StatusTag v-if="!canEdit" tone="neutral">只读账号，无保存权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="saveNotice" class="a-success-text ok" role="status">{{ saveNotice }}</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <!-- 首图 -->
      <section class="a-surface field-group">
        <div class="group-head">
          <h3>首图 Banner</h3>
          <span v-if="heroDirty" class="group-dirty">有未保存修改</span>
        </div>
        <p class="group-desc">全宽展示、无叠加文字；按竞品实测高度：1920→400px、1440→300px、≤1024→240px（铺满裁切）。建议上传 1920×400（宽高比约 24:5）横图，主体居中；留空回退默认图。</p>
        <div class="hero-row">
          <div class="hero-preview">
            <img :src="heroPreview" alt="Company 页首图预览" />
          </div>
          <div class="hero-actions">
            <div class="image-buttons">
              <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || heroUploading }">
                {{ heroUploading ? '上传中…' : '上传首图' }}
                <input type="file" accept="image/*" :disabled="!canEdit || heroUploading" @change="onHeroFileSelect" />
              </label>
              <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canEdit" @click="openPicker('hero')">从图片库选择</button>
              <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetHero">恢复默认</button>
              <button
                type="button"
                class="a-btn a-btn-primary a-btn-sm btn-save-hero"
                :disabled="!canEdit || !heroDirty || heroSaving"
                @click="saveHero"
              >{{ heroSaving ? '保存中…' : '保存首图' }}</button>
            </div>
            <p v-if="heroCurrent" class="hero-current">当前：{{ heroCurrent }}</p>
            <p v-else class="hero-current">当前：默认图（{{ DEFAULT_HERO }}）</p>
          </div>
        </div>
      </section>

      <!-- 页面文字与 SEO -->
      <section class="a-surface field-group">
        <div class="group-head">
          <h3>页面文案与 SEO</h3>
        </div>
        <p class="group-desc">页面标题居中 32px 粗体；面包屑 About Us 文案；空状态文案在无类目图片时显示；SEO 用于页面 title/description。留空时使用默认值。</p>
        <div class="a-form-grid">
          <label v-for="field in COPY_FIELDS" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
            <span class="a-field-label">{{ field.label }}</span>
            <textarea
              v-if="field.type === 'textarea'"
              v-model="forms[field.key]"
              class="a-textarea"
              :rows="field.rows || 2"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <input
              v-else
              v-model="forms[field.key]"
              class="a-input"
              type="text"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
            <button type="button" class="a-btn a-btn-text reset-field" :disabled="!canEdit" @click="resetCopyField(field)">恢复默认</button>
          </label>
        </div>
      </section>

      <!-- 页面图（按类目分组） -->
      <section class="a-surface field-group">
        <div class="group-head">
          <h3>页面图（按工厂页类目分组）</h3>
          <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/categories?type=FACTORY">管理工厂页类目</RouterLink>
        </div>
        <p class="group-desc">前台按类目排序分组展示；每个类目内图片按排序升序，PC 双列 20px 间距、移动端单列；图片保持原比例不裁切；说明文字仅作图片 alt，不在前台显示。删除为删除引用，不删除图片文件。</p>

        <div v-if="!pageCategories.length" class="image-empty">
          <p>暂无工厂页类目。</p>
          <RouterLink class="a-btn a-btn-primary a-btn-sm" to="/admin/categories?type=FACTORY">前往类目管理创建工厂页类目</RouterLink>
        </div>
        <div v-else class="category-list">
          <div v-for="cat in pageCategories" :key="cat.id" class="category-block">
            <div class="category-head">
              <div class="category-title-row">
                <h4>{{ cat.nameEn }}</h4>
                <StatusTag :tone="cat.status === 'PUBLISHED' ? 'ok' : 'neutral'">{{ cat.status === 'PUBLISHED' ? '已发布' : '草稿' }}</StatusTag>
                <span class="category-meta">排序 {{ cat.sort ?? 0 }} · {{ cat.images.length }} 张图片</span>
              </div>
              <button
                type="button"
                class="a-btn a-btn-secondary a-btn-sm btn-add-page-image"
                :disabled="!canEdit"
                @click="openImageModal(cat.id)"
              >新增图片</button>
            </div>
            <div v-if="cat.images.length" class="page-img-grid">
              <article v-for="img in cat.images" :key="img.id" class="page-img-card">
                <div class="page-img-thumb">
                  <img :src="img.imageUrl" :alt="img.caption || cat.nameEn" loading="lazy" />
                </div>
                <div class="page-img-body">
                  <strong class="page-img-caption">{{ img.caption || '（无说明）' }}</strong>
                  <span class="page-img-sort">排序 {{ img.sort ?? 0 }}</span>
                </div>
                <div class="page-img-actions">
                  <button v-if="canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openImageModal(cat.id, img)">编辑</button>
                  <button v-if="canEdit" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDeleteImage(cat, img)">删除引用</button>
                </div>
              </article>
            </div>
            <div v-else class="category-empty">该类目暂无图片；{{ canEdit ? '点击右上角「新增图片」添加。' : '暂无内容。' }}</div>
          </div>
        </div>
      </section>
    </div>

    <!-- 图片弹窗 -->
    <div v-if="modalOpen" class="a-modal-overlay" @click.self="closeImageModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="company-image-modal-title">
        <div class="a-modal-head">
          <h2 id="company-image-modal-title" class="a-modal-title">{{ imageForm.id ? '编辑页面图' : '新增页面图' }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <label class="a-field">
              <span class="a-field-label">所属类目 <span class="req">*</span></span>
              <select v-model.number="imageForm.categoryId" class="a-select" :disabled="!canEdit">
                <option v-for="cat in pageCategories" :key="cat.id" :value="cat.id">{{ cat.nameEn }}{{ cat.status === 'PUBLISHED' ? '' : '（草稿）' }}</option>
              </select>
            </label>
            <label class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="imageForm.sort" class="a-input" type="number" min="0" />
            </label>
            <div class="a-field is-wide">
              <span class="a-field-label">图片 <span class="req">*</span></span>
              <div class="image-buttons">
                <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || imageUploading }">
                  {{ imageUploading ? '上传中…' : '上传图片' }}
                  <input type="file" accept="image/*" :disabled="!canEdit || imageUploading" @change="onImageFileSelect" />
                </label>
                <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="!canEdit" @click="openPicker('image')">从图片库选择</button>
              </div>
              <div v-if="imageForm.imageUrl" class="modal-preview">
                <img :src="imageForm.imageUrl" alt="页面图预览" />
              </div>
              <small class="a-field-hint">建议 2000×1333（3:2）原比例图片，前台不裁切；单张不超过 20MB。</small>
            </div>
            <label class="a-field is-wide">
              <span class="a-field-label">说明（可选，仅作 alt）</span>
              <input v-model="imageForm.caption" class="a-input" type="text" maxlength="200" placeholder="例如 Production Workshop" :disabled="!canEdit" />
            </label>
          </div>
          <p v-if="modalError" class="a-field-error" role="alert">{{ modalError }}</p>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="modalSaving" @click="closeImageModal">取消</button>
          <button type="button" class="a-btn a-btn-primary btn-save-image" :disabled="!canEdit || modalSaving" @click="saveImage">{{ modalSaving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除图片引用"
      :message="deleteMessage"
      confirm-text="删除引用"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="confirmDeleteImage"
    />

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar>
      <RouterLink class="a-btn a-btn-secondary" to="/factory" target="_blank" rel="noopener">查看前台 Company</RouterLink>
      <button type="button" class="a-btn a-btn-secondary" @click="reload">重新加载</button>
      <button
        type="button"
        class="a-btn a-btn-primary btn-save"
        :disabled="!canEdit || saving || !textDirty"
        @click="saveCopy"
      >{{ saving ? '保存中…' : '保存页面文案' }}</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'

interface CompanyCopyField {
  key: string
  label: string
  type?: 'text' | 'textarea'
  rows?: number
  placeholder?: string
  hint?: string
  default: string
}

interface CompanyPageImage {
  id: number
  categoryId: number
  imageUrl: string
  caption: string
  sort: number
}

interface CompanyCategoryGroup {
  id: number
  nameEn: string
  slug?: string
  sort?: number
  status?: string
  images: CompanyPageImage[]
}

const DEFAULT_HERO = '/images/about/about-banner.jpg'
const COPY_DEFAULTS: Record<string, string> = {
  'company.page.title': 'Company Environment',
  'company.page.breadcrumb.about': 'About Us',
  'company.page.empty': 'Company environment photos are being updated. Please check back soon.',
  'seo.factory.title': 'Company Environment | YQ Wire Mesh',
  'seo.factory.description': 'Explore the manufacturing facility and laboratory environment of YQ Wire Mesh.',
}
const COPY_FIELDS: CompanyCopyField[] = [
  { key: 'company.page.title', label: '页面标题', placeholder: 'Company Environment', default: COPY_DEFAULTS['company.page.title'] },
  { key: 'company.page.breadcrumb.about', label: '面包屑：About Us', placeholder: 'About Us', default: COPY_DEFAULTS['company.page.breadcrumb.about'] },
  { key: 'company.page.empty', label: '空状态文案', type: 'textarea', rows: 2, placeholder: COPY_DEFAULTS['company.page.empty'], default: COPY_DEFAULTS['company.page.empty'] },
  { key: 'seo.factory.title', label: 'SEO 标题', placeholder: COPY_DEFAULTS['seo.factory.title'], default: COPY_DEFAULTS['seo.factory.title'] },
  { key: 'seo.factory.description', label: 'SEO 描述', type: 'textarea', rows: 3, placeholder: COPY_DEFAULTS['seo.factory.description'], default: COPY_DEFAULTS['seo.factory.description'] },
]

const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))
const forms = reactive<Record<string, string>>({ ...COPY_DEFAULTS })
const snapshot = ref('')
const pageCategories = ref<CompanyCategoryGroup[]>([])
const heroCurrent = ref('')
const heroFormUrl = ref('')
const heroSnapshot = ref('')
const heroUploading = ref(false)
const heroSaving = ref(false)
const saving = ref(false)
const loadError = ref('')
const saveError = ref('')
const saveNotice = ref('')

const modalOpen = ref(false)
const modalSaving = ref(false)
const modalError = ref('')
const imageUploading = ref(false)
const imageForm = reactive<{ id: number | null; categoryId: number | null; imageUrl: string; caption: string; sort: number }>({
  id: null, categoryId: null, imageUrl: '', caption: '', sort: 0,
})
const pickerVisible = ref(false)
const pickerTarget = ref<'hero' | 'image'>('hero')
const deleteTarget = ref<{ cat: CompanyCategoryGroup; img: CompanyPageImage } | null>(null)
const deleting = ref(false)
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

const heroPreview = computed(() => heroFormUrl.value || DEFAULT_HERO)
const heroDirty = computed(() => heroFormUrl.value !== heroSnapshot.value)
const textDirty = computed(() => snapshot.value !== '' && copySnapshot() !== snapshot.value)

function copySnapshot(): string {
  return JSON.stringify(COPY_FIELDS.map((field) => [field.key, forms[field.key] ?? '']))
}

function applyCopy(data: Record<string, string>): void {
  for (const field of COPY_FIELDS) {
    const value = data[field.key]
    forms[field.key] = value !== undefined && value.trim() ? value : (COPY_DEFAULTS[field.key] ?? '')
  }
  snapshot.value = copySnapshot()
}

function mapCategories(cats: any[]): CompanyCategoryGroup[] {
  return cats.map((cat: any) => ({
    id: Number(cat.id),
    nameEn: cat.nameEn || '',
    slug: cat.slug || '',
    sort: Number(cat.sort ?? 0),
    status: cat.status || 'PUBLISHED',
    images: (Array.isArray(cat.images) ? cat.images : []).map((img: any) => ({
      id: Number(img.id),
      categoryId: Number(img.categoryId ?? cat.id),
      imageUrl: img.imageUrl || '',
      caption: img.caption || '',
      sort: Number(img.sort ?? 0),
    })),
  }))
}

function applyPageData(data: any): void {
  const config = (data?.config || {}) as Record<string, string>
  applyCopy(config)
  const heroUrl = typeof data?.hero?.imageUrl === 'string' ? data.hero.imageUrl.trim() : ''
  heroCurrent.value = heroUrl
  heroFormUrl.value = heroUrl
  heroSnapshot.value = heroUrl
  const cats = Array.isArray(data?.categories) ? data.categories : []
  pageCategories.value = mapCategories(cats)
}

async function reload(): Promise<void> {
  loadError.value = ''
  saveError.value = ''
  saveNotice.value = ''
  try {
    const data = await api.companyPage.adminGet()
    applyPageData(data || {})
  } catch (err: unknown) {
    loadError.value = '加载失败：' + (err instanceof Error ? err.message : String(err))
  }
}

function resetCopyField(field: CompanyCopyField): void {
  if (!canEdit.value) return
  forms[field.key] = COPY_DEFAULTS[field.key] ?? ''
}

async function saveCopy(): Promise<void> {
  if (!canEdit.value || saving.value) return
  saving.value = true
  saveError.value = ''
  saveNotice.value = ''
  try {
    const payload: Record<string, string> = {}
    for (const field of COPY_FIELDS) payload[field.key] = forms[field.key] ?? ''
    const saved = (await api.companyPage.saveConfig(payload)) as Record<string, string> | null
    applyCopy(saved || payload)
    saveNotice.value = '页面文案已保存，网站将在约 2-10 分钟内自动更新'
  } catch (err: unknown) {
    saveError.value = '保存失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    saving.value = false
  }
}

async function onHeroFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  heroUploading.value = true
  saveError.value = ''
  try {
    const res = await api.upload.image(file, 'background')
    if (res && typeof res.url === 'string') heroFormUrl.value = res.url
  } catch (err: unknown) {
    saveError.value = '首图上传失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    heroUploading.value = false
  }
}

function resetHero(): void {
  if (!canEdit.value) return
  heroFormUrl.value = ''
}

async function saveHero(): Promise<void> {
  if (!canEdit.value || heroSaving.value) return
  heroSaving.value = true
  saveError.value = ''
  saveNotice.value = ''
  try {
    const saved = (await api.companyPage.saveHero(heroFormUrl.value)) as { imageUrl?: string }
    heroCurrent.value = (saved?.imageUrl || heroFormUrl.value || '').trim()
    heroFormUrl.value = heroCurrent.value
    heroSnapshot.value = heroCurrent.value
    saveNotice.value = '首图已保存，网站将在约 2-10 分钟内自动更新'
  } catch (err: unknown) {
    saveError.value = '保存首图失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    heroSaving.value = false
  }
}

function openImageModal(categoryId: number, img?: CompanyPageImage): void {
  if (!canEdit.value) return
  modalError.value = ''
  if (img) {
    imageForm.id = img.id
    imageForm.categoryId = img.categoryId ?? categoryId
    imageForm.imageUrl = img.imageUrl
    imageForm.caption = img.caption
    imageForm.sort = img.sort ?? 0
  } else {
    imageForm.id = null
    imageForm.categoryId = categoryId
    imageForm.imageUrl = ''
    imageForm.caption = ''
    imageForm.sort = nextSort(categoryId)
  }
  modalOpen.value = true
}

function nextSort(categoryId: number): number {
  const cat = pageCategories.value.find((c) => c.id === categoryId)
  if (!cat || !cat.images.length) return 1
  return Math.max(...cat.images.map((i) => Number(i.sort || 0))) + 1
}

function closeImageModal(): void {
  if (modalSaving.value) return
  modalOpen.value = false
  modalError.value = ''
}

async function onImageFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  imageUploading.value = true
  modalError.value = ''
  try {
    const res = await api.upload.image(file, 'factory')
    if (res && typeof res.url === 'string') imageForm.imageUrl = res.url
  } catch (err: unknown) {
    modalError.value = '图片上传失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    imageUploading.value = false
  }
}

async function saveImage(): Promise<void> {
  if (!canEdit.value || modalSaving.value) return
  modalError.value = ''
  if (!imageForm.categoryId) { modalError.value = '请选择所属类目'; return }
  if (!imageForm.imageUrl.trim()) { modalError.value = '请上传或选择图片'; return }
  if ((imageForm.caption || '').length > 200) { modalError.value = '图片说明不能超过 200 个字符'; return }
  const sort = Number(imageForm.sort)
  if (!Number.isInteger(sort) || sort < 0) { modalError.value = '排序必须是非负整数'; return }
  modalSaving.value = true
  try {
    const payload = {
      categoryId: imageForm.categoryId,
      imageUrl: imageForm.imageUrl.trim(),
      caption: (imageForm.caption || '').trim(),
      sort,
    }
    if (imageForm.id) await api.companyPage.updateImage(imageForm.id, payload)
    else await api.companyPage.createImage(payload)
    modalOpen.value = false
    saveNotice.value = '页面图已保存，网站将在约 2-10 分钟内自动更新'
    await reloadDataOnly()
  } catch (err: unknown) {
    modalError.value = '保存失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    modalSaving.value = false
  }
}

async function reloadDataOnly(): Promise<void> {
  try {
    const data = await api.companyPage.adminGet()
    const cats = Array.isArray((data as any)?.categories) ? (data as any).categories : []
    pageCategories.value = mapCategories(cats)
  } catch (err: unknown) {
    loadError.value = '加载失败：' + (err instanceof Error ? err.message : String(err))
  }
}

function requestDeleteImage(cat: CompanyCategoryGroup, img: CompanyPageImage): void {
  if (!canEdit.value) return
  deleteTarget.value = { cat, img }
}

const deleteMessage = computed(() => {
  const target = deleteTarget.value
  if (!target) return ''
  return `确定删除「${target.cat.nameEn}」下的页面图「${target.img.caption || target.img.imageUrl}」的引用吗？只删除引用记录，不删除上传的图片文件。`
})

async function confirmDeleteImage(): Promise<void> {
  const target = deleteTarget.value
  if (!target || deleting.value) return
  deleting.value = true
  saveError.value = ''
  try {
    await api.companyPage.deleteImage(target.img.id)
    deleteTarget.value = null
    saveNotice.value = '页面图引用已删除，网站将在约 2-10 分钟内自动更新'
    await reloadDataOnly()
  } catch (err: unknown) {
    saveError.value = '删除失败：' + (err instanceof Error ? err.message : String(err))
  } finally {
    deleting.value = false
  }
}

function openPicker(target: 'hero' | 'image'): void {
  if (!canEdit.value) return
  pickerTarget.value = target
  pickerVisible.value = true
}

function onPickImage(url: string): void {
  pickerVisible.value = false
  if (!url) return
  if (pickerTarget.value === 'hero') heroFormUrl.value = url
  else imageForm.imageUrl = url
}

const anyDirty = computed(() => heroDirty.value || textDirty.value)

function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}

function confirmLeave(): void {
  leaveVisible.value = false
  const target = pendingLeave.value
  pendingLeave.value = null
  snapshot.value = copySnapshot()
  heroSnapshot.value = heroFormUrl.value
  if (target) router.push(target)
}

onBeforeRouteLeave((to) => {
  if (!anyDirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})

function beforeUnload(event: BeforeUnloadEvent): void {
  if (!anyDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  reload()
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<style scoped>
.field-group { padding: 20px; }
.group-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.group-dirty { color: var(--red-text, #e0443b); font-size: 12px; }
.group-desc { margin: 4px 0 14px; color: var(--ink-muted, #596368); font-size: 12.5px; line-height: 1.55; }
.hero-row { display: flex; gap: 18px; align-items: flex-start; }
.hero-preview { width: 360px; flex: 0 0 360px; aspect-ratio: 24 / 5; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; background: #eef3f7; }
.hero-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-actions { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.image-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
.hero-current { margin: 0; color: var(--ink-muted); font-size: 12px; word-break: break-all; }
.reset-field { margin-top: 6px; }
.category-list { display: flex; flex-direction: column; gap: 18px; }
.category-block { border: 1px solid var(--line); border-radius: var(--r-sm); padding: 14px; background: var(--surface-solid); }
.category-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.category-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.category-title-row h4 { margin: 0; font-size: 13.5px; }
.category-meta { color: var(--ink-muted); font-size: 12px; }
.category-empty { padding: 18px; text-align: center; color: var(--ink-muted); font-size: 12.5px; border: 1px dashed var(--line-strong); border-radius: var(--r-xs); }
.page-img-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.page-img-card { border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; background: #fff; display: flex; flex-direction: column; }
.page-img-thumb { aspect-ratio: 3 / 2; background: #eef3f7; overflow: hidden; }
.page-img-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.page-img-body { padding: 8px 10px 4px; display: flex; flex-direction: column; gap: 2px; }
.page-img-caption { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.page-img-sort { font-size: 11.5px; color: var(--ink-muted); }
.page-img-actions { display: flex; gap: 6px; padding: 6px 10px 10px; }
.image-empty { padding: 24px; text-align: center; color: var(--ink-muted); font-size: 12.5px; border: 1px dashed var(--line-strong); border-radius: var(--r-sm); display: flex; flex-direction: column; gap: 12px; align-items: center; }
.modal-preview { width: 220px; aspect-ratio: 3 / 2; margin: 6px 0; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; background: #eef3f7; }
.modal-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
@media (max-width: 1100px) {
  .page-img-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 800px) {
  .hero-row { flex-direction: column; }
  .hero-preview { width: 100%; flex-basis: auto; }
}
</style>
