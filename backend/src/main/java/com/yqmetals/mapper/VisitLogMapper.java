package com.yqmetals.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.yqmetals.entity.VisitLog;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface VisitLogMapper extends BaseMapper<VisitLog> {

    @Select("SELECT DATE_FORMAT(visited_at, '%Y-%m-%d') AS day, device_type AS deviceType, " +
            "COUNT(*) AS pv, COUNT(DISTINCT visitor_id) AS uv " +
            "FROM visit_log WHERE visited_at >= #{start} AND visited_at < #{end} " +
            "GROUP BY day, device_type ORDER BY day")
    List<Map<String, Object>> aggregateByDayAndDevice(@Param("start") LocalDateTime start,
                                                       @Param("end") LocalDateTime end);

    @Select("SELECT DATE_FORMAT(visited_at, '%Y-%m') AS month, device_type AS deviceType, " +
            "COUNT(*) AS pv, COUNT(DISTINCT visitor_id) AS uv " +
            "FROM visit_log WHERE visited_at >= #{start} AND visited_at < #{end} " +
            "GROUP BY month, device_type ORDER BY month")
    List<Map<String, Object>> aggregateByMonthAndDevice(@Param("start") LocalDateTime start,
                                                          @Param("end") LocalDateTime end);

    @Select("SELECT COUNT(DISTINCT visitor_id) FROM visit_log " +
            "WHERE visited_at >= #{start} AND visited_at < #{end}")
    long countDistinctUv(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Select("SELECT referrer, COUNT(*) AS pv, COUNT(DISTINCT visitor_id) AS uv " +
            "FROM visit_log WHERE visited_at >= #{start} AND visited_at < #{end} " +
            "AND referrer IS NOT NULL AND referrer <> '' " +
            "GROUP BY referrer ORDER BY pv DESC LIMIT 200")
    List<Map<String, Object>> aggregateByReferrer(@Param("start") LocalDateTime start,
                                                   @Param("end") LocalDateTime end);
}
