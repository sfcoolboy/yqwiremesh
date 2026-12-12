<template>
  <div v-if="visible" class="picker-overlay" @click.self="$emit('cancel')">
    <div class="picker">
      <div class="picker-header">
        <h3>从图片库选择</h3>
        <span class="picker-count">共 {{ filteredImages.length }} 张</span>
      </div>
      <div class="filter-bar">
        <button
          v-for="f in filters"
          :key="f.key"
          :class="{ active: activeFilter === f.key }"
          @click="activeFilter = f.key"
        >{{ f.label }}</button>
      </div>
      <div class="grid">
        <div
          v-for="img in pagedImages"
          :key="img.url"
          class="card"
          :class="{ selected: selectedUrl === img.url }"
          @click="selectImage(img.url)"
        >
          <img :src="img.url" class="card-thumb" />
          <div class="card-body">
            <div class="card-caption">{{ img.name }}</div>
            <div class="card-foot">
              <div class="card-refs">
                <span v-for="r in img.references" :key="r.label" class="ref-tag">{{ r.label }}</span>
              </div>
              <span v-if="selectedUrl === img.url" class="selected-flag">已选</span>
            </div>
          </div>
        </div>
        <div v-if="!filteredImages.length" class="empty">暂无图片，请先在图片管理上传</div>
      </div>
      <PaginationBar
        :page="page"
        :pages="pages"
        :total="filteredImages.length"
        @prev="prevPage"
        @next="nextPage"
      />
      <div class="picker-actions">
        <button class="btn-confirm" :disabled="!selectedUrl" @click="confirm">选择</button>
        <button class="btn-cancel" @click="$emit('cancel')">取消</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { api } from '../api'
import PaginationBar from './PaginationBar.vue'

const props = withDefaults(defineProps<{
  visible: boolean
}>(), {})

const emit = defineEmits<{
  select: [url: string]
  cancel: []
}>()

const images = ref<any[]>([])
const activeFilter = ref('all')
const selectedUrl = ref('')

const filters = [
  { key: 'all', label: '全部' },
  { key: 'product', label: '产品' },
  { key: 'news', label: '新闻' },
  { key: 'factory', label: '工厂图片' },
  { key: 'home', label: '首页配图' },
  { key: 'page-hero', label: '页面背景图' },
  { key: 'logo', label: '导航logo' },
  { key: 'category', label: '类目' },
]

const filteredImages = ref<any[]>([])
const PAGE_SIZE = 20
const page = ref(1)
const pagedImages = ref<any[]>([])
const pages = computed(() => Math.max(1, Math.ceil(filteredImages.value.length / PAGE_SIZE)))

function applyPaging() {
  page.value = 1
  const start = 0
  const end = Math.min(PAGE_SIZE, filteredImages.value.length)
  pagedImages.value = filteredImages.value.slice(start, end)
}

async function load() {
  try {
    images.value = await api.factoryImages.allImages()
    applyFilter()
  } catch (e: any) {
    images.value = []
    applyFilter()
  }
}

function applyFilter() {
  if (activeFilter.value === 'all') {
    filteredImages.value = images.value
  } else {
    filteredImages.value = images.value.filter(
      (img: any) => img.categories && img.categories.includes(activeFilter.value)
    )
  }
  applyPaging()
  // 筛选后若选中项不可见，清空选中，避免确认时回填不可见的图
  if (selectedUrl.value && !filteredImages.value.some((img: any) => img.url === selectedUrl.value)) {
    selectedUrl.value = ''
  }
}

function prevPage() {
  if (page.value > 1) {
    page.value--
    applyPagingToCurrent()
  }
}

function nextPage() {
  if (page.value < pages.value) {
    page.value++
    applyPagingToCurrent()
  }
}

function applyPagingToCurrent() {
  const start = (page.value - 1) * PAGE_SIZE
  const end = Math.min(start + PAGE_SIZE, filteredImages.value.length)
  pagedImages.value = filteredImages.value.slice(start, end)
}

function selectImage(url: string) {
  selectedUrl.value = selectedUrl.value === url ? '' : url
}

function confirm() {
  if (selectedUrl.value) {
    const url = selectedUrl.value
    selectedUrl.value = ''
    emit('select', url)
  }
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      selectedUrl.value = ''
      load()
    }
  }
)

watch(activeFilter, applyFilter)
</script>

<style scoped>
.picker-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
}
.picker {
  background: #fff;
  padding: 0;
  border-radius: 4px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  width: 720px;
  max-width: 92vw;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}
.picker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 14px 20px;
  flex-shrink: 0;
}
.picker-header h3 {
  font-size: 17px;
  margin: 0;
  color: var(--yq-gray-900);
}
.picker-count {
  font-size: 13px;
  color: #999;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%);
  padding: 12px 20px;
  flex-shrink: 0;
}
.filter-bar button {
  padding: 5px 12px;
  border: 1px solid var(--yq-gray-200);
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  background: #fff;
  color: var(--yq-gray-600);
}
.filter-bar button.active {
  background: var(--yq-red);
  color: #fff;
  border-color: var(--yq-red);
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  overflow-y: auto;
  flex: 1;
  min-height: 200px;
  padding: 14px 20px;
}
.card {
  background: #fff;
  border: 1px solid #dce7dc;
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  transition: box-shadow 0.15s, border-color 0.15s;
}
.card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border-color: #b9d4bf;
}
.card.selected {
  border-color: var(--yq-red);
  background: #fff5f5;
}
.card-thumb {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  display: block;
  border-bottom: 1px solid #dce7dc;
  background: var(--yq-gray-50);
}
.card-body {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-width: 0;
}
.card-caption {
  font-size: 13px;
  font-weight: 600;
  color: var(--yq-gray-900);
  word-break: break-all;
}
.card-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
}
.card-refs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.ref-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 3px;
  background: var(--yq-gray-100);
  color: var(--yq-gray-700);
}
.ref-tag.unused {
  background: #fef0f0;
  color: red;
}
.selected-flag {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--yq-red);
  font-weight: 600;
}
.empty {
  text-align: center;
  color: #999;
  padding: 40px 0;
}
.picker-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  border-top: 1px solid #eef3ee;
  padding: 12px 20px;
  flex-shrink: 0;
}
.btn-confirm {
  padding: 8px 20px;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  background: var(--yq-red);
  color: #fff;
}
.btn-confirm:disabled {
  background: var(--yq-gray-200);
  color: #fff;
  cursor: not-allowed;
}
.btn-cancel {
  background: var(--yq-gray-200);
  border: none;
  padding: 8px 20px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}
</style>
