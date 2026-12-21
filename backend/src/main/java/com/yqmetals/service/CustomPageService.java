package com.yqmetals.service;

import com.yqmetals.entity.CustomPage;

import java.util.List;

public interface CustomPageService {
    List<CustomPage> publicList();

    CustomPage publicBySlug(String slug);

    List<CustomPage> adminList();

    CustomPage create(CustomPage page);

    CustomPage update(Long id, CustomPage page);

    void deletePage(Long id);
}
