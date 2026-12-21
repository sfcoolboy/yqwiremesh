<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>页面管理</h1>
        <button v-if="canManage" class="btn-add" @click="goCreate">+ 新增页面</button>
      </div>
    </div>
    <div class="page-body">
      <div v-if="loading" class="empty">加载中...</div>
      <div v-else class="list">
        <div v-for="page in pages" :key="page.id" class="row">
          <span class="icon"><NavIcon :name="page.icon || 'page'" /></span>
          <span class="name">{{ page.title }}</span>
          <span class="meta">/about/{{ page.slug }}</span>
          <span :class="['status-badge', page.status === 'DRAFT' ? 'draft' : 'published']">{{ page.status === 'DRAFT' ? '草稿' : '已发布' }}</span>
          <span class="meta">{{ page.showInAboutNav ? '显示在 About 下拉' : '不显示在导航' }}</span>
          <span class="meta">排序 {{ page.sort }}</span>
          <button v-if="canManage" class="btn-edit" @click="goEdit(page)">编辑</button>
          <button v-if="canManage" class="btn-del" @click="deleteTarget = page">删除</button>
        </div>
        <div v-if="!pages.length" class="empty">暂无自定义页面，点击“新增页面”创建</div>
      </div>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除页面"
      :message="`确定删除页面「${deleteTarget?.title || ''}」吗？删除后不可恢复，并会从 About 导航移除。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import { hasPermission } from '../../utils/auth'
import NavIcon from '../../components/NavIcon.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'

const router = useRouter()
const canManage = hasPermission('page.manage')
const loading = ref(true)
const pages = ref<any[]>([])
const deleteTarget = ref<any>(null)
const deleting = ref(false)

async function load() {
  loading.value = true
  try { pages.value = await api.pages.adminList() } catch { pages.value = [] } finally { loading.value = false }
}
function goCreate() { router.push('/admin/pages/new') }
function goEdit(page: any) { router.push('/admin/pages/' + page.id) }
async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.pages.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally { deleting.value = false }
}

onMounted(load)
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
h1 { font-size: 22px; margin: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.list { display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 14px; background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 12px 14px; }
.icon { width: 24px; height: 24px; color: var(--yq-red); display: inline-flex; }
.icon :deep(svg) { width: 24px; height: 24px; }
.name { font-weight: 600; min-width: 180px; }
.meta { color: #888; font-size: 13px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 7px 14px; border-radius: 4px; font-size: 13px; cursor: pointer; margin-left: auto; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; }
.btn-del { color: #c0392b; border-color: #f3c2c2; }
.status-badge { font-size: 12px; padding: 2px 8px; border-radius: 10px; }
.status-badge.published { background: #e8f5e9; color: #2e7d32; }
.status-badge.draft { background: #fff3e0; color: #b26a00; }
.empty { padding: 30px; text-align: center; color: #999; }
@media (max-width: 900px) {
  .page-body { padding: 12px; }
  .row { flex-wrap: wrap; }
  .name { min-width: 130px; }
}
</style>
