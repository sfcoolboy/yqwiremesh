package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.entity.NavGroup;

import java.util.List;

public interface NavGroupService extends IService<NavGroup> {
    List<NavGroup> listActive();

    List<NavGroup> listAll();

    NavGroup getActiveBySlug(String slug);

    void deleteGroup(Long id);
}
