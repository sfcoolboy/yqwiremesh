<script setup lang="ts">
defineProps<{
  title?: string
  meta?: string
}>()
</script>

<template>
  <section class="a-panel a-surface">
    <header v-if="title || $slots.tools || $slots.head" class="a-panel-head">
      <slot name="head">
        <div class="a-row" style="gap: 12px">
          <h2 class="a-section-label">{{ title }}</h2>
          <span v-if="meta" class="a-panel-meta">{{ meta }}</span>
        </div>
      </slot>
      <div v-if="$slots.tools" class="a-panel-tools">
        <slot name="tools" />
      </div>
    </header>
    <slot />
  </section>
</template>
