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
import java.time.Duration;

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
            // 首页
            "home.hero.kicker", "home.hero.primaryCta", "home.hero.secondaryCta",
            "home.why.badge", "home.why.lead",
            "home.about.kicker", "home.about.cta",
            "home.products.kicker", "home.products.title", "home.products.cta",
            "home.products.fallback", "home.products.view",
            "home.quality.kicker", "home.quality.cta",
            "home.news.kicker", "home.news.title", "home.news.cta", "home.news.empty",
            "home.faq.kicker", "home.faq.title",
            "home.cta.kicker", "home.cta.button",
            // 产品页 / 分类页 / 详情页
            "products.hero.kicker", "products.hero.title", "products.hero.desc",
            "products.categories.title", "products.subcategories.title", "products.empty", "products.view",
            "productCategory.kicker", "productCategory.specs.title", "productCategory.explore.title",
            "productCategory.factory.link", "productCategory.about.link", "productCategory.empty",
            "productCategory.notFound.title", "productCategory.notFound.desc", "productCategory.notFound.back",
            "productDetail.back", "productDetail.specs.title", "productDetail.quote",
            // 新闻
            "news.hero.kicker", "news.hero.title", "news.hero.desc", "news.empty",
            "newsDetail.back", "newsDetail.sourcePrefix", "newsDetail.authorPrefix",
            // 工厂
            "factory.hero.kicker", "factory.hero.title", "factory.hero.desc", "factory.empty",
            // About
            "about.hero.kicker", "about.hero.title", "about.hero.desc",
            "about.who.title", "about.who.p1", "about.who.p2", "about.why.title",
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
            "seo.about.title", "seo.about.description"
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
                .cacheControl(CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic())
                .body(result);
    }
}
