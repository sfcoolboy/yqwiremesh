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
  <svg v-else-if="name === 'faq'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="16" cy="16" r="11" /><path d="M12.6 12.4a3.6 3.6 0 1 1 5.2 3.2c-1.2.7-1.8 1.4-1.8 2.7" /><circle cx="16" cy="23" r=".8" fill="currentColor" stroke="none" />
  </svg>
  <svg v-else-if="name === 'certification'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="16" cy="13" r="8" /><path d="M10 20l-2 8 8-4 8 4-2-8" /><path d="M12.5 13.5l2.4 2.4 4.8-5" />
  </svg>
  <svg v-else-if="name === 'datasheet'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M8 4h12l5 5v19H8z" /><path d="M20 4v6h5M12 16h9M12 21h9" />
  </svg>
  <svg v-else-if="name === 'exhibition'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <rect x="5" y="7" width="22" height="20" rx="1" /><path d="M5 12h22M11 4v6M21 4v6M10 17h4M18 17h4M10 22h4" />
  </svg>
  <svg v-else-if="name === 'page'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M7 4h13l5 5v19H7z" /><path d="M20 4v6h5M11 16h10M11 21h10M11 26h6" />
  </svg>
  <svg v-else-if="name === 'cable'" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="16" cy="16" r="5" /><path d="M16 4a12 12 0 0 1 12 12M4 16A12 12 0 0 1 16 4M16 28A12 12 0 0 1 4 16M28 16a12 12 0 0 1-12 12" />
  </svg>
  <svg v-else viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <path d="M5 9l11-5 11 5-11 5-11-5z" /><path d="M5 9v14l11 5 11-5V9M16 14v14" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ name?: string }>()
</script>
