import { createRouter, createWebHistory } from "vue-router";
import type { RouteRecordRaw, RouterHistory } from "vue-router";

export const routes: RouteRecordRaw[] = [
  { path: "/", name: "Home", component: () => import("../views/Public/Home.vue") },
  { path: "/products", name: "Products", component: () => import("../views/Public/Products.vue") },
  { path: "/products/:categorySlug", name: "ProductCategory", component: () => import("../views/Public/ProductCategory.vue") },
  { path: "/products/:categorySlug/:productSlug", name: "ProductDetail", component: () => import("../views/Public/ProductDetail.vue") },
  { path: "/factory", name: "Factory", component: () => import("../views/Public/Factory.vue") },
  { path: "/news", name: "News", component: () => import("../views/Public/News.vue") },
  { path: "/news/:newsSlug", name: "NewsDetail", component: () => import("../views/Public/NewsDetail.vue") },
  { path: "/about", name: "About", component: () => import("../views/Public/About.vue") },
  { path: "/admin/login", name: "AdminLogin", component: () => import("../views/Admin/Login.vue") },
  {
    path: "/admin",
    component: () => import("../layouts/AdminLayout.vue"),
    meta: { public: false },
    children: [
      { path: "", redirect: "/admin/dashboard" },
      { path: "dashboard", name: "Dashboard", component: () => import("../views/Admin/Dashboard.vue") },
      { path: "inquiries", name: "Inquiries", component: () => import("../views/Admin/Inquiries.vue") },
      { path: "categories", name: "Categories", component: () => import("../views/Admin/Categories.vue") },
      { path: "products", name: "AdminProducts", component: () => import("../views/Admin/Products.vue") },
      { path: "news", name: "AdminNews", component: () => import("../views/Admin/News.vue") },
      { path: "image-manager", name: "AdminImageManager", component: () => import("../views/Admin/ImageManager.vue") },
      { path: "docs", name: "AdminDocs", component: () => import("../views/Admin/Docs.vue") },
      { path: "docs/:id", name: "AdminDocReader", component: () => import("../views/Admin/DocReader.vue") },
      { path: "users", name: "Users", component: () => import("../views/Admin/Users.vue") },
      { path: "settings", name: "AdminSettings", component: () => import("../views/Admin/Settings.vue") },
      { path: "email-settings", name: "AdminEmailSettings", component: () => import("../views/Admin/EmailSettings.vue") },
      { path: "audit-logs", name: "AdminAuditLogs", component: () => import("../views/Admin/AuditLogs.vue") },
    ],
  },
];

// 工厂化：CSR 用 createWebHistory，SSR（构建期预渲染）传 createMemoryHistory，
// 避免模块顶层直接调用 createWebHistory 在 node 环境下访问 window 而崩溃。
export function createAppRouter(history?: RouterHistory) {
  const router = createRouter({
    history: history || createWebHistory(),
    routes,
    scrollBehavior: () => ({ top: 0 }),
  });

  router.beforeEach((to) => {
    // SSR 无 localStorage，跳过鉴权守卫（构建期只渲染公共路由）。
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("yqmetals_token");
    if (to.path.startsWith("/admin") && to.name !== "AdminLogin" && !token) {
      return { name: "AdminLogin", query: { expired: "1" } };
    }
    if (to.name === "AdminLogin" && token) {
      return { name: "Dashboard" };
    }
  });

  return router;
}
