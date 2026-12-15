package com.yqmetals.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface DocumentSequenceMapper {

    /** 事务内自增并持有行锁，串行化并发上传的取号。 */
    @Update("UPDATE document_sequence SET current_no = current_no + 1, update_time = NOW() WHERE id = 1")
    int increment();

    @Select("SELECT current_no FROM document_sequence WHERE id = 1")
    Integer current();
}
