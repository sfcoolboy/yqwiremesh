package com.yqmetals.dto;

import lombok.Data;

import java.util.List;

@Data
public class NavCategoryItem {
    private Long id;
    private String name;
    private String slug;
    private List<NavProductItem> products;
}
