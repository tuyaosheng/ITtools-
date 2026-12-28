package com.ittools.homework.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

/** Policy applies to new jobs, never to idle polls or progress reports. */
@Service
public class AgentRoomPolicy {
    private static final String PREFIX = "mpagent.room.";
    private static final String JOIN = " FROM lab_room r LEFT JOIN lab_seat s ON s.room_id=r.id "
            + "LEFT JOIN lab_workstation w ON w.id=s.workstation_id "
            + "LEFT JOIN system_setting cfg ON cfg.setting_key='mpagent.room.' || r.id::text ";
    private final java.util.concurrent.locks.ReadWriteLock policyLock =
            new java.util.concurrent.locks.ReentrantReadWriteLock(true);
    private final JdbcTemplate jdbc;
    private final MpAgentService agents;

    public AgentRoomPolicy(JdbcTemplate jdbc, MpAgentService agents) {
        this.jdbc = jdbc;
        this.agents = agents;
    }

    public List<Map<String,Object>> list() {
        Set<String> online = agents.onlineIps();
        Map<Long,Map<String,Object>> rooms = new LinkedHashMap<>();
        jdbc.query("SELECT r.id,r.name,cfg.setting_value,w.ip_address"+JOIN+" ORDER BY r.id", rs -> {
            long id = rs.getLong(1);
            Map<String,Object> row = rooms.get(id);
            if (row == null) {
                row = new LinkedHashMap<>();
                row.put("id",id);
                row.put("name",rs.getString(2));
                row.put("mode",rs.getString(3)==null ? "AUTO" : rs.getString(3));
                row.put("online",0);
                row.put("seats",0);
                rooms.put(id,row);
            }
            String ip = rs.getString(4);
            if (ip != null) {
                row.put("seats",(int)row.get("seats")+1);
                if (online.contains(ip)) row.put("online",(int)row.get("online")+1);
            }
        });
        return new ArrayList<>(rooms.values());
    }

    public void change(long id, String mode) {
        policyLock.writeLock().lock();
        try { updateRoom(id,mode); }
        finally { policyLock.writeLock().unlock(); }
    }

    private void updateRoom(long id, String mode) {
        if (!Arrays.asList("AUTO","ALWAYS","OFF").contains(mode)) throw new IllegalArgumentException("未知模式");
        int updated = jdbc.update("INSERT INTO system_setting(setting_key,setting_value) "
                +"SELECT ?,? FROM lab_room WHERE id=? ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value",
                PREFIX+id,mode,id);
        if (updated == 0) throw new IllegalArgumentException("机房不存在");
        if ("OFF".equals(mode)) {
            for (String ip : jdbc.queryForList("SELECT w.ip_address FROM lab_seat s JOIN lab_workstation w "
                    +"ON w.id=s.workstation_id WHERE s.room_id=?",String.class,id)) {
                if (ip != null) agents.cancelQueued(ip);
            }
        }
    }

    public Map<String,Object> submit(String ip, Long userId, String code, String kind) {
        policyLock.readLock().lock();
        try {
            verify(ip,userId);
            return agents.submit(ip,userId,code,kind);
        } finally {
            policyLock.readLock().unlock();
        }
    }

    private void verify(String ip, Long userId) {
        List<String> modes = jdbc.queryForList("SELECT COALESCE(cfg.setting_value,'AUTO')"+JOIN
                +" WHERE w.ip_address=?",String.class,ip);
        if (modes.contains("OFF")) throw new IllegalArgumentException("本机房已禁用掌控板助手，请联系管理员");
        if (modes.contains("AUTO") && !modes.contains("ALWAYS") && !Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM users u WHERE u.id=? AND (u.role<>'STUDENT' OR "
                +"EXISTS(SELECT 1 FROM lesson l WHERE l.class_id=u.class_id AND l.status='ACTIVE')))",Boolean.class,userId))) {
            throw new IllegalArgumentException("本机房仅在上课期间允许学生使用助手，课外使用请由管理员选择始终启用");
        }
    }
}
