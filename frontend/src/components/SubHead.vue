<template>
  <div class="subhead-wrap">
    <nav class="yq-breadcrumb" aria-label="Breadcrumb">
      <div class="inner">
        <template v-for="(c, i) in items" :key="i">
          <RouterLink v-if="c.to && i < items.length - 1" :to="c.to">{{ c.label }}</RouterLink>
          <span
            v-else
            :class="{ current: i === items.length - 1 }"
            :aria-current="i === items.length - 1 ? 'page' : undefined"
          >{{ c.label }}</span>
          <span v-if="i < items.length - 1" class="sep">›</span>
        </template>
      </div>
    </nav>
    <div v-if="showTitle" class="yq-subhead" :class="{ 'is-content': variant === 'content' }">
      <h1 class="sub-title">{{ title }}</h1>
      <p v-if="desc" class="sub-desc">{{ desc }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

interface Crumb {
  label: string
  to?: string
}

const props = withDefaults(
  defineProps<{
    title: string
    desc?: string
    crumbs?: Crumb[]
    homeLabel?: string
    variant?: 'list' | 'content'
    showTitle?: boolean
  }>(),
  {
    desc: '',
    crumbs: () => [],
    homeLabel: 'Home',
    variant: 'list',
    showTitle: true,
  }
)

const items = computed<Crumb[]>(() =>
  props.crumbs.length ? props.crumbs : [{ label: props.homeLabel, to: '/' }, { label: props.title }]
)
</script>

<style scoped>
.yq-subhead.is-content .sub-title { font-size: 32px; }
@media (max-width: 767px) {
  .yq-subhead.is-content .sub-title { font-size: 26px; }
}
</style>
