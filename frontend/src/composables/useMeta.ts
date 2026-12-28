import { useRoute } from "vue-router";
import { useHead } from "@unhead/vue";
import { parseContentSections } from "./contentSections";
import { descriptionPlainText } from "../utils/description";

// 构建期由 .env 里的 VITE_BASE_URL 注入；本地或 CI 未配时回退到正式域名。
// 运行时 baseUrl() 还会用 window.location.origin 再兜底一次，所以 og:image 等
// 绝对 URL 始终跟随实际访问域名，不会写成旧域名 yqmetals.com。
const BASE_URL = import.meta.env.VITE_BASE_URL || "https://www.yqwiremesh.com";
const HERO_IMAGE = "/uploads/545dd1ab-3e26-4c18-a624-c24002a1bb59.png";

// Approximate coordinates of the factory in Anping County, Hebei.
const ANPING = { latitude: 38.23, longitude: 115.67 };

// Route-specific hero image, used for og:image and twitter:image.
const ROUTE_IMAGE: Record<string, string | undefined> = {
  Home: BASE_URL + HERO_IMAGE,
  About: BASE_URL + HERO_IMAGE,
};

const PAGE_META: Record<string, { title: string; description: string }> = {
  Home: {
    title: "Anping Yuanquan Metals Int'l Co., Ltd. | Steel Grating & Galvanized Wire",
    description: "China-based manufacturer and exporter of steel grating and galvanized steel wire. Serving customers worldwide since 2005. ISO-certified quality, OEM/ODM support.",
  },
  Products: {
    title: "Products | Steel Grating & Wire Mesh - YQ Wire Mesh",
    description: "Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.",
  },
  ProductDetail: {
    title: "Product Details - YQ Wire Mesh",
    description: "View detailed specifications for our industrial metal products.",
  },
  ProductCategory: {
    title: "Products Category - YQ Wire Mesh",
    description:
      "Browse products in this category from YQ Wire Mesh. Steel grating and galvanized steel wire solutions with full specifications.",
  },
  Factory: {
    title: "Our Factory | Manufacturing Facility Tour - YQ Wire Mesh",
    description: "Tour our 20,000 m2 production facility No. 229, Chengnan Industrial Park, Anping County, Hebei. CNC cutting, automated welding, and hot-dip galvanizing capabilities.",
  },
  News: {
    title: "News & Insights | Industry Updates - YQ Wire Mesh",
    description: "Latest company news, industry trends, and exhibition highlights from Anping Yuanquan Metals.",
  },
  NewsDetail: {
    title: "News Article - YQ Wire Mesh",
    description: "Company update and industry insights from YQ Wire Mesh.",
  },
  About: {
    title: "About Us | YQ Wire Mesh - Steel Grating Manufacturer Since 2005",
    description: "Learn about Anping Yuanquan Metals Int'l Co., Ltd. - a professional steel grating and wire mesh manufacturer and exporter based in Anping, China.",
  },
};

// Breadcrumb labels that resolve to a fixed path; the last trail item always
// uses the current route.
const CRUMB_PATHS: Record<string, string> = {
  Home: "/",
  Products: "/products",
  ProductDetail: "/products",
  ProductCategory: "/products",
  Factory: "/factory",
  News: "/news",
  NewsDetail: "/news",
  About: "/about",
};

function baseUrl(): string {
  return (typeof window !== "undefined" && window.location.origin) || BASE_URL;
}

// 自引用 canonical：固定到 BASE_URL 主机，路径统一小写、去尾斜杠（根路径 "/" 除外），
// 并丢弃全部查询参数，把 ?page=、?utm_*、筛选参数等归并到干净规范 URL。
function canonicalUrl(routePath: string): string {
  const path = routePath.toLowerCase();
  const trimmed = path.length > 1 ? path.replace(/\/+$/, "") : path;
  return `${BASE_URL}${trimmed}`;
}

