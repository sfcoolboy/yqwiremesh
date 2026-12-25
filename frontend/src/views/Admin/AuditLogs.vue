<template>
  <div class="a-page">
    <PageHeader title="系统日志" :desc="isSelfOnly ? '当前数据范围：仅本人操作' : '记录登录与后台操作'" />

    <div class="a-stack">
      <form class="a-search-form a-surface" @submit.prevent="search">
        <label v-if="!isSelfOnly" class="a-field">
          <span class="a-field-label">用户名</span>
          <input v-model="filterUsername" class="a-input" placeholder="按用户名筛选" />
        </label>
        <label class="a-field is-wide">
          <span class="a-field-label">操作</span>
          <select v-model="filterAction" class="a-select">
            <option value="">全部操作</option>
            <option v-for="a in actionOptions" :key="a" :value="a">{{ a }}</option>
          </select>
        </label>
        <div class="a-search-actions">
          <button type="button" class="a-btn a-btn-secondary" @click="reset">重置</button>
          <button type="submit" class="a-btn a-btn-primary">查询</button>
        </div>
      </form>

      <Panel flush title="日志列表" :meta="`共 ${total} 条`">
        <template #tools>
          <button type="button" class="a-icon-btn is-bordered" aria-label="刷新" @click="load">↻</button>
        </template>

        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>用户</th>
                <th>操作</th>
                <th>详情</th>
                <th>IP</th>
                <th>结果</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="log in logs" :key="log.id">
                <td class="mono">{{ formatDateTime(log.createTime) }}</td>
                <td>{{ log.username || '—' }}</td>
                <td>{{ log.action }}</td>
                <td><span class="a-cell-ellipsis" :title="log.detail">{{ log.detail || '—' }}</span></td>
                <td class="mono">{{ displayIp(log.ip) }}</td>
                <td>
                  <StatusTag :tone="log.success ? 'ok' : 'danger'">{{ log.success ? '成功' : '失败' }}</StatusTag>
                </td>
              </tr>
              <tr v-if="!logs.length">
                <td colspan="6">
                  <EmptyState title="暂无日志" desc="调整筛选条件后再试" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination :page="page" :pages="pages" :total="total" @prev="prevPage" @next="nextPage" />
      </Panel>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { api } from '../../api'
import { getDataScope } from '../../utils/auth'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'

const logs = ref<any[]>([])
const page = ref(1)
const size = 20
const total = ref(0)
const pages = ref(1)
const isSelfOnly = computed(() => getDataScope('audit') !== 'ALL')
const filterUsername = ref('')
const filterAction = ref('')

const actionOptions = [
  '登录',
  '分配询单', '重新分配询单',
  '创建用户', '更新用户', '删除用户', '重置用户密码',
  '创建产品', '更新产品', '删除产品',
  '创建类目', '更新类目', '删除类目',
  '创建产品参数', '更新产品参数', '删除产品参数', '分配产品参数',
  '启用产品参数', '停用产品参数',
  '创建新闻', '更新新闻', '删除新闻',
  '创建工厂图片', '更新工厂图片', '删除工厂图片',
  '上传图片',
  '更新系统设置',
]

async function load() {
  try {
    const res = await api.auditLogs.list({
      page: page.value,
      size,
      username: filterUsername.value,
      action: filterAction.value,
    })
    logs.value = res.records || []
    total.value = res.total || 0
    pages.value = res.pages || 1
  } catch {
    logs.value = []
    total.value = 0
    pages.value = 1
  }
}

function search() {
  page.value = 1
  load()
}

function reset() {
  filterUsername.value = ''
  filterAction.value = ''
  page.value = 1
  load()
}

function prevPage() {
  if (page.value > 1) {
    page.value--
    load()
  }
}

function nextPage() {
  if (page.value < pages.value) {
    page.value++
    load()
  }
}

function formatDateTime(d: string) {
  if (!d) return '—'
  return new Date(d).toLocaleString('zh-CN', { hour12: false })
}

function displayIp(ip: string) {
  if (!ip) return '—'
  if (ip === '0:0:0:0:0:0:0:1' || ip === '::1') return '127.0.0.1'
  return ip
}

onMounted(load)
</script>
