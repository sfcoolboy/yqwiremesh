package com.yqmetals.dto;

import lombok.Data;

@Data
public class NavGroupView {
    private Long id;
    private String name;
    private String slug;
    private String description;
    private String panelNote;
    private String imageUrl;
    private String seoTitle;
    private String seoDescription;
}
