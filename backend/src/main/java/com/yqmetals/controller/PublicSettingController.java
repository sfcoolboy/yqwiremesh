package com.yqmetals.controller;

import com.yqmetals.service.SettingService;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/settings")
public class PublicSettingController {

    private static final List<String> PUBLIC_KEYS = List.of(
            "hero.image",
            "hero.title",
            "hero.subtitle",
            "company.phone",
            "company.address",
            "company.markets",
            "home.about.title",
            "home.about.p1",
            "home.about.p2",
            "home.why.title",
            "home.why.1.title", "home.why.1.desc",
            "home.why.2.title", "home.why.2.desc",
            "home.why.3.title", "home.why.3.desc",
            "home.why.4.title", "home.why.4.desc",
            "home.quality.image", "home.quality.title", "home.quality.desc",
            "home.faq.1.q", "home.faq.1.a",
            "home.faq.2.q", "home.faq.2.a",
            "home.faq.3.q", "home.faq.3.a",
            "home.faq.4.q", "home.faq.4.a",
            "home.cta.title", "home.cta.desc",
            "home.stats.years", "home.stats.years_label",
            "home.stats.area", "home.stats.area_label",
            "home.stats.countries", "home.stats.countries_label",
            "home.stats.cert", "home.stats.cert_label",
            "company.name", "company.trading.name",
            "company.certifications",
            "company.annual.capacity",
            "company.factory.area",
            "company.products",
            // 全局 Header / Footer
            "global.header.nav.home", "global.header.nav.products", "global.header.nav.factory",
            "global.header.nav.news", "global.header.nav.about", "global.header.cta",
            "global.footer.desc", "global.footer.products.title", "global.footer.company.title",
            "global.footer.contact.title", "global.footer.email", "global.footer.copyright",
            // 通用 / 悬浮询单（本次 UI 改版新增）
            "global.header.menu", "global.header.leaveMessage", "global.footer.allProducts",
            "global.breadcrumb.home", "global.more", "global.readMore", "global.backToTop",
            "global.floating.cta", "global.inquiry.title", "global.inquiry.desc",
            "global.inquiry.name.ph", "global.inquiry.company.ph", "global.inquiry.email.ph",
            "global.inquiry.product.ph", "global.inquiry.message.ph", "global.inquiry.submit",
            "global.inquiry.sending", "global.inquiry.success", "global.inquiry.error",
            "global.header.nav.contact", "global.loading",
            "global.footer.services.title", "global.footer.services.quality",
            "global.footer.services.oem", "global.footer.services.cert",
            "global.footer.services.contact", "global.footer.tel", "global.footer.emailLabel",
            // 首页
            "home.hero.kicker", "home.hero.primaryCta", "home.hero.secondaryCta",
            "home.why.badge", "home.why.lead",
            "home.about.kicker", "home.about.cta",
            "home.products.kicker", "home.products.title", "home.products.cta",
            "home.products.fallback", "home.products.view", "home.products.empty",
            "home.apps.title",
            "home.apps.1.title", "home.apps.1.desc",
            "home.apps.2.title", "home.apps.2.desc",
            "home.apps.3.title", "home.apps.3.desc",
            "home.quality.kicker", "home.quality.cta",
            "home.news.kicker", "home.news.title", "home.news.cta", "home.news.empty",
            "home.faq.kicker", "home.faq.title",
            "home.cta.kicker", "home.cta.button",
            // 产品页 / 分类页 / 详情页
            "products.hero.kicker", "products.hero.title", "products.hero.desc",
            "products.categories.title", "products.subcategories.title", "products.empty", "products.view", "products.all",
            "productCategory.kicker", "productCategory.specs.title", "productCategory.explore.title",
            "productCategory.factory.link", "productCategory.about.link", "productCategory.empty",
            "productCategory.notFound.title", "productCategory.notFound.desc", "productCategory.notFound.back",
            "productDetail.title", "productDetail.back", "productDetail.specs.title", "productDetail.quote",
            "productDetail.overview",
            "productDetail.category", "productDetail.model", "productDetail.related",
            "productDetail.group.structure", "productDetail.group.material", "productDetail.group.performance",
            "productDetail.group.packing", "productDetail.group.other",
            // 新闻
            "news.hero.kicker", "news.hero.title", "news.hero.desc", "news.empty", "news.all",
            "news.search.title", "news.search.placeholder", "news.popular.title", "news.popular.empty",
            "newsDetail.back", "newsDetail.title", "newsDetail.related", "newsDetail.sourcePrefix", "newsDetail.authorPrefix",
            // 工厂
            "company.page.title", "company.page.breadcrumb.about", "company.page.empty",
            "factory.hero.kicker", "factory.hero.title", "factory.hero.desc", "factory.empty",
            "factory.capabilities.title", "factory.gallery.title", "factory.cert.title",
            "factory.cap.1.title", "factory.cap.1.desc",
            "factory.cap.2.title", "factory.cap.2.desc",
            "factory.cap.3.title", "factory.cap.3.desc",
            "factory.cap.4.title", "factory.cap.4.desc",
            "factory.cta.title", "factory.cta.desc", "factory.cta.button",
            // About
            "about.hero.kicker", "about.hero.title", "about.hero.desc",
            "about.who.kicker", "about.who.title", "about.who.p1", "about.who.p2", "about.why.title",
            "about.factory.title", "about.factory.desc", "about.factory.cta",
            "about.why.1.value", "about.why.1.label", "about.why.2.value", "about.why.2.label",
            "about.why.3.value", "about.why.3.label", "about.why.4.value", "about.why.4.label",
            "about.capabilities.title", "about.capabilities.lead",
            "about.capabilities.capacity.label", "about.capabilities.area.label",
            "about.capabilities.cert.label", "about.capabilities.products.label",
            "about.contact.title", "about.contact.desc",
            "about.form.name", "about.form.name.placeholder", "about.form.company", "about.form.company.placeholder",
            "about.form.email", "about.form.email.placeholder", "about.form.country", "about.form.country.placeholder",
            "about.form.product", "about.form.product.placeholder", "about.form.message", "about.form.message.placeholder",
            "about.form.submit", "about.form.sending", "about.form.success",
            // SEO
            "seo.home.title", "seo.home.description",
            "seo.products.title", "seo.products.description",
            "seo.news.title", "seo.news.description",
            "seo.factory.title", "seo.factory.description",
            "seo.about.title", "seo.about.description",
            // FAQ 页面
            "faq.hero.title", "faq.hero.desc", "faq.empty", "faq.breadcrumb.about",
            "faq.seo.title", "faq.seo.description",
            // 首页细节优化 / Contact（REQ-31）
            "global.header.brandText", "global.header.ctaText", "global.header.ctaUrl",
            "global.header.brandTextSize", "global.header.brandTextColor",
            "global.header.brandTextWeight", "global.header.brandTextItalic",
            "home.hero.autoplaySeconds",
            "home.hero.kickerSize", "home.hero.kickerColor", "home.hero.kickerWeight",
            "home.hero.titleSize", "home.hero.titleColor", "home.hero.titleWeight",
            "home.hero.subtitleSize", "home.hero.subtitleColor", "home.hero.subtitleWeight",
            "home.featured.title", "home.featured.button",
            "home.featured.titleSize", "home.featured.titleColor", "home.featured.titleWeight",
            "home.featured.subtitleSize", "home.featured.subtitleColor", "home.featured.subtitleWeight",
            "home.featured.buttonSize", "home.featured.buttonColor", "home.featured.buttonWeight",
            "home.applications.title", "home.applications.subtitle",
            "home.applications.overlayColor", "home.applications.overlayOpacity", "home.applications.overlayHeight",
            "home.applications.overlayStartColor", "home.applications.overlayStartOpacity",
            "home.applications.overlayEndColor", "home.applications.overlayEndOpacity",
            "home.applications.cardTitleSize", "home.applications.cardTitleColor", "home.applications.cardTitleWeight",
            "home.applications.1.title", "home.applications.1.desc",
            "home.applications.2.title", "home.applications.2.desc",
            "home.applications.3.title", "home.applications.3.desc",
            "home.applications.4.title", "home.applications.4.desc",
            "home.applications.5.title", "home.applications.5.desc",
            "home.about.p1", "home.about.p2", "home.about.tags", "home.about.link",
            "home.about.kickerSize", "home.about.kickerColor", "home.about.kickerWeight",
            "home.about.titleSize", "home.about.titleColor", "home.about.titleWeight",
            "home.about.bodySize", "home.about.bodyColor", "home.about.bodyWeight",
            "home.about.tagsSize", "home.about.tagsColor", "home.about.tagsWeight",
            "home.about.buttonSize", "home.about.buttonColor", "home.about.buttonWeight",
            "home.news.title", "home.news.subtitle",
            "home.exhibitions.title", "home.exhibitions.empty",
            "home.factory.title", "home.factory.cta",
            "home.factory.captionSize", "home.factory.captionColor", "home.factory.captionWeight",
            "home.partners.title",
            "home.subscribe.title", "home.subscribe.subtitle", "home.subscribe.ctaText", "home.subscribe.ctaUrl",
            "home.social.facebook.enabled", "home.social.facebook.url",
            "home.social.tiktok.enabled", "home.social.tiktok.url",
            "home.social.youtube.enabled", "home.social.youtube.url",
            "home.social.x.enabled", "home.social.x.url",
            "home.social.instagram.enabled", "home.social.instagram.url",
            "home.social.linkedin.enabled", "home.social.linkedin.url",
            "global.inquiry.contact.ph", "global.inquiry.phone.ph", "global.inquiry.whatsapp.ph",
            "global.inquiry.wechat.ph", "global.inquiry.country.ph", "global.inquiry.country.options",
            "contact.hero.title", "contact.hero.desc", "contact.intro",
            "contact.address", "contact.phone", "contact.email",
            "contact.map.image", "contact.map.alt", "contact.map.link",
            "contact.form.title", "contact.form.desc",
            "seo.contact.title", "seo.contact.description",
            "contact.banner.image", "contact.banner.primaryLabel", "contact.banner.primaryHref",
            "contact.banner.mailLabel", "contact.direct.subtitle", "contact.direct.title",
            "contact.factory.title", "contact.form.subtitle", "contact.protecting.title",
            "contact.protecting.items", "company.email", "company.hours",
            "contact.banner.visible", "contact.direct.visible", "contact.form.visible", "contact.protecting.visible",
            // About 页结构化配置
            "about.page.hero.image", "about.page.hero.title", "about.page.breadcrumb.label",
            "about.page.hero.visible", "about.page.counter.visible", "about.page.vision.visible",
            "about.page.brand.visible", "about.page.strength.visible", "about.page.capabilities.visible",
            "about.page.certifications.visible",
            "about.page.counter.image", "about.page.counter.title", "about.page.counter.subtitle", "about.page.counter.items",
            "about.page.vision.image", "about.page.vision.title", "about.page.vision.items", "about.page.vision.images",
            "about.page.brand.image", "about.page.brand.title", "about.page.brand.desc",
            "about.page.strength.image", "about.page.strength.title", "about.page.strength.desc", "about.page.strength.items",
            "about.page.capabilities.image", "about.page.capabilities.title", "about.page.capabilities.desc", "about.page.capabilities.items",
            "about.page.certifications.image", "about.page.certifications.title", "about.page.certifications.items", "about.page.certifications.logos",
            // 首页区块显示开关
            "home.block.hero.visible", "home.block.stats.visible", "home.block.featured.visible",
            "home.block.applications.visible", "home.block.about.visible", "home.block.news.visible",
            "home.block.factory.visible", "home.block.partners.visible",
            // News 页结构化配置
            "news.page.hero.image", "news.page.detail.image", "news.page.hero.title", "news.page.hero.desc",
            "news.page.search.placeholder", "news.page.search.buttonLabel",
            "news.page.recent.title", "news.page.popular.title",
            "news.page.filter.allLabel", "news.page.filter.submitLabel",
            "news.page.empty", "news.page.popular.empty",
            "news.page.hero.visible", "news.page.filter.visible", "news.page.recent.visible",
            "news.page.popular.visible", "news.page.detail.hero.visible", "news.page.detail.popular.visible"
    );

    private final SettingService settingService;

    public PublicSettingController(SettingService settingService) {
        this.settingService = settingService;
    }

    @GetMapping("/public")
    public ResponseEntity<Map<String, String>> publicSettings() {
        Map<String, String> all = settingService.getAll();
        Map<String, String> result = new HashMap<>();
        for (String key : PUBLIC_KEYS) {
            String value = all.get(key);
            if (value != null && !value.isBlank()) {
                result.put(key, value);
            }
        }
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .cacheControl(CacheControl.noCache())
                .body(result);
    }
}
