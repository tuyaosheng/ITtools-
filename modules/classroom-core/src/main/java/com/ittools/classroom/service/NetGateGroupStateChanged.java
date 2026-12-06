package com.ittools.classroom.service;

/** 成绩开网的分组锁定状态已保存。 */
public final class NetGateGroupStateChanged {
    private final Long lessonId;

    public NetGateGroupStateChanged(Long lessonId) {
        this.lessonId = lessonId;
    }

    public Long getLessonId() {
        return lessonId;
    }
}
