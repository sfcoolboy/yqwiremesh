<template>
  <div class="a-page">
    <PageHeader :title="pageTitle" :desc="pageDesc">
      <button v-if="canEdit" type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存文案' }}
      </button>
    </PageHeader>

    <div class="a-stack">
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>
      <p v-if="saved" class="a-success-text" role="status">文案已保存，网站将在约 2-10 分钟内自动更新。</p>

      <div v-if="visibleTabs.length > 1" class="copy-tabs a-groove">
        <button
          v-for="tab in visibleTabs"
          :key="tab.key"
          type="button"
          class="copy-tab"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >{{ tab.label }}</button>
      </div>

      <div v-if="isAboutPage" class="about-links">
        <div class="about-company">
          <span class="about-company-title">公司数据（只读）</span>
          <span class="about-company-item">年产能：{{ form['company.annual.capacity'] || '未填写' }}</span>
          <span class="about-company-item">工厂面积：{{ form['company.factory.area'] || '未填写' }}</span>
          <span class="about-company-item">认证：{{ form['company.certifications'] || '未填写' }}</span>
          <span class="about-company-item">主营产品：{{ form['company.products'] || '未填写' }}</span>
        </div>
        <div class="about-link-actions">
          <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/settings?tab=global">前往公司信息</RouterLink>
          <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/image-manager?tab=hero">更换主图</RouterLink>
          <a class="a-btn a-btn-text a-btn-sm" href="/about" target="_blank" rel="noopener">查看前台 About</a>
        </div>
      </div>


      <Panel v-if="activeTabData.seo?.length" title="SEO 标题与描述" meta="搜索结果页展示">
        <p class="panel-hint">搜索引擎结果页显示的标题和描述，留空时使用页面默认值。</p>
        <div class="a-form-grid">
          <label v-for="field in activeTabData.seo" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
            <span class="a-field-label">{{ field.label }}</span>
            <textarea v-if="field.type === 'textarea'" v-model="form[field.key]" class="a-textarea" :rows="field.rows || 2" />
            <input v-else v-model="form[field.key]" class="a-input" />
            <button type="button" class="a-btn a-btn-text reset-field" @click="resetField(field)">恢复默认</button>
          </label>
        </div>
      </Panel>

      <div class="copy-columns">
        <Panel v-for="card in activeTabData.cards.filter((c) => visibleFields(c).length)" :key="card.title" :title="card.title" :meta="card.desc || ''">
          <div class="a-form-grid">
            <label v-for="field in visibleFields(card)" :key="field.key" class="a-field" :class="{ 'is-wide': field.type === 'textarea' }">
              <span class="a-field-label">{{ field.label }}</span>
              <textarea
                v-if="field.type === 'textarea'"
                v-model="form[field.key]"
                class="a-textarea"
                :rows="field.rows || 2"
                :placeholder="field.placeholder || ''"
              />
              <input v-else v-model="form[field.key]" class="a-input" :placeholder="field.placeholder || ''" />
              <button type="button" class="a-btn a-btn-text reset-field" @click="resetField(field)">恢复默认</button>
            </label>
          </div>
        </Panel>
      </div>

      <div v-if="rebuild" class="a-surface rebuild-bar">
        <StatusTag :tone="rebuildTone === 'failed' ? 'danger' : (rebuildTone === 'warn' ? 'neutral' : 'ok')">{{ rebuildLabel }}</StatusTag>
        <span class="rebuild-time">最近更新：{{ rebuildTime }}</span>
        <span v-if="rebuildStale" class="rebuild-hint">（历史记录，当前线上版本不受影响）</span>
        <button v-if="rebuild.status === 'FAILED' && canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="retryRebuild">重试</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { api } from '../../api'
import PageHeader from '../../components/Admin/PageHeader.vue'
import Panel from '../../components/Admin/Panel.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'
import { hasPermission } from '../../utils/auth'

type FieldType = 'text' | 'textarea'
interface CopyField {
  key: string
  label: string
  type?: FieldType
  default: string
  placeholder?: string
  rows?: number
}
interface CopyCard {
  title: string
  desc?: string
  fields: CopyField[]
}
interface CopyTab {
  key: string
  label: string
  seo?: CopyField[]
  cards: CopyCard[]
}

const f = (key: string, label: string, def: string, type: FieldType = 'text', placeholder = '', rows = 2): CopyField =>
  ({ key, label, default: def, type, placeholder, rows })

