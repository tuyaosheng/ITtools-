package com.ittools.interact.service;

import com.ittools.classroom.service.LessonRealtimeEvent;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.HashMap;
import java.util.Map;

/**
 * 课堂实时事件推送。消息格式：{ "type": "...", "data": ... }。
 * 若在活跃数据库事务中调用，自动延后至 afterCommit 发送，避免对端立即拉取时读到未提交的旧数据。
 */
@Component
public class LessonEvents {
    private final SimpMessagingTemplate broker;

    public LessonEvents(SimpMessagingTemplate broker) {
        this.broker = broker;
    }

    public void toClass(Long lessonId, String type, Object data) {
        dispatch("/topic/lesson." + lessonId, type, data);
    }

    public void toTeacher(Long lessonId, String type, Object data) {
        dispatch("/topic/lesson." + lessonId + ".teacher", type, data);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onRealtimeEvent(LessonRealtimeEvent event) {
        if (event == null || event.getLessonId() == null || event.getType() == null) return;
        String dest = "/topic/lesson." + event.getLessonId() + (event.isTeacherOnly() ? ".teacher" : "");
        broker.convertAndSend(dest, msg(event.getType(), event.getData()));
    }

    private void dispatch(String destination, String type, Object data) {
        Runnable send = () -> broker.convertAndSend(destination, msg(type, data));
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
    }

    private static Map<String, Object> msg(String type, Object data) {
        Map<String, Object> m = new HashMap<>();
        m.put("type", type);
        m.put("data", data);
        return m;
    }
}
