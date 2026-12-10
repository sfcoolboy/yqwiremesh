package com.yqmetals.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.yqmetals.entity.ImageName;

public interface ImageNameService extends IService<ImageName> {

    /**
     * 以 filename 为键保存或更新自定义名称；已存在则更新，不存在则新增。
     */
    void saveOrUpdateName(String filename, String name);
}
