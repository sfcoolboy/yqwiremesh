package com.yqmetals.service;

import com.yqmetals.entity.FaqCategory;
import com.yqmetals.entity.FaqItem;

import java.util.List;

public interface FaqService {
    List<FaqCategory> publicTree();

    List<FaqCategory> listCategories();

    List<FaqItem> listItems(Long categoryId);

    FaqCategory createCategory(FaqCategory category);

    FaqCategory updateCategory(Long id, FaqCategory category);

    void deleteCategory(Long id);

    FaqItem createItem(FaqItem item);

    FaqItem updateItem(Long id, FaqItem item);

    void deleteItem(Long id);
}
