package com.ittools.classroom.service;

import com.ittools.lab.service.LabQueryService;
import com.ittools.lab.service.NetworkControlService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** 课堂控制台座位图上的开网 / 断网 / 恢复按成绩：只能操作本人课堂所在机房的电脑。 */
@Service
public class LessonNetworkService {
    private final LessonService lessons;
    private final LabQueryService lab;
    private final NetworkControlService network;
    private final NetGateService gate;
    private final ApplicationEventPublisher events;

    public LessonNetworkService(LessonService lessons, LabQueryService lab, NetworkControlService network,
                                NetGateService gate, ApplicationEventPublisher events) {
        this.lessons = lessons;
        this.lab = lab;
        this.network = network;
        this.gate = gate;
        this.events = events;
    }

    /** 网络状态总览，只保留本课堂机房里的电脑，同时返回本堂课是否启用了成绩开网。 */
    @SuppressWarnings("unchecked")
    public Map<String, Object> status(Long teacherId, Long lessonId) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        Long classId = ((Number) l.get("classId")).longValue();
        Map<String, Object> room = lab.seatMapForClass(classId);
        Set<String> ips = lab.roomIpsForClass(classId);
        Map<String, Object> out = network.overview(room == null ? null : ((Number) room.get("id")).longValue());
        out.put("status", only((Map<String, Object>) out.get("status"), ips));
        out.put("last", only((Map<String, Object>) out.get("last"), ips));
        Map<String, Object> rule = gate.rule(lessonId);
        out.put("netGateActive", rule != null && Boolean.TRUE.equals(rule.get("enabled")));
        return out;
    }

    /** 批量开网 / 断网；下课后不能再操作，IP 必须是本课堂机房的。 */
    public Map<String, Object> batch(Long teacherId, Long lessonId, List<String> ips, boolean on) {
        Set<String> room = requireActiveRoomIps(teacherId, lessonId, ips);
        for (String ip : ips) {
            if (!room.contains(ip)) throw new IllegalArgumentException("不是本课堂机房的电脑（" + ip + "）");
        }
        Map<String, Object> out = network.setIps(ips, on);
        gate.onManualBatch(lessonId, ips, on);
        events.publishEvent(LessonRealtimeEvent.toTeacher(lessonId, "NETWORK_CHANGED", null));
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
        return out;
    }

    /** 批量恢复按成绩开网判定（清除手动放行/手动断网覆盖并立即对账）。 */
    public Map<String, Object> resetToGate(Long teacherId, Long lessonId, List<String> ips) {
        Set<String> room = requireActiveRoomIps(teacherId, lessonId, ips);
        for (String ip : ips) {
            if (!room.contains(ip)) throw new IllegalArgumentException("不是本课堂机房的电脑（" + ip + "）");
        }
        int cleared = gate.clearOverridesByIps(lessonId, ips);
        events.publishEvent(LessonRealtimeEvent.toTeacher(lessonId, "NETWORK_CHANGED", null));
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
        Map<String, Object> out = new HashMap<>();
        out.put("count", cleared);
        out.put("failed", java.util.Collections.emptyList());
        return out;
    }

    private Set<String> requireActiveRoomIps(Long teacherId, Long lessonId, List<String> ips) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        if (ips == null || ips.isEmpty()) throw new IllegalArgumentException("请先选择电脑");
        return lab.roomIpsForClass(((Number) l.get("classId")).longValue());
    }

    private static <V> Map<String, V> only(Map<String, V> m, Set<String> ips) {
        Map<String, V> out = new HashMap<>();
        if (m != null) m.forEach((k, v) -> { if (ips.contains(k)) out.put(k, v); });
        return out;
    }
}
