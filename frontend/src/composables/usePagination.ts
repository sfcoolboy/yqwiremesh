import { ref, computed, type Ref } from 'vue'

/**
 * 客户端分页（需求 13）：对已加载的全量数据做切片，配合 PaginationBar 使用。
 * 不改后端，筛选 / 删除 / 保存等数据变更后调用 reset() 回到第 1 页，避免页码越界。
 */
export function usePagination<T>(list: Ref<T[]>, pageSize = 20) {
  const page = ref(1)

  const pages = computed(() => Math.max(1, Math.ceil(list.value.length / pageSize)))

  const paged = computed(() => {
    const start = (page.value - 1) * pageSize
    return list.value.slice(start, start + pageSize)
  })

  function reset() {
    page.value = 1
  }

  function prev() {
    if (page.value > 1) page.value--
  }

  function next() {
    if (page.value < pages.value) page.value++
  }

  return { page, pages, paged, reset, prev, next }
}
