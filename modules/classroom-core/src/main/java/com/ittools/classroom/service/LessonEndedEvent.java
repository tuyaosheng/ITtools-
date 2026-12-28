package com.ittools.classroom.service;

/** 课堂下课事件（由 NetGateService 在事务提交后按需断开当前电脑室网络）。 */
public final class LessonEndedEvent {
    private final Long lessonId;
    private final boolean disconnectRoom;

    public LessonEndedEvent(Long lessonId, boolean disconnectRoom) {
        this.lessonId = lessonId;
        this.disconnectRoom = disconnectRoom;
    }

    public Long getLessonId() {
        return lessonId;
    }

    public boolean isDisconnectRoom() {
        return disconnectRoom;
    }
}
