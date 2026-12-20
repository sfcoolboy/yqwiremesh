package com.yqmetals.service;

import com.yqmetals.dto.NavGroupDetail;
import com.yqmetals.dto.NavMenuView;
import com.yqmetals.entity.NavMenu;

import java.util.List;

public interface NavMenuService {
    List<NavMenu> listAdminTree();

    List<NavMenuView> publicTree();

    NavGroupDetail groupDetail(String slug);

    NavMenu create(NavMenu menu);

    NavMenu update(Long id, NavMenu menu);

    void deleteMenu(Long id);
}
