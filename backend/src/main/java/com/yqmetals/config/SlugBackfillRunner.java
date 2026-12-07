package com.yqmetals.config;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.yqmetals.entity.Category;
import com.yqmetals.entity.News;
import com.yqmetals.entity.Product;
import com.yqmetals.mapper.CategoryMapper;
import com.yqmetals.mapper.NewsMapper;
import com.yqmetals.mapper.ProductMapper;
import com.yqmetals.service.SettingService;
import com.yqmetals.util.SlugUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 一次性回填 slug：为 product / news / category 三张表的存量数据生成唯一 slug，
 * 并在回填完成后创建唯一索引。仅写新增的 slug 列，不触碰任何现有字段。
 * 通过 sys_setting 的标记位保证只执行一次；失败时不阻断应用启动，下次启动自动重试。
 */
@Component
public class SlugBackfillRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SlugBackfillRunner.class);
    private static final String MARKER = "slug.backfill.completed";

    private final ProductMapper productMapper;
    private final NewsMapper newsMapper;
    private final CategoryMapper categoryMapper;
    private final SettingService settingService;
    private final JdbcTemplate jdbcTemplate;

    public SlugBackfillRunner(ProductMapper productMapper,
                              NewsMapper newsMapper,
                              CategoryMapper categoryMapper,
                              SettingService settingService,
                              JdbcTemplate jdbcTemplate) {
        this.productMapper = productMapper;
        this.newsMapper = newsMapper;
        this.categoryMapper = categoryMapper;
        this.settingService = settingService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            if (settingService.get(MARKER, null) != null) {
                log.info("[SlugBackfill] 已执行过，跳过");
                return;
            }
            log.info("[SlugBackfill] 开始回填 slug ...");
            int cats = backfillCategories();
            int products = backfillProducts();
            int news = backfillNews();
            createUniqueIndexes();
            settingService.save(MARKER, "true");
            log.info("[SlugBackfill] 完成：category={}, product={}, news={}", cats, products, news);
        } catch (Exception e) {
            log.error("[SlugBackfill] 回填失败，slug 列保持现状，将在下次启动重试（不影响现有数据）", e);
        }
    }

    private int backfillCategories() {
        List<Category> list = categoryMapper.selectList(null);
        Set<String> used = new HashSet<>();
        int updated = 0;
        for (Category c : list) {
            if (c.getSlug() != null && !c.getSlug().isBlank()) {
                used.add(c.getSlug());
                continue;
            }
            String slug = SlugUtil.uniqueSlug(c.getNameEn(), used);
            used.add(slug);
            categoryMapper.update(null, new LambdaUpdateWrapper<Category>()
                    .eq(Category::getId, c.getId())
                    .set(Category::getSlug, slug));
            updated++;
        }
        return updated;
    }

    private int backfillProducts() {
        List<Product> list = productMapper.selectList(null);
        Set<String> used = new HashSet<>();
        int updated = 0;
        for (Product p : list) {
            if (p.getSlug() != null && !p.getSlug().isBlank()) {
                used.add(p.getSlug());
                continue;
            }
            String slug = SlugUtil.uniqueSlug(p.getName(), used);
            used.add(slug);
            productMapper.update(null, new LambdaUpdateWrapper<Product>()
                    .eq(Product::getId, p.getId())
                    .set(Product::getSlug, slug));
            updated++;
        }
        return updated;
    }

    private int backfillNews() {
        List<News> list = newsMapper.selectList(null);
        Set<String> used = new HashSet<>();
        int updated = 0;
        for (News n : list) {
            if (n.getSlug() != null && !n.getSlug().isBlank()) {
                used.add(n.getSlug());
                continue;
            }
            String slug = SlugUtil.uniqueSlug(n.getTitle(), used);
            used.add(slug);
            newsMapper.update(null, new LambdaUpdateWrapper<News>()
                    .eq(News::getId, n.getId())
                    .set(News::getSlug, slug));
            updated++;
        }
        return updated;
    }

    private void createUniqueIndexes() {
        ensureUniqueIndex("product", "uk_product_slug");
        ensureUniqueIndex("news", "uk_news_slug");
        ensureUniqueIndex("category", "uk_category_slug");
    }

    private void ensureUniqueIndex(String table, String indexName) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.STATISTICS "
                        + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?",
                Integer.class, table, indexName);
        if (count != null && count > 0) {
            return;
        }
        jdbcTemplate.execute("CREATE UNIQUE INDEX " + indexName + " ON " + table + "(slug)");
    }
}
