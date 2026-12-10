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
          v-for="img in filteredImages"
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
      <div class="picker-actions">
        <button class="btn-confirm" :disabled="!selectedUrl" @click="confirm">选择</button>
        <button class="btn-cancel" @click="$emit('cancel')">取消</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../api'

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
  // 筛选后若选中项不可见，清空选中，避免确认时回填不可见的图
  if (selectedUrl.value && !filteredImages.value.some((img: any) => img.url === selectedUrl.value)) {
    selectedUrl.value = ''
  }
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
  padding: 24px;
  border-radius: 8px;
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
  margin-bottom: 14px;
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
  margin-bottom: 16px;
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
.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  flex: 1;
  min-height: 200px;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  border: 1px solid transparent;
}
.row:hover {
  background: var(--yq-gray-50);
}
.row.selected {
  background: #fff5f5;
  border-color: var(--yq-red);
}
.thumb {
  width: 80px;
  height: 60px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid var(--yq-gray-200);
}
.caption {
  flex: 1;
  font-weight: 600;
  word-break: break-all;
}
.refs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1;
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
  margin-top: 16px;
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