const UNUSED_KEYS = new Set<string>([
  'global.header.nav.contact',
  'global.footer.desc',
  'global.floating.cta',
  'global.inquiry.desc',
  'global.inquiry.product.ph',
  'global.inquiry.phone.ph',
  'global.inquiry.whatsapp.ph',
  'global.inquiry.wechat.ph',
  'home.hero.primaryCta',
  'home.hero.secondaryCta',
  'home.featured.title',
  'home.news.subtitle',
  'company.markets',
  'products.view',
  'products.hero.kicker',
  'products.categories.title',
  'news.hero.kicker',
  'factory.hero.kicker',
  'about.hero.kicker',
  'productCategory.kicker',
  'productCategory.specs.title',
  'productCategory.explore.title',
  'productCategory.factory.link',
  'productCategory.about.link',
  'productDetail.back',
  'about.form.product',
  'about.form.product.placeholder'
])

const visibleFields = (card: CopyCard): CopyField[] => card.fields.filter((field) => !UNUSED_KEYS.has(field.key))


const tabs: CopyTab[] = [
  {
    key: 'global',
    label: '全局文案',
    cards: [
      {
        title: 'Header 文案',
        fields: [
          f('global.header.nav.home', '导航：首页', 'Home'),
          f('global.header.nav.products', '导航：产品', 'Products'),
          f('global.header.nav.factory', '导航：工厂', 'Factory'),
          f('global.header.nav.news', '导航：新闻', 'News'),
          f('global.header.nav.about', '导航：关于', 'About'),
          f('global.header.nav.contact', '导航：联系', 'Contact'),
          f('global.header.menu', '抽屉菜单标题', 'Menu'),
          f('global.header.leaveMessage', '页头/悬浮按钮', 'Leave Your Message'),
        ],
      },
      {
        title: 'Footer 文案',
        fields: [
          f('global.footer.desc', '公司简介', 'Professional metal grating and wire mesh manufacturer since 2005.', 'textarea', '', 2),
          f('global.footer.products.title', 'Products 栏目标题', 'Products'),
          f('global.footer.company.title', 'Company 栏目标题', 'Company'),
          f('global.footer.services.title', 'Services 栏目标题', 'Services'),
          f('global.footer.services.quality', 'Services：Quality Control', 'Quality Control'),
          f('global.footer.services.oem', 'Services：OEM / ODM', 'OEM / ODM Support'),
          f('global.footer.services.cert', 'Services：Certifications', 'Certifications'),
          f('global.footer.services.contact', 'Services：Contact Us', 'Contact Us'),
          f('global.footer.contact.title', 'Contact 栏目标题', 'Contact'),
          f('global.footer.tel', '电话前缀', 'Tel'),
          f('global.footer.emailLabel', '邮箱前缀', 'Email'),
          f('global.footer.email', 'Email', 'sales@yqwiremesh.com'),
          f('global.footer.allProducts', '页脚-全部产品', 'All Products'),
          f('global.footer.copyright', '版权后缀', 'All rights reserved.'),
        ],
      },
      {
        title: '通用 / 悬浮询单',
        desc: '悬浮按钮、询单弹窗与通用标签文案。',
        fields: [
          f('global.breadcrumb.home', '面包屑首页', 'Home'),
          f('global.loading', '加载中提示', 'Loading...'),
          f('global.more', '产品卡-MORE', 'MORE'),
          f('global.readMore', '新闻卡-阅读更多', 'Read more'),
          f('global.backToTop', '返回顶部', 'Back to top'),
          f('global.floating.cta', '悬浮按钮文字', 'Leave Your Message'),
          f('global.inquiry.title', '询单弹窗标题', 'Leave Your Message'),
          f('global.inquiry.desc', '询单弹窗说明', 'Tell us your requirements and we will reply within 24 hours.', 'textarea'),
          f('global.inquiry.name.ph', '占位-姓名', 'Your name *'),
          f('global.inquiry.company.ph', '占位-公司', 'Company'),
          f('global.inquiry.email.ph', '占位-邮箱', 'Email *'),
          f('global.inquiry.product.ph', '占位-意向产品', 'Product of interest'),
          f('global.inquiry.message.ph', '占位-询单内容', 'Specifications, quantity, standard, lead time *'),
          f('global.inquiry.submit', '提交按钮', 'Submit'),
          f('global.inquiry.sending', '提交中', 'Sending...'),
          f('global.inquiry.success', '提交成功', 'Thank you! We will contact you shortly.'),
          f('global.inquiry.error', '提交失败', 'Failed to submit. Please try again.'),
        ],
      },
    ],
  },
  {
    key: 'home',
    label: '公司信息',
    seo: [
      f('seo.home.title', 'SEO 标题', "Anping Yuanquan Metals Int'l Co., Ltd. | Steel Grating & Galvanized Wire"),
      f('seo.home.description', 'SEO 描述', 'China-based manufacturer and exporter of steel grating and galvanized steel wire. Serving customers worldwide since 2005. ISO-certified quality, OEM/ODM support.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: '公司与联系信息',
        desc: '公司联系信息（首页文案与图片已移到「页面内容管理 → 首页内容」）。',
        fields: [
          f('company.phone', '联系电话', ''),
          f('company.address', '公司地址', 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China'),
          f('company.markets', '主要市场', ''),
        ],
      },
      {
        title: '公司信息（GEO）',
        desc: '影响结构化数据与 AI 引用。',
        fields: [
          f('company.name', '公司法定名称', "Anping Yuanquan Metals Int'l Co., Ltd."),
          f('company.trading.name', '品牌/简称', 'YQ Wire Mesh'),
          f('company.certifications', '认证（逗号分隔）', ''),
          f('company.annual.capacity', '年产能', ''),
          f('company.factory.area', '工厂面积', ''),
          f('company.products', '主营产品', '', 'textarea', '', 2),
        ],
      },
    ],
  },
  {
    key: 'products',
    label: '产品页文案',
    seo: [
      f('seo.products.title', 'SEO 标题', 'Products | Steel Grating & Wire Mesh - YQ Wire Mesh'),
      f('seo.products.description', 'SEO 描述', 'Browse our full product range: steel grating and galvanized steel wire. Custom sizes and specifications available.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: '产品列表页',
        desc: '产品卡固定为 3 列、1:1 白底、16px 灰色标题、橙色 MORE；样式不提供可编辑项，避免前后台两套来源。',
        fields: [
          f('products.hero.kicker', '页面徽章', 'Product Range'),
          f('products.hero.title', '页面标题', 'Products'),
          f('products.hero.desc', '页面介绍', 'Explore our full range of metal grating and wire mesh solutions.', 'textarea'),
          f('products.categories.title', 'Categories 标题', 'Categories'),
          f('products.subcategories.title', 'Subcategories 标题', 'Subcategories'),
          f('products.empty', '空状态', 'No products listed yet. Contact us for details.'),
          f('products.all', '全部分类标签', 'All Products'),
          f('products.view', '卡片链接文字', 'View details →'),
        ],
      },
      {
        title: '分类页与详情页',
        fields: [
          f('productCategory.kicker', '分类页徽章', 'Product Category'),
          f('productCategory.specs.title', 'Specifications 标题', 'Specifications'),
          f('productCategory.explore.title', 'Explore 标题', 'Explore'),
          f('productCategory.factory.link', 'Factory 链接文字', 'Our Factory'),
          f('productCategory.about.link', 'About 链接文字', 'About YQ Wire Mesh'),
          f('productCategory.empty', '分类空状态', 'No products listed in this category yet. Contact us for available specifications and quotes.', 'textarea'),
          f('productCategory.notFound.title', '未找到标题', 'Category not found'),
          f('productCategory.notFound.desc', '未找到描述', 'The requested product category is not available.', 'textarea'),
          f('productCategory.notFound.back', '未找到返回按钮', 'Back to Products'),
          f('productDetail.title', '详情页兜底标题', 'Product'),
          f('productDetail.back', '详情页返回文字', '← Back to Products'),
          f('productDetail.specs.title', '详情页规格标题', 'Product Specifications'),
          f('productDetail.overview', '详情页正文标题', 'Product Overview'),
          f('productDetail.quote', '详情页询价按钮', 'Request a Quote'),
          f('productDetail.category', '详情页分类标签', 'Category'),
          f('productDetail.model', '详情页产品编码标签', 'Product'),
          f('productDetail.related', '相关产品标题', 'Related Products'),
          f('productDetail.group.structure', '规格分组：结构尺寸', 'Structure & Dimensions'),
          f('productDetail.group.material', '规格分组：材质表面', 'Material & Finish'),
          f('productDetail.group.performance', '规格分组：性能', 'Performance'),
          f('productDetail.group.packing', '规格分组：包装交付', 'Packaging & Delivery'),
          f('productDetail.group.other', '规格分组：其他', 'Other Specifications'),
        ],
      },
    ],
  },
  {
    key: 'news',
    label: '新闻页文案',
    seo: [
      f('seo.news.title', 'SEO 标题', 'News & Insights | Industry Updates - YQ Wire Mesh'),
      f('seo.news.description', 'SEO 描述', 'Latest company news, industry trends, and exhibition highlights from Anping Yuanquan Metals.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: '新闻列表页',
        fields: [
          f('news.hero.kicker', '页面徽章', 'Latest Information'),
          f('news.hero.title', '页面标题', 'News & Insights'),
          f('news.hero.desc', '页面介绍', 'Company updates, industry trends, and exhibition highlights.', 'textarea'),
          f('news.empty', '空状态', 'No news articles found.'),
          f('news.all', '全部分类标签', 'All'),
          f('news.search.title', '搜索标题', 'Search'),
          f('news.search.placeholder', '搜索占位', 'Search news...'),
          f('news.popular.title', '热门文章标题', 'Popular Posts'),
          f('news.popular.empty', '热门文章空状态', 'No posts yet.'),
        ],
      },
      {
        title: '新闻详情页',
        fields: [
          f('newsDetail.title', '详情页兜底标题', 'News'),
          f('newsDetail.back', '返回文字', '← Back to News'),
          f('newsDetail.related', '相关新闻标题', 'Related News'),
          f('newsDetail.sourcePrefix', '来源前缀', 'Source:'),
          f('newsDetail.authorPrefix', '作者前缀', 'By'),
        ],
      },
    ],
  },
  {
    key: 'faq',
    label: 'FAQ 页文案',
    seo: [
      f('faq.seo.title', 'SEO 标题', 'FAQ | YQ Wire Mesh'),
      f('faq.seo.description', 'SEO 描述', 'Frequently asked questions about YQ Wire Mesh products, specifications, services, delivery and ordering.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: 'FAQ 页面',
        desc: '问答内容在“FAQ 管理”中维护；这里配置页面标题、介绍与空状态。',
        fields: [
          f('faq.hero.title', '页面标题', 'FAQ'),
          f('faq.hero.desc', '页面介绍', 'Answers to common questions about our products, services and ordering.', 'textarea', '', 2),
          f('faq.empty', '空状态文案', 'FAQ content is being updated. Please check back soon or contact our team.', 'textarea', '', 2),
          f('faq.breadcrumb.about', '面包屑：About Us', 'About Us'),
        ],
      },
    ],
  },
  {
    key: 'factory',
    label: '工厂页文案',
    seo: [
      f('seo.factory.title', 'SEO 标题', 'Our Factory | Manufacturing Facility Tour - YQ Wire Mesh'),
      f('seo.factory.description', 'SEO 描述', 'Tour our 20,000 m2 production facility No. 229, Chengnan Industrial Park, Anping County, Hebei. CNC cutting, automated welding, and hot-dip galvanizing capabilities.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: '工厂页 Hero',
        fields: [
          f('factory.hero.kicker', '页面徽章', 'Inside Our Facility'),
          f('factory.hero.title', '页面标题', 'Our Factory'),
          f('factory.hero.desc', '页面介绍', 'See where quality metal products are made — Anping, Hebei, China.', 'textarea'),
        ],
      },
      {
        title: '图库与空状态',
        fields: [
          f('factory.empty', '空状态', 'Factory photos are being updated. Please check back soon.'),
        ],
      },
      {
        title: '工厂能力 / 图库 / CTA',
        fields: [
          f('factory.capabilities.title', '能力区标题', 'Manufacturing Capabilities'),
          f('factory.cap.1.title', '能力 1 标题', 'CNC Cutting'),
          f('factory.cap.1.desc', '能力 1 描述', 'Precision cutting of grating and mesh panels to project dimensions.', 'textarea'),
          f('factory.cap.2.title', '能力 2 标题', 'Automated Welding'),
          f('factory.cap.2.desc', '能力 2 描述', 'Consistent weld quality on high-volume production lines.', 'textarea'),
          f('factory.cap.3.title', '能力 3 标题', 'Hot-dip Galvanizing'),
          f('factory.cap.3.desc', '能力 3 描述', 'Corrosion-resistant zinc coating for long outdoor service life.', 'textarea'),
          f('factory.cap.4.title', '能力 4 标题', 'Quality Inspection'),
          f('factory.cap.4.desc', '能力 4 描述', 'Dimensional, coating and load checks on every production batch.', 'textarea'),
          f('factory.gallery.title', '图库标题', 'Inside the Facility'),
          f('factory.cert.title', '认证区标题', 'Certifications & Standards'),
          f('factory.cta.title', 'CTA 标题', 'Want to visit our factory?'),
          f('factory.cta.desc', 'CTA 描述', 'Contact us to arrange a tour or request the latest production video.', 'textarea'),
          f('factory.cta.button', 'CTA 按钮', 'Contact Us'),
        ],
      },
    ],
  },
  {
    key: 'about',
    label: 'About 页文案',
    seo: [
      f('seo.about.title', 'SEO 标题', 'About Us | YQ Wire Mesh - Steel Grating Manufacturer Since 2005'),
      f('seo.about.description', 'SEO 描述', "Learn about Anping Yuanquan Metals Int'l Co., Ltd. - a professional steel grating and wire mesh manufacturer and exporter based in Anping, China.", 'textarea', '', 3),
    ],
    cards: [
      {
        title: '公司介绍',
        fields: [
          f('about.hero.kicker', '页面徽章', 'Company Profile'),
          f('about.hero.title', '页面标题', 'About YQ Wire Mesh'),
          f('about.hero.desc', '页面介绍', 'Your trusted partner for steel grating and wire mesh solutions.', 'textarea'),
          f('about.who.kicker', 'Who We Are 徽章', 'Company Profile'),
          f('about.who.title', 'Who We Are 标题', 'Who We Are'),
          f('about.who.p1', 'Who We Are 第一段', "Anping Yuanquan Metals Int'l Co., Ltd. is a professional manufacturer and exporter based in Anping County, Hebei Province — known as the 'Hometown of Wire Mesh' in China. Since 2005, we have been producing high-quality steel grating and galvanized steel wire products for clients around the world.", 'textarea', '', 4),
          f('about.who.p2', 'Who We Are 第二段', 'Our factory covers over 20,000 square meters with modern CNC cutting machines, automated welding lines, and hot-dip galvanizing facilities. Every product undergoes strict quality inspection before shipment.', 'textarea', '', 4),
          f('about.why.title', 'Why Choose Us 标题', 'Why Choose Us'),
          f('about.why.1.value', '优势 1 数值', '18+ Years'),
          f('about.why.1.label', '优势 1 说明', 'of manufacturing experience'),
          f('about.why.2.value', '优势 2 数值', 'ISO Certified'),
          f('about.why.2.label', '优势 2 说明', 'Quality management system'),
          f('about.why.3.value', '优势 3 数值', '50+ Countries'),
          f('about.why.3.label', '优势 3 说明', 'Served worldwide'),
          f('about.why.4.value', '优势 4 数值', 'OEM/ODM'),
          f('about.why.4.label', '优势 4 说明', 'Custom sizes and specs welcome'),
        ],
      },
      {
        title: '能力与联系',
        fields: [
          f('about.capabilities.title', 'Capabilities 标题', 'Our Capabilities'),
          f('about.capabilities.lead', 'Capabilities 引导', 'Quantified capacity, scale, and certifications — designed for buyers who need verifiable numbers.', 'textarea'),
          f('about.capabilities.capacity.label', '年产能标签', 'Annual Production Capacity'),
          f('about.capabilities.area.label', '工厂面积标签', 'Factory Area'),
          f('about.capabilities.cert.label', '认证标签', 'Certifications & Standards'),
          f('about.capabilities.products.label', '主营产品标签', 'Main Products'),
          f('about.factory.title', '工厂横带标题', 'A factory built for quality'),
          f('about.factory.desc', '工厂横带描述', 'CNC cutting, automated welding and hot-dip galvanizing under one roof, with in-house quality control on every batch.', 'textarea'),
          f('about.factory.cta', '工厂横带按钮', 'View Our Factory'),
          f('about.contact.title', 'Contact 标题', 'Contact Us'),
          f('about.contact.desc', 'Contact 引导', 'Send us your inquiry and our team will get back to you within 24 hours.', 'textarea'),
          f('about.form.name', '表单：姓名', 'Full Name *'),
          f('about.form.name.placeholder', '占位：姓名', 'Your name'),
          f('about.form.company', '表单：公司', 'Company'),
          f('about.form.company.placeholder', '占位：公司', 'Company name'),
          f('about.form.email', '表单：邮箱', 'Email *'),
          f('about.form.email.placeholder', '占位：邮箱', 'your@email.com'),
          f('about.form.country', '表单：国家', 'Country / Region'),
          f('about.form.country.placeholder', '占位：国家', 'Select a country / region...'),
          f('about.form.product', '表单：感兴趣产品', 'Interested Product'),
          f('about.form.product.placeholder', '占位：感兴趣产品', 'e.g. Steel Grating 25x25, Galvanized Wire'),
          f('about.form.message', '表单：询单内容', 'Inquiry Message *'),
          f('about.form.message.placeholder', '占位：询单内容', 'Describe your requirements, specifications, quantity...'),
          f('about.form.submit', '提交按钮', 'Submit Inquiry'),
          f('about.form.sending', '提交中按钮', 'Sending...'),
          f('about.form.success', '提交成功提示', 'Thank you! We will contact you shortly.'),
        ],
      },
    ],
  },
  {
    key: 'home-optimization',
    label: 'Contact 页文案',
    seo: [
      f('seo.contact.title', 'Contact SEO 标题', 'Contact Us | Anping Yuanquan Metals'),
      f('seo.contact.description', 'Contact SEO 描述', 'Contact YQ Wire Mesh for steel grating, galvanized steel wire and custom metal solutions. Our team replies within 24 hours.', 'textarea', '', 3),
    ],
    cards: [
      {
        title: 'Header',
        fields: [
          f('global.header.brandText', '品牌文字', 'YQ Wire Mesh'),
          f('global.header.cta', 'Header 按钮文字', 'Contact Us'),
          f('global.header.ctaUrl', 'Header 按钮链接', '/contact'),
        ],
      },
      {
        title: 'Contact / 询单',
        fields: [
          f('contact.hero.title', 'Contact 页面标题', 'Contact Us'),
          f('contact.hero.desc', 'Contact 页面介绍', 'Contact our global team for sales, samples and technical support.', 'textarea', '', 2),
          f('contact.intro', 'Contact 左侧介绍', 'Tell us what you are building. Our team replies within 24 hours.', 'textarea', '', 2),
          f('contact.address', 'Contact 地址', 'No. 229, Chengnan Industrial Park, Anping County, Hebei, China', 'textarea', '', 2),
          f('contact.phone', 'Contact 电话', ''),
          f('contact.email', 'Contact 邮箱', 'sales@yqwiremesh.com'),
          f('contact.map.image', '地图图片 URL（图片管理上传 Contact 地图后优先使用该图）', ''),
          f('contact.map.alt', '地图图片 alt', 'Map to our factory'),
          f('contact.map.link', '地图外链', ''),
          f('contact.form.title', '表单标题', "Tell us what you're building."),
          f('contact.form.desc', '表单介绍', 'Share a few details and our team will get back to you within 24 hours.', 'textarea', '', 2),
          f('global.inquiry.phone.ph', '占位：Phone', 'Phone'),
          f('global.inquiry.whatsapp.ph', '占位：WhatsApp', 'WhatsApp'),
          f('global.inquiry.wechat.ph', '占位：WeChat', 'WeChat'),
        ],
      },
    ],
  },
]

const props = withDefaults(defineProps<{ onlyTab?: string }>(), { onlyTab: '' })
const route = useRoute()
const isAboutPage = computed(() => props.onlyTab === 'about')
const pageTitle = computed(() => (isAboutPage.value ? 'About 页面' : '其他页面文案'))
const pageDesc = computed(() => (isAboutPage.value
  ? '维护 About 主页面的标题、介绍、优势、能力与表单文案；公司数据与主图在各自模块维护'
  : '维护前台各页面的标题、说明与 SEO 文案；留空时使用页面默认值'))
const visibleTabs = computed(() => (props.onlyTab
  ? tabs.filter((tab) => tab.key === props.onlyTab)
  : tabs.filter((tab) => tab.key !== 'about')))
const activeTab = ref(props.onlyTab || (typeof route.query.tab === 'string' ? route.query.tab : 'global'))
const form = ref<Record<string, string>>({})
const saving = ref(false)
const saved = ref(false)
const saveError = ref('')
const rebuild = ref<any>(null)
const canEdit = computed(() => hasPermission('settings.edit'))
const activeTabData = computed(() => visibleTabs.value.find((tab) => tab.key === activeTab.value) || visibleTabs.value[0] || tabs[0])

function allFields(): CopyField[] {
  const result: CopyField[] = []
  for (const tab of visibleTabs.value) {
    if (tab.seo) result.push(...tab.seo)
    for (const card of tab.cards) result.push(...card.fields)
  }
  return result
}

function resetField(field: CopyField) {
  form.value[field.key] = field.default
}

async function load() {
  const defaults: Record<string, string> = {}
  for (const field of allFields()) defaults[field.key] = field.default
  try {
    const data = await api.settings.get()
    form.value = { ...defaults, ...data }
  } catch (e: any) {
    form.value = defaults
    saveError.value = '加载失败，请刷新页面后重试：' + e.message
  }
}

const rebuildTime = computed(() => {
  const t = rebuild.value?.finishedAt || rebuild.value?.startedAt || rebuild.value?.createdAt
  return t ? String(t).replace('T', ' ').slice(0, 16) : '-'
})
const rebuildLabel = computed(() => {
  const s = rebuild.value?.status
  if (s === 'PENDING') return '已排队，等待自动更新'
  if (s === 'BUILDING') return '构建中'
  if (s === 'BUILD_SUCCESS' || s === 'DEPLOYING') return '部署中'
  if (s === 'SUCCESS') return '更新成功'
  if (s === 'FAILED') return '更新失败：' + (rebuild.value?.errorMessage || '未知原因')
  return '暂无更新记录'
})

const rebuildStale = computed(() => {
  if (rebuild.value?.status !== 'FAILED') return false
  const t = rebuild.value?.finishedAt || rebuild.value?.createdAt
  if (!t) return false
  return Date.now() - new Date(t).getTime() > 24 * 3600 * 1000
})

const rebuildTone = computed(() => {
  if (rebuild.value?.status !== 'FAILED') return 'ok'
  return rebuildStale.value ? 'warn' : 'failed'
})

async function loadRebuild() {
  try { rebuild.value = await api.rebuild.latest() } catch { rebuild.value = null }
}

async function retryRebuild() {
  try {
    await api.rebuild.trigger('前台文案管理手动重试')
    await loadRebuild()
  } catch (e: any) {
    saveError.value = '重试失败：' + e.message
  }
}

async function save() {
  saving.value = true
  saved.value = false
  saveError.value = ''
  try {
    const payload: Record<string, string> = {}
    if (props.onlyTab) {
      for (const field of allFields()) payload[field.key] = form.value[field.key] ?? ''
    }
    await api.settings.save(props.onlyTab ? payload : form.value)
    saved.value = true
    setTimeout(loadRebuild, 800)
  } catch (e: any) {
    saveError.value = '保存失败：' + e.message
  } finally {
    saving.value = false
  }
}

onMounted(() => { load(); loadRebuild() })
</script>

<style scoped>
.copy-tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--r-sm); }
.copy-tab { height: 30px; padding: 0 14px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); white-space: nowrap; }
.copy-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.panel-hint { margin: -2px 0 14px; color: var(--ink-muted); font-size: 12.5px; }
.copy-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
.copy-columns :deep(.a-panel) { min-width: 0; }
.copy-columns .a-form-grid { grid-template-columns: 1fr; }
.reset-field { align-self: flex-start; padding: 0; height: 22px; margin-top: -2px; color: var(--ink-muted); font-size: 11.5px; }
.reset-field:hover { color: var(--blue); }
.about-links { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; align-items: center; padding: 12px 16px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); }
.about-company { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; color: var(--ink-2); }
.about-company-title { font-weight: 650; color: var(--ink); }
.about-link-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.rebuild-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 16px; border-radius: var(--r-sm); font-size: 12.5px; }
.rebuild-time { color: var(--ink-2); }
.rebuild-hint { color: var(--ink-muted); }
@media (max-width: 1000px) {
  .copy-columns { grid-template-columns: 1fr; }
  .about-links { flex-direction: column; align-items: flex-start; }
}
</style>



