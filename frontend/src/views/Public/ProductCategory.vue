<template>
  <div>
    <PublicHeader />
    <section class="page-hero">
      <div class="yq-container">
        <span class="yq-kicker">{{ s("productCategory.kicker", "Product Category") }}</span>
        <h1>{{ category?.nameEn || "Products" }}</h1>
        <p v-if="category?.description">{{ category.description }}</p>
      </div>
    </section>
    <div class="yq-container page-section" v-if="category">
      <nav class="crumbs">
        <RouterLink to="/">Home</RouterLink>
        <span class="sep">/</span>
        <RouterLink to="/products">Products</RouterLink>
        <span class="sep">/</span>
        <span class="current">{{ category.nameEn }}</span>
      </nav>

      <div class="category-grid">
        <aside class="category-side">
          <div v-if="specDefs.length" class="specs-block">
            <h3>{{ s("productCategory.specs.title", "Specifications") }}</h3>
            <div class="spec-list">
              <div v-for="s in specDefs" :key="s.id ?? s.name" class="spec-row">
                <span class="spec-label">{{ s.name }}</span>
                <span class="spec-value">{{ s.unit || s.description || "—" }}</span>
              </div>
            </div>
          </div>
          <div class="cluster-links">
            <h3>{{ s("productCategory.explore.title", "Explore") }}</h3>
            <RouterLink to="/factory" class="cluster-link">{{ s("productCategory.factory.link", "Our Factory") }}</RouterLink>
            <RouterLink to="/about" class="cluster-link">{{ s("productCategory.about.link", "About YQ Wire Mesh") }}</RouterLink>
          </div>
        </aside>

        <main class="category-main">
          <GeoContentSections :sections="contentSections" />
          <div v-if="products.length" class="product-list">
            <RouterLink
              v-for="p in products"
              :key="p.id"
              class="product-item"
              :to="`/products/${p.categorySlug || category.slug}/${p.slug}`"
            >
              <div
                class="p-img yq-zoom-bg"
                v-if="p.imageUrl"
                :style="{ '--yq-zoom-image': `url(${p.imageUrl})` }"
              />
              <div class="p-img empty" v-else />
              <div class="p-info">
                <h4>{{ p.name }}</h4>
                <span class="product-link">View details →</span>
              </div>
            </RouterLink>
          </div>
          <div v-else class="empty-state">
            <p>{{ s("productCategory.empty", "No products listed in this category yet. Contact us for available specifications and quotes.") }}</p>
          </div>
        </main>
      </div>
    </div>
    <div class="yq-container page-section not-found" v-else-if="!loading">
      <h1>{{ s("productCategory.notFound.title", "Category not found") }}</h1>
      <p>{{ s("productCategory.notFound.desc", "The requested product category is not available.") }}</p>
      <RouterLink to="/products" class="btn-primary">{{ s("productCategory.notFound.back", "Back to Products") }}</RouterLink>
    </div>
    <PublicFooter />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useHead } from "@unhead/vue";
import { useRoute, RouterLink } from "vue-router";
import PublicHeader from "../../components/PublicHeader.vue";
import PublicFooter from "../../components/PublicFooter.vue";
import GeoContentSections from "../../components/GeoContentSections.vue";
import { parseContentSections } from "../../composables/contentSections";
import { categoryPageSchema } from "../../composables/useMeta";
import { useSsrData } from "../../composables/useSsrData";

const { data: settings } = useSsrData<Record<string, string>>("productCategory.settings", async () => await api.settings.publicGet(), {})
const s = (k: string, fallback: string) => settings.value[k] || fallback
import { api } from "../../api";

const route = useRoute();

interface CategoryPageData {
  category: any;
  products: any[];
}

const { data: pageData, loading } = useSsrData<CategoryPageData>(
  "categoryPage",
  async () => {
    try {
      const res = await api.categories.getBySlug(route.params.categorySlug as string);
      return {
        category: res?.category || null,
        products: Array.isArray(res?.products) ? res.products : [],
      };
    } catch {
      return { category: null, products: [] };
    }
  },
  { category: null, products: [] }
);

const category = computed(() => pageData.value.category);
const products = computed(() => pageData.value.products);
const contentSections = computed(() => parseContentSections(category.value?.contentSections));

const specDefs = computed(() => {
  const raw = parseJson(category.value?.specs);
  if (Array.isArray(raw)) {
    return raw.filter((item: any) => item && item.enabled !== false && item.name);
  }
  return [];
});