// Mirrors the two helpers in ProductDetail.vue so the JSON-Ld values read
// exactly like the specification table shown to the visitor.
function parseSpecs(value: any): any {
  if (!value) return null;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function formatSpecValue(value: any, unit?: string): string {
  if (value === undefined || value === null || value === "") return "";
  const text = String(value).trim();
  if (!unit || !text) return text;
  return text.toLowerCase().includes(String(unit).toLowerCase()) ? text : `${text} ${unit}`;
}

function routeCrumbs(name: string): string[] {
  switch (name) {
    case "Products":
      return ["Home", "Products"];
    case "ProductCategory":
      return ["Home", "Products"];
    case "Factory":
      return ["Home", "Factory"];
    case "News":
      return ["Home", "News"];
    default:
      return ["Home"];
  }
}

export function organization(settings?: Record<string, string>): Record<string, unknown> {
  const base = baseUrl();
  const name = settings?.["company.name"] || "Anping Yuanquan Metals Int'l Co., Ltd.";
  const alternateName = settings?.["company.trading.name"] || "YQ Wire Mesh";
  const phone = settings?.["company.phone"];
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    alternateName,
    url: base + "/",
    description:
      "Manufacturer and exporter of steel grating and galvanized steel wire based No. 229, Chengnan Industrial Park, Anping County, Hebei, China. Serving customers worldwide since 2005.",
    email: "sales@yqwiremesh.com",
    foundingDate: "2005",
    address: {
      "@type": "PostalAddress",
      streetAddress: "No. 229, Chengnan Industrial Park",
      addressLocality: "Anping County",
      addressRegion: "Hebei",
      addressCountry: "CN",
    },
    logo: base + HERO_IMAGE,
    sameAs: ["https://www.linkedin.com/company/yqmetals"],
    ...(phone ? { telephone: phone } : {}),
    ...(settings?.["company.certifications"]
      ? { award: settings["company.certifications"].split(",").map((s) => s.trim()).filter(Boolean) }
      : {}),
    ...(settings?.["company.annual.capacity"] || settings?.["company.factory.area"]
      ? { additionalProperty: [
          ...(settings?.["company.annual.capacity"]
            ? [{ "@type": "PropertyValue", name: "Annual production capacity", value: settings["company.annual.capacity"] }]
            : []),
          ...(settings?.["company.factory.area"]
            ? [{ "@type": "PropertyValue", name: "Factory area", value: settings["company.factory.area"] }]
            : []),
        ]}
      : {}),
  };
}

export function localBusiness(settings?: Record<string, string>): Record<string, unknown> {
  const base = baseUrl();
  const org = organization(settings);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: org.name,
    alternateName: org.alternateName,
    url: base + "/",
    email: org.email,
    address: org.address,
    geo: { "@type": "GeoCoordinates", latitude: ANPING.latitude, longitude: ANPING.longitude },
    sameAs: org.sameAs,
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday"],
      opens: "09:00",
      closes: "18:00",
    },
  };
}

export function breadcrumb(trail: string[], routePath: string): Record<string, unknown> {
  const base = baseUrl();
  const elements = trail.map((label, i) => {
    const path = i === trail.length - 1 ? routePath : CRUMB_PATHS[label] || "/";
    return { "@type": "ListItem", position: i + 1, name: label, item: base + path };
  });
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: elements };
}

export function faqPage(faqs: { q: string; a: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function productSchema(product: any, category: any): Record<string, unknown>[] {
  const base = baseUrl();
  const sections = parseContentSections(product.contentSections);
  const description = descriptionPlainText(product.description || sections?.definition);
  const defs: any[] = (parseSpecs(category?.specs) as any[]) || [];
  const defMap = new Map<string, any>();
  defs.forEach((d: any) => {
    if (d && d.id != null) defMap.set(String(d.id), d);
  });
  const raw: any = parseSpecs(product.specs);
  const additional: unknown[] = [];
  if (raw && typeof raw === "object") {
    Object.entries(raw).forEach(([key, value]: [string, any]) => {
      const def = defMap.get(key) || {};
      const text = formatSpecValue(value, def.unit);
      if (def.name && text) {
        additional.push({ "@type": "PropertyValue", name: def.name, value: text, unitText: def.unit });
      }
    });
  }
  const image = product.imageUrl ? base + product.imageUrl : undefined;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      ...(description ? { description } : {}),
      ...(image ? { image } : {}),
      ...(category?.nameEn ? { category: category.nameEn } : {}),
      manufacturer: { "@type": "Organization", name: "Anping Yuanquan Metals Int'l Co., Ltd.", url: base + "/" },
      ...(additional.length ? { additionalProperty: additional } : {}),
    },
    breadcrumb(["Home", "Products", product.name], `/products/${product.categorySlug}/${product.slug}`),
    ...(sections?.faqs.length ? [faqPage(sections.faqs)] : []),
  ];
}

