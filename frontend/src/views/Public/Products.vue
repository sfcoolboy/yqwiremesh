<template>
  <div>
    <PublicHeader />
    <section class="page-hero">
      <div class="yq-container">
        <span class="yq-kicker">{{ s("products.hero.kicker", "Product Range") }}</span>
        <h1>{{ s("products.hero.title", "Products") }}</h1>
        <p>{{ s("products.hero.desc", "Explore our full range of metal grating and wire mesh solutions.") }}</p>
      </div>
    </section>
    <div class="yq-container page-section">
      <div v-if="loading" class="loading-state">
        <div class="skeleton line-skel" /><div class="skeleton line-skel short" />
      </div>
      <div v-else class="products-layout">
        <aside class="sidebar">
          <h3>{{ s("products.categories.title", "Categories") }}</h3>
          <div class="category-list">
            <div
              v-for="cat in categories"
              :key="cat.id"
              class="category-item"
              :class="{ active: selectedCat?.id === cat.id }"
              @click="selectCategory(cat)"
            >
              <div class="category-head">
                <span class="cat-name">{{ cat.nameEn }}</span>
                <span class="cat-count">{{ cat.productCount ?? 0 }}</span>
              </div>
              <p class="cat-desc" v-if="cat.description">{{ cat.description }}</p>
            </div>
          </div>
        </aside>
        <main class="main">
          <div v-if="products.length" class="product-list">
            <div v-for="p in products" :key="p.id" class="product-item" @click="goDetail(p)">
              <div
                class="p-img yq-zoom-bg"
                v-if="p.imageUrl"
                :style="{ '--yq-zoom-image': `url(${p.imageUrl})` }"
              />
              <div class="p-img empty" v-else />
              <div class="p-info">
                <h4>{{ p.name }}</h4>
                <span class="product-link">{{ s("products.view", "View details →") }}</span>
              </div>
            </div>
          </div>
          <div v-if="selectedCat && !products.length" class="empty-state">
            <p>{{ s("products.empty", "No products listed yet. Contact us for details.") }}</p>
          </div>
          <div v-if="selectedCat?.children?.length" class="subcats">
            <h3>{{ s("products.subcategories.title", "Subcategories") }}</h3>
            <div class="subcat-grid">
              <div v-for="sc in selectedCat.children" :key="sc.id" class="subcat-card" @click="selectSub(sc)">
                <div
                  class="sc-img yq-zoom-bg"
                  v-if="sc.imageUrl"
                  :style="{ '--yq-zoom-image': `url(${sc.imageUrl})` }"
                />
                <div class="sc-img empty" v-else />
                <div class="sc-info">
                  <h4>{{ sc.nameEn }}</h4>
                  <p v-if="sc.description">{{ sc.description }}</p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import PublicHeader from "../../components/PublicHeader.vue";
import PublicFooter from "../../components/PublicFooter.vue";
import { useSsrData } from "../../composables/useSsrData";
import { useHead } from "@unhead/vue";

const { data: settings } = useSsrData<Record<string, string>>("products.settings", async () => await api.settings.publicGet(), {})
const s = (k: string, fallback: string) => settings.value[k] || fallback
useHead({
  title: () => s("seo.products.title", "Products | Steel Grating & Wire Mesh - YQ Wire Mesh"),
  meta: () => [{ name: "description", content: s("seo.products.description", "Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.") }],
})
import { api } from "../../api";

const route = useRoute();
const router = useRouter();
// 在 setup 阶段捕获 query.cat，供 SSR 构建期与客户端水合共用同一选择逻辑。
const initialCatId = route.query.cat ? Number(route.query.cat) : null;

interface ProductsPageData {
  categories: any[];
  selectedCat: any;
  products: any[];
}

const { data: pageData, loading: ssrLoading } = useSsrData<ProductsPageData>(
  "products.page",
  async () => {
    let cats: any[] = [];
    try {
      cats = await api.categories.tree();
    } catch {
      cats = [];
    }
    let allProducts: any[] = [];
    try {
      allProducts = await api.products.list();
    } catch {
      allProducts = [];
    }
    const counts: Record<number, number> = {};
    for (const p of allProducts) {
      if (p.categoryId) counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
    }
    for (const cat of cats) cat.productCount = counts[cat.id] ?? 0;

    let selected = initialCatId ? cats.find((c: any) => c.id === initialCatId) : null;
    if (!selected) {
      selected = cats.find((c: any) => c.productCount > 0) || null;
    }

    let products: any[] = [];
    if (selected) {
      try {
        products = await api.products.byCategory(selected.id);
      } catch {
        products = [];
      }
      if (!products.length) {
        const fallback = cats.find((c: any) => c.productCount > 0 && c.id !== selected.id);
        if (fallback) {
          selected = fallback;
          try {
            products = await api.products.byCategory(fallback.id);
          } catch {
            products = [];
          }
        }
      }
    }
    return { categories: cats, selectedCat: selected, products };
  },
  { categories: [], selectedCat: null, products: [] }
);

