package com.yqmetals.config;

import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import com.baomidou.mybatisplus.core.handlers.MetaObjectHandler;
import org.apache.ibatis.reflection.MetaObject;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Configuration
public class MybatisPlusConfig {

    /** 统一按北京时间生成时间，保证本地与生产容器时区无关、入库口径一致。 */
    private static final ZoneId BEIJING_ZONE = ZoneId.of("Asia/Shanghai");

    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor interceptor = new MybatisPlusInterceptor();
        interceptor.addInnerInterceptor(new PaginationInnerInterceptor(DbType.MYSQL));
        return interceptor;
    }

    @Bean
    public MetaObjectHandler metaObjectHandler() {
        return new MetaObjectHandler() {
            @Override
            public void insertFill(MetaObject metaObject) {
                this.strictInsertFill(metaObject, "createTime", LocalDateTime.class, LocalDateTime.now(BEIJING_ZONE));
                this.strictInsertFill(metaObject, "publishDate", LocalDateTime.class, LocalDateTime.now(BEIJING_ZONE));
                this.strictUpdateFill(metaObject, "updateTime", LocalDateTime.class, LocalDateTime.now(BEIJING_ZONE));
            }

            @Override
            public void updateFill(MetaObject metaObject) {
                this.strictUpdateFill(metaObject, "updateTime", LocalDateTime.class, LocalDateTime.now(BEIJING_ZONE));
            }
        };
    }
}
