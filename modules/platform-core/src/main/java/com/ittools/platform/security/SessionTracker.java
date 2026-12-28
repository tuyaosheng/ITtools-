package com.ittools.platform.security;

import com.ittools.platform.domain.Role;
import com.ittools.platform.service.LoginLogService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import javax.servlet.http.HttpSession;
import javax.servlet.http.HttpSessionEvent;
import javax.servlet.http.HttpSessionListener;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 在线会话登记：
 * - “新登录挤掉旧的”模式：同一学生账号再次登录时让旧会话下线（原平台“重复登录踢下线”）；
 * - “先登录的占用”模式：账号在另一台电脑（不同 IP）在线时拒绝新登录，同一台电脑可以重新登录；
 * - 同机位换号解锁：某台学生机成功登录新学生账号后，自动下线该 IP 上残留的其他学生账号会话；
 * - 老师“强制下线”：让某个学生的全部会话下线。
 * 被下线的会话编号保留 2 小时（连同原因），旧电脑再次请求时返回明确的提示，而不是笼统的“未登录”。
 */
@Component
public class SessionTracker implements HttpSessionListener {
    private static final long KICK_MEMORY_MS = 2 * 3600_000L;
    public static final String USER_ATTR = "ittools.userId";
    public static final String ROLE_ATTR = "ittools.role";
    public static final String IP_ATTR = "ittools.loginIp";
    public static final String LOG_ATTR = "ittools.loginLogId";
    public static final String MSG_RELOGIN = "你的账号已在其他电脑登录，本机已下线";
    public static final String MSG_SAME_PC_SWITCH = "本机已切换登录其他账号，当前账号已下线";
    public static final String MSG_TEACHER = "老师已让你的账号下线，请重新登录";

    private final Map<Long, Set<HttpSession>> byUser = new ConcurrentHashMap<>();
    private final Map<String, Kicked> kicked = new ConcurrentHashMap<>();
    private final LoginLogService loginLogs;

    public SessionTracker() {
        this(null);
    }

    @Autowired
    public SessionTracker(LoginLogService loginLogs) {
        this.loginLogs = loginLogs;
    }

    private static final class Kicked {
        final long at;
        final String reason;

        Kicked(long at, String reason) {
            this.at = at;
            this.reason = reason;
        }
    }

    public void register(Long userId, HttpSession session) {
        register(userId, null, session, null);
    }

    public void register(Long userId, HttpSession session, String ip) {
        register(userId, null, session, ip);
    }

