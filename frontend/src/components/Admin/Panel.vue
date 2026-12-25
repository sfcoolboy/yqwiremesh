<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  meta?: string
  flush?: boolean
}>(), { flush: false })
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
    <div class="a-panel-body" :class="{ 'is-flush': flush }">
      <slot />
    </div>
  </section>
</template>
