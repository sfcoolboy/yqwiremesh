package com.yqmetals.dto;

import lombok.Data;

@Data
public class NavProductItem {
    private Long id;
    private String name;
    private String slug;
    private String categorySlug;
    private String imageUrl;
}
