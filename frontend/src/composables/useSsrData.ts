import { ref, onServerPrefetch, onMounted, useSSRContext } from "vue";

type InitialState = Record<string, unknown>;

function readInitialState(): InitialState {
  if (typeof window === "undefined") return {};
  const w = window as unknown as { __INITIAL_STATE__?: InitialState };
  return w.__INITIAL_STATE__ || {};
}

/**
 * 构建期预渲染（SSR）与客户端水合共用的数据加载。
 *
 * 服务端：onServerPrefetch 在渲染前取数，并把结果写入 ssr 上下文，由 entry-server
 * 序列化为 window.__INITIAL_STATE__ 注入 HTML，供客户端水合复用。
 * 客户端：水合时优先复用 __INITIAL_STATE__ 里服务端已取好的数据，避免水合不一致；
 * 若该键不存在（例如客户端路由跳转到新页面），则回退到 onMounted 重新请求。
 */
export function useSsrData<T>(key: string, loader: () => Promise<T>, initial: T) {
  const state = readInitialState();
  const seeded = state[key] !== undefined;
  const data = ref<T>(seeded ? (state[key] as T) : initial);
  const loading = ref(!seeded);

  onServerPrefetch(async () => {
    const ssr = useSSRContext<Record<string, any>>();
    try {
      data.value = await loader();
      if (ssr) {
        ssr.data = ssr.data || {};
        ssr.data[key] = data.value;
      }
    } catch {
      // loader 内部应自行兜底；此处兜底避免单页取数失败导致整站 SSR 崩溃。
    } finally {
      loading.value = false;
    }
  });

  onMounted(async () => {
    if (seeded) return;
    try {
      data.value = await loader();
    } catch {
      // 保留初始值，与 CSR 出错时的兜底行为保持一致。
    } finally {
      loading.value = false;
    }
  });

  return { data, loading };
}
