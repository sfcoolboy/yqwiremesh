<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>导航管理</h1>
        <div class="header-actions">
          <button v-if="canManage" class="btn-add" @click="openMenuForm()">+ 新增一级导航</button>
          <button v-if="canManage" class="btn-param" @click="openGroupForm()">+ 新增导航分组</button>
        </div>
      </div>
      <div class="tabs">
        <button :class="{ active: tab === 'menu' }" @click="tab = 'menu'">导航结构</button>
        <button :class="{ active: tab === 'group' }" @click="tab = 'group'">导航分组</button>
      </div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="empty">加载中...</div>
      <template v-else>
        <div v-if="tab === 'menu'" class="list menu-list">
          <div v-for="menu in menus" :key="menu.id" class="menu-block">
            <div class="row">
              <span class="drag-dot">≡</span>
              <span class="name">{{ menu.label }}</span>
              <span class="badge" :class="{ group: menu.itemType === 'GROUP' }">{{ menu.itemType === 'GROUP' ? '产品分组' : '普通链接' }}</span>
              <span class="meta">{{ menu.itemType === 'GROUP' ? (menu.groupSlug || menu.groupName || '-') : menu.linkUrl }}</span>
              <span class="meta">排序 {{ menu.sort }}</span>
              <span :class="['status-badge', menu.status === 'DRAFT' ? 'draft' : 'published']">{{ menu.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
              <button v-if="canManage && menu.itemType === 'LINK'" class="btn-edit" @click="openMenuForm(undefined, menu)">+ 子项</button>
              <button v-if="canManage" class="btn-edit" @click="openMenuForm(menu)">编辑</button>
              <button v-if="canManage" class="btn-del" @click="removeMenu(menu)">删除</button>
            </div>
            <div v-if="menu.children && menu.children.length" class="children">
              <div v-for="child in menu.children" :key="child.id" class="row child-row">
                <span class="name">{{ child.label }}</span>
                <span class="meta">{{ child.linkUrl }}</span>
                <span class="meta">排序 {{ child.sort }}</span>
                <span :class="['status-badge', child.status === 'DRAFT' ? 'draft' : 'published']">{{ child.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
                <button v-if="canManage" class="btn-edit" @click="openMenuForm(child, menu)">编辑</button>
                <button v-if="canManage" class="btn-del" @click="removeMenu(child)">删除</button>
              </div>
            </div>
          </div>
          <div v-if="!menus.length" class="empty">暂无导航，请先新增一级导航</div>
        </div>

        <div v-else class="list group-list">
          <div v-for="group in groups" :key="group.id" class="row">
            <span class="name">{{ group.name }}</span>
            <span class="meta">/{{ group.slug }}</span>
            <span class="meta">排序 {{ group.sort }}</span>
            <span class="meta group-desc">{{ group.description }}</span>
            <span :class="['status-badge', group.status === 'DRAFT' ? 'draft' : 'published']">{{ group.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
            <button v-if="canManage" class="btn-edit" @click="openGroupForm(group)">编辑</button>
            <button v-if="canManage" class="btn-del" @click="removeGroup(group)">删除</button>
          </div>
          <div v-if="!groups.length" class="empty">暂无导航分组</div>
        </div>
      </template>
    </div>

    <div v-if="menuModalOpen" class="modal-overlay" @click.self="closeMenuForm">
      <div class="modal">
        <div class="modal-header"><h2>{{ menuEditing?.id ? '编辑导航' : '新增导航' }}</h2></div>
        <div class="modal-body">
          <div class="field"><label>显示文字 *</label><input ref="menuLabelRef" v-model="menuForm.label" maxlength="60" placeholder="如 Cable" /></div>
          <div class="field">
            <label>类型 *</label>
            <select v-model="menuForm.itemType" :disabled="!!menuParent">
              <option value="GROUP">产品分组</option>
              <option value="LINK">普通链接</option>
            </select>
          </div>
          <div v-if="menuForm.itemType === 'GROUP'" class="field">
            <label>所属导航分组 *</label>
            <select v-model.number="menuForm.groupId">
              <option :value="null">请选择</option>
              <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
            </select>
          </div>
          <div v-else class="field">
            <label>链接地址 *</label>
            <input v-model="menuForm.linkUrl" placeholder="/factory 或 https://..." />
          </div>
          <div v-if="menuForm.itemType === 'LINK'" class="field">
            <label>图标（可选）</label>
            <select v-model="menuForm.icon">
              <option value="">无</option>
              <option value="company">Company</option>
              <option value="news">News</option>
              <option value="contact">Contact</option>
              <option value="faq">FAQ</option>
              <option value="certification">Certification</option>
              <option value="datasheet">Datasheet</option>
              <option value="exhibition">Exhibition</option>
              <option value="page">Page</option>
              <option value="cable">Cable</option>
              <option value="member">Steel Member</option>
              <option value="accessory">Accessory</option>
            </select>
          </div>
          <div class="field"><label>下拉底部说明（可选）</label><textarea v-model="menuForm.panelNote" rows="2" maxlength="500" /></div>
          <div class="field-row">
            <div class="field"><label>排序</label><input v-model.number="menuForm.sort" type="number" /></div>
            <div class="field">
              <label>状态</label>
              <select v-model="menuForm.status"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
            </div>
          </div>
          <div v-if="menuError" ref="menuErrorRef" class="save-error">{{ menuError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeMenuForm">取消</button>
          <button class="btn-save" :disabled="saving" @click="saveMenu">{{ saving ? '保存中...' : '保存' }}</button>
        </div>
      </div>
    </div>

    <div v-if="groupModalOpen" class="modal-overlay" @click.self="closeGroupForm">
      <div class="modal">
        <div class="modal-header"><h2>{{ groupEditing?.id ? '编辑导航分组' : '新增导航分组' }}</h2></div>
        <div class="modal-body">
          <div class="field"><label>分组名称 *</label><input v-model="groupForm.name" maxlength="100" placeholder="如 Cable" /></div>
          <div class="field"><label>URL Slug</label><input v-model="groupForm.slug" maxlength="120" placeholder="留空自动生成，如 cable" /></div>
          <div class="field"><label>分组介绍</label><textarea v-model="groupForm.description" rows="3" /></div>
          <div class="field"><label>下拉底部说明</label><textarea v-model="groupForm.panelNote" rows="2" maxlength="500" /></div>
          <div class="field">
            <label>分组图片</label>
            <input v-model="groupForm.imageUrl" placeholder="/uploads/..." />
            <button class="btn-gallery" @click="pickerVisible = true">从图片库选择</button>
          </div>
          <div class="field-row">
            <div class="field"><label>SEO 标题</label><input v-model="groupForm.seoTitle" maxlength="200" /></div>
            <div class="field"><label>排序</label><input v-model.number="groupForm.sort" type="number" /></div>
          </div>
          <div class="field"><label>SEO 描述</label><textarea v-model="groupForm.seoDescription" rows="2" maxlength="500" /></div>
          <div class="field">
            <label>状态</label>
            <select v-model="groupForm.status"><option value="PUBLISHED">已发布</option><option value="DRAFT">草稿</option></select>
          </div>
          <div v-if="groupError" class="save-error">{{ groupError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeGroupForm">取消</button>
          <button class="btn-save" :disabled="saving" @click="saveGroup">{{ saving ? '保存中...' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import ImagePicker from '../../components/ImagePicker.vue'

const canManage = hasPermission('navigation.manage')
const loading = ref(true)
const tab = ref('menu')
const saving = ref(false)
const menus = ref<any[]>([])
const groups = ref<any[]>([])
const menuModalOpen = ref(false)
const menuEditing = ref<any>(null)
const menuParent = ref<any>(null)
const menuError = ref('')
const menuLabelRef = ref<HTMLInputElement | null>(null)
const menuErrorRef = ref<HTMLElement | null>(null)
const groupModalOpen = ref(false)
const groupEditing = ref<any>(null)
const groupError = ref('')
const pickerVisible = ref(false)

const menuForm = ref<any>({ label: '', itemType: 'GROUP', groupId: null, linkUrl: '', icon: '', panelNote: '', sort: 0, status: 'PUBLISHED' })
const groupForm = ref<any>({ name: '', slug: '', description: '', panelNote: '', imageUrl: '', seoTitle: '', seoDescription: '', sort: 0, status: 'PUBLISHED' })

async function load() {
  loading.value = true
  try {
    const [menuData, groupData] = await Promise.all([api.navigation.adminList(), api.navigation.groups.list()])
    menus.value = Array.isArray(menuData) ? menuData : []
    groups.value = Array.isArray(groupData) ? groupData : []
  } catch (err: any) {
    menuError.value = err?.message || '加载失败'
  } finally {
    loading.value = false
  }
}

function showMenuError(message: string) {
  menuError.value = message
  nextTick(() => {
    menuErrorRef.value?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}
function openMenuForm(menu?: any, parent?: any) {
  menuError.value = ''
  menuEditing.value = menu || null
  menuParent.value = parent || null
  menuForm.value = menu
    ? { label: menu.label, itemType: menu.itemType, groupId: menu.groupId, linkUrl: menu.linkUrl || '', icon: menu.icon || '', panelNote: menu.panelNote || '', sort: menu.sort || 0, status: menu.status || 'PUBLISHED' }
    : { label: '', itemType: parent ? 'LINK' : 'GROUP', groupId: null, linkUrl: '', icon: '', panelNote: '', sort: 0, status: 'PUBLISHED' }
  menuModalOpen.value = true
  nextTick(() => menuLabelRef.value?.focus())
}
function closeMenuForm() { menuModalOpen.value = false }
async function saveMenu() {
  menuError.value = ''
  if (!menuForm.value.label.trim()) { showMenuError('请填写显示文字'); return }
  if (menuForm.value.itemType === 'GROUP' && !menuForm.value.groupId) { showMenuError('请选择导航分组'); return }
  if (menuForm.value.itemType === 'LINK' && !menuForm.value.linkUrl.trim()) { showMenuError('请填写链接地址'); return }
  saving.value = true
  try {
    const payload = { ...menuForm.value, parentId: menuParent.value?.id || menuEditing.value?.parentId || null }
    if (menuEditing.value?.id) await api.navigation.update(menuEditing.value.id, payload)
    else await api.navigation.create(payload)
    menuModalOpen.value = false
    await load()
  } catch (err: any) {
    menuError.value = err?.message || '保存失败'
  } finally { saving.value = false }
}
async function removeMenu(menu: any) {
  if (!window.confirm(`确定删除导航「${menu.label}」吗？`)) return
  try { await api.navigation.delete(menu.id); await load() } catch (err: any) { window.alert(err?.message || '删除失败') }
}

function openGroupForm(group?: any) {
  groupError.value = ''
  groupEditing.value = group || null
  groupForm.value = group
    ? { name: group.name, slug: group.slug, description: group.description || '', panelNote: group.panelNote || '', imageUrl: group.imageUrl || '', seoTitle: group.seoTitle || '', seoDescription: group.seoDescription || '', sort: group.sort || 0, status: group.status || 'PUBLISHED' }
    : { name: '', slug: '', description: '', panelNote: '', imageUrl: '', seoTitle: '', seoDescription: '', sort: 0, status: 'PUBLISHED' }
  groupModalOpen.value = true
}
function closeGroupForm() { groupModalOpen.value = false }
async function saveGroup() {
  groupError.value = ''
  if (!groupForm.value.name.trim()) { groupError.value = '请填写分组名称'; return }
  saving.value = true
  try {
    if (groupEditing.value?.id) await api.navigation.groups.update(groupEditing.value.id, groupForm.value)
    else await api.navigation.groups.create(groupForm.value)
    groupModalOpen.value = false
    await load()
  } catch (err: any) {
    groupError.value = err?.message || '保存失败'
  } finally { saving.value = false }
}
async function removeGroup(group: any) {
  if (!window.confirm(`确定删除导航分组「${group.name}」吗？`)) return
  try { await api.navigation.groups.delete(group.id); await load() } catch (err: any) { window.alert(err?.message || '删除失败') }
}
function onPickImage(url: string) {
  groupForm.value.imageUrl = url
  pickerVisible.value = false
}

onMounted(load)
</script>

<style scoped>
.page { padding: 24px; }
.page-header { background: #fff; padding: 18px 20px 0; border-radius: 4px; margin-bottom: 16px; }
.header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.header h1 { font-size: 20px; margin: 0; }
.header-actions { display: flex; gap: 10px; }
.tabs { display: flex; gap: 6px; margin-top: 16px; border-bottom: 1px solid #e5e7eb; }
.tabs button { border: 0; background: none; padding: 10px 16px; cursor: pointer; font-size: 14px; color: #666; border-bottom: 2px solid transparent; }
.tabs button.active { color: #00a2e9; border-bottom-color: #00a2e9; }
.page-body { background: #fff; border-radius: 4px; padding: 8px 16px 16px; }
.list .row { display: flex; align-items: center; gap: 14px; padding: 12px 4px; border-bottom: 1px solid #f0f0f0; }
.menu-block { border-bottom: 1px solid #f0f0f0; }
.menu-block .row { border-bottom: 0; }
.children { padding-left: 34px; background: #fafafa; }
.child-row { border-top: 1px dashed #eee; }
.name { font-weight: 600; min-width: 150px; }
.meta { color: #888; font-size: 13px; }
.group-desc { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.badge { font-size: 12px; padding: 2px 8px; background: #eef6fb; color: #0077b6; border-radius: 2px; }
.badge.group { background: #fff3ea; color: #d9702c; }
.drag-dot { color: #bbb; }
.status-badge { font-size: 12px; padding: 2px 8px; border-radius: 2px; }
.status-badge.published { background: #e8f7ee; color: #1a7f37; }
.status-badge.draft { background: #f1f1f1; color: #777; }
.btn-add, .btn-param, .btn-edit, .btn-del, .btn-save, .btn-cancel, .btn-gallery { border: 1px solid #d9d9d9; background: #fff; padding: 6px 12px; cursor: pointer; border-radius: 3px; font-size: 13px; }
.btn-add, .btn-save { background: #00a2e9; border-color: #00a2e9; color: #fff; }
.btn-del { color: #c62828; }
.btn-gallery { margin-left: 8px; }
.field { margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; }
.field label { font-size: 13px; color: #555; }
.field input, .field select, .field textarea { border: 1px solid #d9d9d9; padding: 8px 10px; font-size: 14px; border-radius: 3px; }
.field-row { display: flex; gap: 16px; }
.field-row .field { flex: 1; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: #fff; width: 560px; max-width: 94vw; max-height: 90vh; overflow: auto; border-radius: 4px; }
.modal-header { padding: 16px 20px; border-bottom: 1px solid #eee; }
.modal-header h2 { margin: 0; font-size: 17px; }
.modal-body { padding: 18px 20px; }
.modal-footer { padding: 12px 20px 18px; display: flex; justify-content: flex-end; gap: 10px; }
.save-error { color: #c62828; font-size: 13px; }
.empty { padding: 30px; text-align: center; color: #999; }
@media (max-width: 900px) {
  .page { padding: 12px; }
  .row { flex-wrap: wrap; }
  .field-row { flex-direction: column; gap: 0; }
}
</style>
