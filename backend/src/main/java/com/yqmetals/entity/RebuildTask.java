package com.yqmetals.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("sys_rebuild_task")
public class RebuildTask {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String triggerType;
    private String reason;
    private String status;
    private String deployedSha;
    private String githubRunId;
    private String createdBy;
    private LocalDateTime createdAt;
    private LocalDateTime lastChangeAt;
    private LocalDateTime startedAt;
    private LocalDateTime finishedAt;
    private String errorMessage;
}
