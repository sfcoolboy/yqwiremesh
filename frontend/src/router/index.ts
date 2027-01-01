import { createRouter, createWebHistory } from "vue-router";
import { hasPermission, firstAllowedPath } from "../utils/auth";
import type { RouteRecordRaw, RouterHistory } from "vue-router";

const ROUTE_PERMISSIONS: Array<{ prefix: string; permission: string }> = [
  { prefix: "/admin/dashboard", permission: "dashboard.view" },
  { prefix: "/admin/inquiries", permission: "inquiry.view" },
  { prefix: "/admin/categories/params", permission: "params.manage" },
  { prefix: "/admin/categories", permission: "category.view" },
  { prefix: "/admin/navigation", permission: "navigation.view" },
  { prefix: "/admin/faq", permission: "faq.view" },
  { prefix: "/admin/products", permission: "product.view" },
  { prefix: "/admin/news", permission: "news.view" },
  { prefix: "/admin/image-manager", permission: "image.view" },
  { prefix: "/admin/docs", permission: "docs.view" },
  { prefix: "/admin/users", permission: "user.view" },
  { prefix: "/admin/roles", permission: "role.view" },
  { prefix: "/admin/content/home", permission: "settings.view" },
  { prefix: "/admin/page-config/about", permission: "settings.view" },
  { prefix: "/admin/page-config/contact", permission: "settings.view" },
  { prefix: "/admin/page-config/news", permission: "settings.view" },
  { prefix: "/admin/page-config/company", permission: "settings.view" },

  { prefix: "/admin/email-settings", permission: "email.view" },
  { prefix: "/admin/audit-logs", permission: "audit.view" },
];

function routePermission(path: string): string | null {
  const matched = ROUTE_PERMISSIONS.find((item) => path === item.prefix || path.startsWith(item.prefix + "/"));
  return matched ? matched.permission : null;
}
export const routes: RouteRecordRaw[] = [
  { path: "/", name: "Home", component: () => import("../views/Public/Home.vue") },
  { path: "/products", name: "Products", component: () => import("../views/Public/Products.vue") },
  { path: "/products/:categorySlug", name: "ProductCategory", component: () => import("../views/Public/ProductCategory.vue") },
  { path: "/products/:categorySlug/:productSlug", name: "ProductDetail", component: () => import("../views/Public/ProductDetail.vue") },
  { path: "/factory", name: "Factory", component: () => import("../views/Public/Factory.vue") },
  { path: "/news", name: "News", component: () => import("../views/Public/News.vue") },
  { path: "/news/:newsSlug", name: "NewsDetail", component: () => import("../views/Public/NewsDetail.vue") },
  { path: "/about", name: "About", component: () => import("../views/Public/About.vue") },
  { path: "/contact", name: "Contact", component: () => import("../views/Public/ContactUs.vue") },
  { path: "/contact-us", redirect: "/contact" },
  { path: "/about/faq", name: "Faq", component: () => import("../views/Public/Faq.vue") },
  { path: "/about/:pageSlug", name: "CustomPage", component: () => import("../views/Public/CustomPage.vue") },
  { path: "/admin/login", name: "AdminLogin", component: () => import("../views/Admin/Login.vue") },
  { path: "/product-preview", name: "AdminProductPreview", component: () => import("../views/Admin/ProductPreview.vue"), meta: { public: false, preview: true } },
  {
    path: "/admin",
    component: () => import("../layouts/AdminLayout.vue"),
    meta: { public: false },
    children: [
      { path: "", redirect: "/admin/dashboard" },
      { path: "dashboard", name: "Dashboard", component: () => import("../views/Admin/Dashboard.vue") },
      { path: "inquiries", name: "Inquiries", component: () => import("../views/Admin/Inquiries.vue") },
      { path: "categories", name: "Categories", component: () => import("../views/Admin/Categories.vue") },
      { path: "categories/params", name: "AdminProductParams", component: () => import("../views/Admin/ProductParams.vue") },
      { path: "categories/:id/detail-config", name: "AdminCategoryDetailConfig", component: () => import("../views/Admin/CategoryDetailConfig.vue") },
      { path: "navigation", name: "AdminNavigation", component: () => import("../views/Admin/Navigation.vue") },
      { path: "faq", name: "AdminFaq", component: () => import("../views/Admin/Faq.vue") },

      { path: "products", name: "AdminProducts", component: () => import("../views/Admin/Products.vue") },
      { path: "products/new", name: "AdminProductNew", component: () => import("../views/Admin/ProductEdit.vue") },
      { path: "products/:id", name: "AdminProductEdit", component: () => import("../views/Admin/ProductEdit.vue") },
      { path: "news", name: "AdminNews", component: () => import("../views/Admin/News.vue") },
      { path: "news/new", name: "AdminNewsNew", component: () => import("../views/Admin/NewsEdit.vue") },
      { path: "news/:id", name: "AdminNewsEdit", component: () => import("../views/Admin/NewsEdit.vue") },
      { path: "home-news", redirect: "/admin/content/home?block=news" },
      { path: "image-manager", name: "AdminImageManager", component: () => import("../views/Admin/ImageManager.vue") },
      { path: "docs", name: "AdminDocs", component: () => import("../views/Admin/Docs.vue") },
      { path: "docs/:id", name: "AdminDocReader", component: () => import("../views/Admin/DocReader.vue") },
      { path: "users", name: "Users", component: () => import("../views/Admin/Users.vue") },
      { path: "roles", name: "AdminRoles", component: () => import("../views/Admin/Roles.vue") },
      { path: "content/home", name: "AdminHomeContent", component: () => import("../views/Admin/HomeContent.vue") },
    { path: "page-config/about", name: "AdminAboutSettings", component: () => import("../views/Admin/AboutConfig.vue") },
    { path: "page-config/contact", name: "AdminContactSettings", component: () => import("../views/Admin/ContactConfig.vue") },
    { path: "page-config/news", name: "AdminNewsSettings", component: () => import("../views/Admin/NewsConfig.vue") },
    { path: "page-config/company", name: "AdminCompanySettings", component: () => import("../views/Admin/CompanyConfig.vue") },
    { path: "system", name: "AdminSystemSettings", component: () => import("../views/Admin/SystemSettings.vue") },
    {
      path: "products/page-config",
      redirect: () => ({ path: "/admin/products", query: { tab: "copy" } }),
    },
    {
      path: "settings",
      redirect: (to) => {
        const tab = typeof to.query.tab === "string" ? to.query.tab : ""
        if (tab === "home") return { path: "/admin/system", query: { tab: "company" } }
        if (tab === "products") return { path: "/admin/products", query: { tab: "copy" } }
        return { path: "/admin/system", query: { tab: "global" } }
      },
    },
      { path: "email-settings", name: "AdminEmailSettings", component: () => import("../views/Admin/EmailSettings.vue") },
      { path: "audit-logs", name: "AdminAuditLogs", component: () => import("../views/Admin/AuditLogs.vue") },
    ],
  },
  { path: "/:groupSlug", name: "GroupLanding", component: () => import("../views/Public/GroupLanding.vue") },
];