    public void register(Long userId, Role role, HttpSession session, String ip) {
        // 防御性清理：若该 session 对象此前归属其他用户，先从旧用户集合中摘除
        Object prevUid = null;
        try {
            prevUid = session.getAttribute(USER_ATTR);
        } catch (IllegalStateException ignored) {
            return;
        }
        if (prevUid instanceof Long && !prevUid.equals(userId)) {
            detach((Long) prevUid, session);
        }
        session.setAttribute(USER_ATTR, userId);
        if (role != null) session.setAttribute(ROLE_ATTR, role.name());
        if (ip != null) session.setAttribute(IP_ATTR, ip);
        byUser.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet()).add(session);
    }

    /** 该用户除 keep 以外的会话（keep 为 null 时返回全部），调用方可先读取其中的属性再下线。 */
    public List<HttpSession> others(Long userId, HttpSession keep) {
        List<HttpSession> out = new ArrayList<>();
        Set<HttpSession> set = byUser.get(userId);
        if (set == null) return out;
        String keepId = keep == null ? null : keep.getId();
        for (HttpSession s : set) {
            if (keepId == null || !keepId.equals(s.getId())) out.add(s);
        }
        return out;
    }

    /**
     * 找出同一 IP 上属于其他学生账号的仍存活会话（不碰教师/管理员，也不碰本用户）。
     * 用于“同一台学生机已换登另一名学生时，自动释放原学生账号的占用锁”。
     */
    public List<HttpSession> studentSessionsAtIp(String ip, Long excludeUserId) {
        List<HttpSession> out = new ArrayList<>();
        if (ip == null || ip.isEmpty()) return out;
        for (Map.Entry<Long, Set<HttpSession>> entry : byUser.entrySet()) {
            Long uid = entry.getKey();
            if (uid.equals(excludeUserId)) continue;
            for (HttpSession s : new ArrayList<>(entry.getValue())) {
                try {
                    Object role = s.getAttribute(ROLE_ATTR);
                    if (!Role.STUDENT.name().equals(role)) continue;
                    Object sIp = s.getAttribute(IP_ATTR);
                    if (ip.equals(sIp)) out.add(s);
                } catch (IllegalStateException ignored) {
                    detach(uid, s);
                }
            }
        }
        return out;
    }

    /** 该用户仍然有效的会话的登录 IP（失效会话顺手清理；没记 IP 的记为空串）。 */
    public List<String> liveIps(Long userId) {
        List<String> out = new ArrayList<>();
        for (HttpSession s : others(userId, null)) {
            try {
                Object ip = s.getAttribute(IP_ATTR);
                out.add(ip == null ? "" : ip.toString());
            } catch (IllegalStateException ignored) {
                detach(userId, s);
            }
        }
        return out;
    }

    /** 当前在线的登录 IP（多个时取第一个），不在线返回 null。 */
    public String onlineIp(Long userId) {
        List<String> ips = liveIps(userId);
        return ips.isEmpty() ? null : ips.get(0);
    }

    public void kick(HttpSession s) {
        kick(s, MSG_RELOGIN);
    }

    public boolean kick(HttpSession s, String reason) {
        recordLogoutQuietly(s);
        Long uid = userIdQuietly(s);
        kicked.put(s.getId(), new Kicked(System.currentTimeMillis(), reason));
        try {
            s.invalidate();
            return true;
        } catch (IllegalStateException ignored) {
            if (uid != null) detach(uid, s);
            else detachEverywhere(s);
            return false;
        }
    }

    /** 让该用户的全部会话下线，返回实际下线的存活会话数。 */
    public int kickUser(Long userId, String reason) {
        int n = 0;
        for (HttpSession s : others(userId, null)) {
            if (kick(s, reason)) n++;
        }
        return n;
    }

    public boolean wasKicked(String sessionId) {
        return kickReason(sessionId) != null;
    }

    /** 被下线会话的原因；不是被下线的返回 null。 */
    public String kickReason(String sessionId) {
        long now = System.currentTimeMillis();
        kicked.values().removeIf(k -> now - k.at > KICK_MEMORY_MS);
        if (sessionId == null) return null;
        Kicked k = kicked.get(sessionId);
        return k == null ? null : k.reason;
    }

    @Override
    public void sessionDestroyed(HttpSessionEvent se) {
        HttpSession s = se.getSession();
        recordLogoutQuietly(s);
        Long uid = userIdQuietly(s);
        if (uid != null) {
            detach(uid, s);
        } else {
            detachEverywhere(s);
        }
    }

    private void recordLogoutQuietly(HttpSession s) {
        if (loginLogs == null) return;
        try {
            Object logId = s.getAttribute(LOG_ATTR);
            if (logId instanceof Long) loginLogs.recordLogout((Long) logId);
        } catch (RuntimeException ignored) {
            // 会话已失效或日志记录失败不影响下线
        }
    }

    private static Long userIdQuietly(HttpSession s) {
        try {
            Object uid = s.getAttribute(USER_ATTR);
            return uid instanceof Long ? (Long) uid : null;
        } catch (IllegalStateException e) {
            return null;
        }
    }

    private void detach(Long uid, HttpSession s) {
        String id = s.getId();
        byUser.computeIfPresent(uid, (k, set) -> {
            set.removeIf(x -> x == s || id.equals(x.getId()));
            return set.isEmpty() ? null : set;
        });
    }

    private void detachEverywhere(HttpSession s) {
        String id = s.getId();
        for (Long uid : new ArrayList<>(byUser.keySet())) {
            byUser.computeIfPresent(uid, (k, set) -> {
                set.removeIf(x -> x == s || id.equals(x.getId()));
                return set.isEmpty() ? null : set;
            });
        }
    }
}
