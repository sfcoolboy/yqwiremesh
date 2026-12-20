package com.yqmetals.dto;

import lombok.Data;

import java.util.List;

@Data
public class NavGroupDetail {
    private NavGroupView group;
    private List<NavCategoryItem> categories;
}
