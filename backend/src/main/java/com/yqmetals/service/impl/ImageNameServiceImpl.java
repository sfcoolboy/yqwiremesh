package com.yqmetals.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.yqmetals.entity.ImageName;
import com.yqmetals.mapper.ImageNameMapper;
import com.yqmetals.service.ImageNameService;
import org.springframework.stereotype.Service;

@Service
public class ImageNameServiceImpl extends ServiceImpl<ImageNameMapper, ImageName> implements ImageNameService {

    @Override
    public void saveOrUpdateName(String filename, String name) {
        ImageName existing = getOne(
                new LambdaQueryWrapper<ImageName>().eq(ImageName::getFilename, filename), false);
        if (existing != null) {
            existing.setName(name);
            updateById(existing);
        } else {
            ImageName entity = new ImageName();
            entity.setFilename(filename);
            entity.setName(name);
            save(entity);
        }
    }
}
