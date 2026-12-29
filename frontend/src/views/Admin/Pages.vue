<template>
  <div class="a-page has-action-bar">
    <PageHeader title="页面管理" desc="维护 About 下的自定义页面与导航显示" />

    <div class="a-stack">
      <p v-if="pageNotice" class="a-success-text" role="status">{{ pageNotice }}</p>
      <p v-if="pageError" class="a-error-text" role="alert">{{ pageError }}</p>
      <Panel flush title="页面列表" :meta="`共 ${pages.length} 条`">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>页面</th>
                <th>路径</th>
                <th>状态</th>
                <th>About 导航</th>
                <th>排序</th>
                <th class="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="page in pages" :key="page.id">
                <td>
                  <span class="page-name">
                    <span class="page-icon"><NavIcon :name="page.icon || 'page'" /></span>
                    {{ page.title }}
                  </span>
                </td>
                <td class="mono">/about/{{ page.slug }}</td>
                <td><StatusTag :tone="contentStateTone(page)">{{ contentStateLabel(page) }}</StatusTag></td>
                <td>{{ page.showInAboutNav ? '显示在 About 下拉' : '不显示在导航' }}</td>
                <td class="tnum">{{ page.sort }}</td>
                <td class="col-actions">
                  <div class="a-row-actions">
                    <button v-if="canManage" type="button" class="a-btn a-btn-text" @click="goEdit(page)">编辑</button>
                    <button v-if="canManage" type="button" class="a-btn a-btn-text is-danger" @click="deleteTarget = page">删除</button>
                  </div>
                </td>
              </tr>
              <tr v-if="!pages.length">
                <td colspan="6">
                  <EmptyState title="暂无自定义页面" desc="点右下角「新增页面」创建" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除页面"
      :message="`确定删除页面「${deleteTarget?.title || ''}」吗？删除后不可恢复，并会从 About 导航移除。`"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />
    <AdminActionBar v-if="canManage">
      <button type="button" class="a-btn a-btn-primary" @click="goCreate">新增页面</button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../../api'
import { contentStateLabel, contentStateTone } from '../../utils/contentStatus'
import { hasPermission } from '../../utils/auth'
import NavIcon from '../../components/NavIcon.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'

const router = useRouter()
const route = useRoute()
const canManage = hasPermission('page.manage')
const loading = ref(true)
const pages = ref<any[]>([])
const deleteTarget = ref<any>(null)
const deleting = ref(false)
const pageError = ref('')
const pageNotice = ref('')

async function load() {
  loading.value = true
  pageError.value = ''
  try { pages.value = await api.pages.adminList() } catch (err: any) { pages.value = []; pageError.value = '加载失败：' + err.message } finally { loading.value = false }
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
    pageError.value = '删除失败: ' + err.message
    deleteTarget.value = null
  } finally { deleting.value = false }
}

onMounted(async () => {
  if (route.query.notice === 'offline') {
    pageNotice.value = '已下线。网站将在约 2-10 分钟内自动更新。'
    await router.replace({ path: '/admin/pages' })
  }
  await load()
})
</script>

<style scoped>
.page-name { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }
.page-icon { display: inline-flex; width: 20px; height: 20px; color: var(--blue); }
.page-icon :deep(svg) { width: 20px; height: 20px; }
</style>
