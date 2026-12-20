package com.yqmetals.dto;

import lombok.Data;

import java.util.List;

@Data
public class NavMenuView {
    private Long id;
    private String label;
    private String itemType;
    private String path;
    private String icon;
    private String panelNote;
    private String groupSlug;
    private List<NavMenuView> children;
    private List<NavCategoryItem> categories;
}
