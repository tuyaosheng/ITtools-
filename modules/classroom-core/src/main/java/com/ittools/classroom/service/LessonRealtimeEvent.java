package com.ittools.classroom.service;

/**
 * 跨模块课堂实时事件（发布到 Spring ApplicationEventPublisher，由 interact-core 的 LessonEvents
 * 在事务提交后转发至 STOMP WebSocket 频道，避免循环依赖及事务未提交脏读）。
 * 约定：teacherOnly=false 发到 /topic/lesson.{id}（师生均收到）；teacherOnly=true 仅发到 /topic/lesson.{id}.teacher。
 */
public final class LessonRealtimeEvent {
    private final Long lessonId;
    private final boolean teacherOnly;
    private final String type;
    private final Object data;

    public LessonRealtimeEvent(Long lessonId, boolean teacherOnly, String type, Object data) {
        this.lessonId = lessonId;
        this.teacherOnly = teacherOnly;
        this.type = type;
        this.data = data;
    }

    public static LessonRealtimeEvent toClass(Long lessonId, String type, Object data) {
        return new LessonRealtimeEvent(lessonId, false, type, data);
    }

    public static LessonRealtimeEvent toTeacher(Long lessonId, String type, Object data) {
        return new LessonRealtimeEvent(lessonId, true, type, data);
    }

    public Long getLessonId() {
        return lessonId;
    }

    public boolean isTeacherOnly() {
        return teacherOnly;
    }

    public String getType() {
        return type;
    }

    public Object getData() {
        return data;
    }
}
