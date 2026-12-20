<template>
  <svg v-if="name === 'company'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M3 27h26M6 27V12l7-5v20M13 27V7l8-4v24M21 27V12h6v15" />
    <path d="M8 15h2M8 19h2M8 23h2M16 10h2M16 14h2M16 18h2M16 22h2M24 16h1M24 20h1" />
  </svg>
  <svg v-else-if="name === 'news'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M5 7h18v21H8a3 3 0 0 1-3-3V7z" /><path d="M23 12h4v13a3 3 0 0 1-3 3h-1" />
    <path d="M9 12h10M9 17h10M9 22h6" />
  </svg>
  <svg v-else-if="name === 'contact'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <rect x="4" y="7" width="24" height="18" rx="2" /><path d="M4 9l12 8 12-8" />
  </svg>
  <svg v-else-if="name === 'member'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M4 8h24M4 16h24M4 24h24M8 4v24M16 4v24M24 4v24" />
  </svg>
  <svg v-else-if="name === 'accessory'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="16" cy="16" r="5" /><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8" />
  </svg>
  <svg v-else viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M5 9l11-5 11 5-11 5-11-5z" /><path d="M5 9v14l11 5 11-5V9M16 14v14" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ name?: string }>()
</script>
