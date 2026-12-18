package com.yqmetals;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class YQMetalsApplication {
    public static void main(String[] args) {
        SpringApplication.run(YQMetalsApplication.class, args);
    }
}
