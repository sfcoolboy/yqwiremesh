<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  desc?: string
}>(), {
  title: '暂无数据',
})
</script>

<template>
  <div class="a-empty">
    <span class="a-empty-title">{{ title }}</span>
    <span v-if="desc">{{ desc }}</span>
    <slot />
  </div>
</template>
