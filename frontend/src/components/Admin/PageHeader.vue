<script setup lang="ts">
defineProps<{
  title: string
  desc?: string
}>()
</script>

<template>
  <header class="a-page-head">
    <div class="a-page-head-main">
      <h1 class="a-page-title">{{ title }}</h1>
      <p v-if="desc" class="a-page-desc">{{ desc }}</p>
    </div>
    <div v-if="$slots.default || $slots.spec" class="a-page-actions">
      <slot name="spec" />
      <slot />
    </div>
  </header>
</template>