const categories = computed(() => pageData.value.categories);
const selectedCat = computed(() => pageData.value.selectedCat);
const products = computed(() => pageData.value.products);
const interactionLoading = ref(false);
const loading = computed(() => ssrLoading.value || interactionLoading.value);

async function selectCategory(cat: any) {
  pageData.value.selectedCat = cat;
  interactionLoading.value = true;
  try {
    pageData.value.products = await api.products.byCategory(cat.id);
  } catch {
    pageData.value.products = [];
  } finally {
    interactionLoading.value = false;
  }
}

function selectSub(sc: any) {
  pageData.value.selectedCat = { ...pageData.value.selectedCat, selectedSub: sc };
}

function goDetail(p: any) {
  router.push(`/products/${p.categorySlug}/${p.slug}`);
}
</script>

<style scoped>
.loading-state { padding: 64px 0; display: flex; flex-direction: column; gap: 12px; align-items: center; }
.skeleton { background: linear-gradient(90deg, var(--yq-gray-100) 25%, var(--yq-gray-200) 50%, var(--yq-gray-100) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; border-radius: 4px; }
.line-skel { width: 600px; max-width: 80%; height: 20px; }
.line-skel.short { width: 400px; }
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

.products-layout { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 48px; align-items: start; }
.sidebar h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: var(--yq-gray-400); margin-bottom: 14px; }
.category-list { border-top: 1px solid var(--yq-gray-200); }
.category-item { padding: 16px; border-bottom: 1px solid var(--yq-gray-200); border-left: 3px solid transparent; cursor: pointer; transition: background 0.2s, border-color 0.2s; }
.category-item:hover { background: #fafbfa; }
.category-item.active { background: #f6f9f6; border-left-color: #9fb8a4; }
.category-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; }
.cat-name { font-size: 15px; line-height: 1.35; font-weight: 600; color: var(--yq-gray-800); }
.category-item.active .cat-name { color: var(--yq-red); font-weight: 700; }
.cat-count { font-size: 11px; color: var(--yq-gray-400); flex-shrink: 0; }
.cat-desc { margin-top: 8px; font-size: 13px; line-height: 1.55; color: var(--yq-gray-600); }
.product-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.product-item { display: flex; flex-direction: column; background: #fff; border: 1px solid var(--yq-gray-200); overflow: hidden; cursor: pointer; transition: border-color 0.25s ease, box-shadow 0.25s ease; }
.product-item:hover { border-color: #c9d9cc; box-shadow: 0 8px 24px rgba(20, 40, 24, 0.08); }
.p-img { aspect-ratio: 16 / 10; background: var(--yq-gray-200); background-size: cover; background-position: center; }
.p-img.empty { background: repeating-linear-gradient(45deg, var(--yq-gray-100), var(--yq-gray-100) 10px, var(--yq-gray-200) 10px, var(--yq-gray-200) 20px); }
.p-info { flex: 1; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 20px; border-top: 1px solid var(--yq-gray-200); }
.p-info h4 { font-size: 20px; line-height: 1.3; margin: 0; color: var(--yq-gray-900); }
.product-link { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--yq-red); white-space: nowrap; }
.subcats { margin-top: 40px; }
.subcats h3 { font-size: 18px; margin-bottom: 16px; }
.subcat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
.subcat-card { border: 1px solid var(--yq-gray-200); overflow: hidden; cursor: pointer; transition: border-color 0.2s; }
.subcat-card:hover { border-color: var(--yq-red); }
.sc-img { height: 120px; background: var(--yq-gray-200); background-size: cover; background-position: center; }
.sc-img.empty { background: repeating-linear-gradient(45deg, var(--yq-gray-100), var(--yq-gray-100) 10px, var(--yq-gray-200) 10px, var(--yq-gray-200) 20px); }
.sc-info { padding: 10px; }
.sc-info h4 { font-size: 13px; margin-bottom: 4px; }
.sc-info p { font-size: 11px; color: #888; }
.empty-state { padding: 40px; text-align: center; color: #999; }
@media (max-width: 900px) {
  .products-layout { grid-template-columns: 1fr; gap: 32px; }
}
@media (max-width: 720px) {
  .product-list { grid-template-columns: 1fr; }
  .p-img { aspect-ratio: 4 / 3; }
}
</style>
