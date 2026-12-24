<template>
  <aside class="catalog-sidebar" :class="{ 'is-mobile-open': mobileOpen }">
    <button type="button" class="catalog-mobile-head" @click="mobileOpen = !mobileOpen">
      <span>Product Classification</span>
      <span class="catalog-mobile-chev">{{ mobileOpen ? '收起' : '展开' }}</span>
    </button>
    <div class="catalog-sidebar-body">
      <h2 class="catalog-title">Product Classification</h2>
      <nav class="catalog-tree" aria-label="Product classification">
        <div v-for="group in groups" :key="group.id" class="catalog-group">
          <button type="button" class="catalog-group-head" :class="{ active: activeGroupSlug === group.slug }" @click="toggleGroup(group.id)">
            <span>{{ group.label }}</span>
            <span class="catalog-caret" :class="{ open: isOpen(group.id) }">▾</span>
          </button>
          <ul v-show="isOpen(group.id)" class="catalog-list">
            <li v-for="category in group.categories" :key="category.id">
              <RouterLink
                :to="`/products/${category.slug}`"
                class="catalog-link"
                :class="{ active: activeCategorySlug === category.slug }"
              >{{ categoryName(category) }}</RouterLink>
              <ul v-if="category.children?.length" class="catalog-list catalog-sublist">
                <li v-for="child in category.children" :key="child.id">
                  <RouterLink
                    :to="`/products/${child.slug}`"
                    class="catalog-link is-child"
                    :class="{ active: activeCategorySlug === child.slug }"
                  >{{ categoryName(child) }}</RouterLink>
                </li>
              </ul>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { categoryName, type CatalogGroup } from '../composables/productCatalog'

const props = defineProps<{
  groups: CatalogGroup[]
  activeGroupSlug?: string
  activeCategorySlug?: string
}>()

const openGroups = reactive<Record<number, boolean>>({})
const mobileOpen = ref(false)

function isOpen(id: number): boolean {
  return openGroups[id] !== false
}

function toggleGroup(id: number): void {
  openGroups[id] = !isOpen(id)
}

watch(
  () => props.groups,
  (groups) => {
    for (const group of groups) {
      if (openGroups[group.id] === undefined) openGroups[group.id] = true
    }
  },
  { immediate: true, deep: true }
)

watch(
  () => props.activeGroupSlug,
  (slug) => {
    const group = props.groups.find((item) => item.slug === slug)
    if (group) openGroups[group.id] = true
  },
  { immediate: true }
)
</script>

<style scoped>
.catalog-sidebar { min-width: 0; }
.catalog-mobile-head { display: none; }
.catalog-title { margin: 0 0 16px; padding-bottom: 12px; border-bottom: 1px solid var(--color-border); color: var(--color-text-heading); font-size: 18px; font-weight: 700; line-height: 1.3; }
.catalog-group { border-bottom: 1px solid var(--color-border); }
.catalog-group-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 13px 0; border: 0; background: none; color: var(--color-text-heading); font-size: 15px; font-weight: 650; text-align: left; cursor: pointer; }
.catalog-group-head:hover, .catalog-group-head.active { color: var(--color-accent); }
.catalog-caret { color: var(--color-text-muted); font-size: 11px; transition: transform .2s ease; }
.catalog-caret.open { transform: rotate(180deg); }
.catalog-list { list-style: none; margin: 0; padding: 0 0 8px; }
.catalog-link { display: block; padding: 8px 0 8px 14px; color: var(--color-text); font-size: 14px; line-height: 1.4; text-decoration: none; border-left: 2px solid transparent; }
.catalog-link:hover { color: var(--color-accent); }
.catalog-link.active { color: var(--color-accent); border-left-color: var(--color-accent); font-weight: 600; background: rgba(0, 162, 233, .06); }
.catalog-link.is-child { padding-left: 30px; color: var(--color-text-muted); font-size: 13px; }
.catalog-sublist { padding-bottom: 4px; }
@media (max-width: 900px) {
  .catalog-sidebar { margin-bottom: 20px; border: 1px solid var(--color-border); background: #fff; }
  .catalog-mobile-head { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 14px 16px; border: 0; background: #fff; color: var(--color-text-heading); font-size: 15px; font-weight: 700; cursor: pointer; }
  .catalog-mobile-chev { color: var(--color-text-muted); font-size: 12px; font-weight: 400; }
  .catalog-sidebar-body { display: none; padding: 0 16px 16px; }
  .catalog-sidebar.is-mobile-open .catalog-sidebar-body { display: block; }
  .catalog-title { display: none; }
}
</style>
