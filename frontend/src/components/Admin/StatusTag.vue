<script setup lang="ts">
withDefaults(defineProps<{
  tone?: 'neutral' | 'ok' | 'info' | 'danger'
  dot?: boolean
}>(), {
  tone: 'neutral',
  dot: true,
})
</script>

<template>
  <span :class="['a-tag', `tone-${tone}`]">
    <span v-if="dot" class="a-tag-dot" aria-hidden="true" />
    <slot />
  </span>
</template>