// 工厂化：CSR 用 createWebHistory，SSR（构建期预渲染）传 createMemoryHistory，
// 避免模块顶层直接调用 createWebHistory 在 node 环境下访问 window 而崩溃。
export function createAppRouter(history?: RouterHistory) {
  const router = createRouter({
    history: history || createWebHistory(),
    routes,
    scrollBehavior: (to, _from, savedPosition) => {
      if (savedPosition) return savedPosition
      if (to.hash) return { el: to.hash, top: 96 }
      return { top: 0 }
    },
  });

  router.beforeEach((to) => {
    // SSR 无 localStorage，跳过鉴权守卫（构建期只渲染公共路由）。
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("yqmetals_token");
    if (to.name === "AdminProductPreview") {
      if (!token) return { name: "AdminLogin", query: { expired: "1" } };
      if (!hasPermission("product.view")) return { path: firstAllowedPath() };
      return true;
    }
    if (to.path.startsWith("/admin") && to.name !== "AdminLogin" && !token) {
      return { name: "AdminLogin", query: { expired: "1" } };
    }
    if (to.name === "AdminLogin" && token) {
      return { path: firstAllowedPath() };
    }
    if (to.name === "AdminCategoryDetailConfig") {
      if (!hasPermission("category.view") || !hasPermission("category.detailConfig")) {
        const fallback = firstAllowedPath();
        if (fallback !== to.path && fallback !== "/admin/login") {
          return { path: fallback };
        }
        return { name: "AdminLogin", query: { expired: "1" } };
      }
      return true;
    }
    if (to.path === "/admin/categories" && !hasPermission("category.view") && hasPermission("faq.view")) {
      return true;
    }
    if (to.path === "/admin/system" || to.path.startsWith("/admin/system/")) {
      if (!hasPermission("system.view") && !hasPermission("settings.view")) {
        const fallback = firstAllowedPath();
        if (fallback !== to.path && fallback !== "/admin/login") return { path: fallback };
        return { name: "AdminLogin", query: { expired: "1" } };
      }
      return true;
    }
    const required = routePermission(to.path);
    if (required && !hasPermission(required)) {
      const fallback = firstAllowedPath();
      if (fallback !== to.path && fallback !== "/admin/login") {
        return { path: fallback };
      }
      return { name: "AdminLogin", query: { expired: "1" } };
    }
  });

  return router;
}