// 数据驱动的 head：分类名进入标题与描述，结构化数据在分类就绪后注入。
useHead({
  title: () =>
    category.value
      ? `${category.value.nameEn} - Products | YQ Wire Mesh`
      : "Products Category - YQ Wire Mesh",
  meta: () =>
    category.value
      ? [
          {
            name: "description",
            content:
              category.value.description ||
              `Browse ${category.value.nameEn || "this category"} products from YQ Wire Mesh with full specifications.`,
          },
        ]
      : [],
  script: () =>
    category.value
      ? [
          {
            type: "application/ld+json",
            innerHTML: JSON.stringify(categoryPageSchema(category.value, products.value)),
          },
        ]
      : [],
});

function parseJson(value: any): any {
  if (!value) return null;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
</script>

<style scoped>
.page-hero { padding: 56px 0 40px; background: #f6f8f6; }
.page-hero .yq-kicker { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--yq-red); margin-bottom: 12px; }
.page-hero h1 { font-size: 34px; line-height: 1.25; margin: 0 0 12px; color: var(--yq-gray-900); }
.page-hero p { font-size: 15px; line-height: 1.6; color: var(--yq-gray-600); max-width: 720px; margin: 0; }
.page-section { padding: 32px 0 72px; }
.crumbs { font-size: 13px; color: var(--yq-gray-500); margin-bottom: 28px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.crumbs a { color: var(--yq-gray-600); text-decoration: none; }
.crumbs a:hover { color: var(--yq-red); }
.crumbs .sep { color: var(--yq-gray-300); }
.crumbs .current { color: var(--yq-gray-900); font-weight: 600; }
.category-grid { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 48px; align-items: start; }
.category-side { position: sticky; top: 24px; }
.specs-block { margin-bottom: 32px; }
.specs-block h3, .cluster-links h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: var(--yq-gray-400); margin-bottom: 14px; }
.spec-list { border-top: 1px solid var(--yq-gray-200); }
.spec-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 12px 0; border-bottom: 1px solid var(--yq-gray-200); font-size: 13px; }
.spec-label { font-weight: 600; color: var(--yq-gray-800); }
.spec-value { color: var(--yq-gray-600); }
.cluster-links { display: flex; flex-direction: column; gap: 10px; }
.cluster-link { display: inline-block; font-size: 14px; color: var(--yq-gray-700); text-decoration: none; padding: 10px 14px; border: 1px solid var(--yq-gray-200); border-radius: 4px; transition: border-color 0.2s, color 0.2s; }
.cluster-link:hover { border-color: var(--yq-red); color: var(--yq-red); }
.product-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.product-item { display: flex; flex-direction: column; background: #fff; border: 1px solid var(--yq-gray-200); overflow: hidden; text-decoration: none; transition: border-color 0.25s ease, box-shadow 0.25s ease; }
.product-item:hover { border-color: #c9d9cc; box-shadow: 0 8px 24px rgba(20, 40, 24, 0.08); }
.p-img { aspect-ratio: 16 / 10; background: var(--yq-gray-200); background-size: cover; background-position: center; }
.p-img.empty { background: repeating-linear-gradient(45deg, var(--yq-gray-100), var(--yq-gray-100) 10px, var(--yq-gray-200) 10px, var(--yq-gray-200) 20px); }
.p-info { flex: 1; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 20px; border-top: 1px solid var(--yq-gray-200); }
.p-info h4 { font-size: 20px; line-height: 1.3; margin: 0; color: var(--yq-gray-900); }
.product-link { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--yq-red); white-space: nowrap; }
.empty-state { padding: 48px; text-align: center; color: var(--yq-gray-600); background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 4px; }
.not-found { text-align: center; padding: 80px 0; }
.not-found h1 { font-size: 28px; color: var(--yq-gray-900); margin-bottom: 12px; }
.not-found p { color: var(--yq-gray-600); margin-bottom: 24px; }
.btn-primary { display: inline-block; background: var(--yq-red); color: #fff; padding: 12px 28px; border-radius: 4px; text-decoration: none; font-weight: 600; font-size: 14px; }
.btn-primary:hover { background: var(--yq-red-light); }
@media (max-width: 900px) {
  .category-grid { grid-template-columns: 1fr; gap: 32px; }
  .category-side { position: static; }
}
@media (max-width: 720px) {
  .product-list { grid-template-columns: 1fr; }
  .p-img { aspect-ratio: 4 / 3; }
  .page-hero h1 { font-size: 26px; }
}
</style>