export function newsArticle(news: any): Record<string, unknown>[] {
  const base = baseUrl();
  const isoDate = (v: string | undefined): string | undefined => (v ? new Date(v).toISOString().split("T")[0] : undefined);
  const published = isoDate(news.publishDate);
  const image = news.coverImageUrl ? base + news.coverImageUrl : undefined;
  return [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: news.title,
      description: news.summary,
      datePublished: published,
      dateModified: isoDate(news.updateTime) || published,
      author: news.author
        ? { "@type": "Person", name: news.author }
        : { "@type": "Organization", name: "Anping Yuanquan Metals Int'l Co., Ltd." },
      publisher: {
        "@type": "Organization",
        name: "Anping Yuanquan Metals Int'l Co., Ltd.",
        logo: { "@type": "ImageObject", url: base + HERO_IMAGE },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": base + `/news/${news.slug}` },
      ...(image ? { image } : {}),
      articleBody: toPlainText(news.content),
    },
    breadcrumb(["Home", "News", news.title], `/news/${news.slug}`),
  ];
}

// 分类落地页结构化数据：CollectionPage 聚合该分类下产品列表，配套 BreadcrumbList，
// 与分类落地页 URL 一致，帮助爬虫理解分类-产品层级关系。
export function categoryPageSchema(category: any, products: any[]): Record<string, unknown>[] {
  const base = baseUrl();
  const sections = parseContentSections(category?.contentSections);
  const description = category?.description || sections?.definition;
  const slug = category?.slug;
  const path = slug ? `/products/${slug}` : "/products";
  const items = (products || [])
    .filter((p) => p && p.slug)
    .map((p, i) => ({
      "@type": "Product",
      position: i + 1,
      name: p.name,
      url: `${base}/products/${p.categorySlug || slug}/${p.slug}`,
    }));
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: category?.nameEn,
      ...(description ? { description } : {}),
      url: base + path,
      ...(items.length ? { itemListElement: items } : {}),
    },
    breadcrumb(["Home", "Products", category?.nameEn || "Category"], path),
    ...(sections?.faqs.length ? [faqPage(sections.faqs)] : []),
  ];
}

// News content is stored as rich HTML, but Schema.org articleBody must be
// plain text. Strip tags and decode the most common HTML entities.
export function toPlainText(html: unknown): string {
  if (typeof html !== "string") return "";

  if (typeof DOMParser !== "undefined") {
    try {
      const text = new DOMParser().parseFromString(html, "text/html").body.textContent;
      return text ? text.replace(/\s+/g, " ").trim() : "";
    } catch {
      // Fall through to the regex path if the browser parser rejects the input.
    }
  }

  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// 路由级 head 注入：用 unhead useHead 在 SSR/CSR 下统一注入 title/description/
// canonical/og/twitter 与静态结构化数据。数据驱动的 schema（Home FAQ、产品、
// 新闻）由各页面组件用 useHead 自行注入。
function staticSchema(name: string, routePath: string): Record<string, unknown> | Record<string, unknown>[] | null {
  switch (name) {
    case "Home":
    case "ProductDetail":
    case "NewsDetail":
    case "About":
      return null;
    default:
      return breadcrumb(routeCrumbs(name), routePath);
  }
}

export function useRouteMeta() {
  const route = useRoute();
  const isProductPreview = () => route.name === "AdminProductPreview";
  useHead({
    title: () => {
      if (isProductPreview()) return "产品预览 | YQ Wire Mesh";
      const meta = PAGE_META[route.name as string];
      return meta?.title;
    },
    meta: () => {
      if (isProductPreview()) return [{ name: "robots", content: "noindex, nofollow" }];
      const name = route.name as string;
      const meta = PAGE_META[name];
      if (!meta) return [];
      const image = ROUTE_IMAGE[name];
      return [
        { name: "description", content: meta.description },
        {
          name: "keywords",
          content: "steel grating manufacturer, galvanized steel wire, hot dip galvanized grating, wire mesh supplier China, industrial metal products, Anping Yuanquan Metals",
        },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.description },
        { property: "og:type", content: "website" },
        { name: "twitter:title", content: meta.title },
        { name: "twitter:description", content: meta.description },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ];
    },
    link: () => (isProductPreview() ? [] : [{ rel: "canonical", href: canonicalUrl(route.path) }]),
    script: () => {
      if (isProductPreview()) return [];
      const schema = staticSchema(route.name as string, route.path);
      return schema
        ? [{ type: "application/ld+json", innerHTML: JSON.stringify(schema) }]
        : [];
    },
  });
}
