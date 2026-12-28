package com.ittools.platform.security;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.servlet.FilterChain;
import javax.servlet.ServletException;
import javax.servlet.http.Cookie;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;

/**
 * 被“重复登录”、同机换号或老师“强制下线”踢下线的旧会话再次访问需鉴权接口时，返回 401 并说明原因。
 * 排除公开接口（/api/public/**、登录/退出/SSO、掌控板助手），并主动清理失效 JSESSIONID Cookie，
 * 避免跳转回 /login 拉取公共配置时触发死循环弹窗。
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class KickedSessionFilter extends OncePerRequestFilter {
    private final SessionTracker tracker;

    public KickedSessionFilter(SessionTracker tracker) {
        this.tracker = tracker;
    }

    private static boolean shouldCheck(String uri) {
        if (!uri.startsWith("/api/")) return false;
        if (uri.startsWith("/api/public/")) return false;
        if (uri.startsWith("/api/mpagent/agent/") || uri.startsWith("/api/mpagent/mindplus/")) return false;
        if ("/api/auth/login".equals(uri) || "/api/auth/logout".equals(uri) || "/api/auth/sso".equals(uri)) return false;
        return true;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse resp, FilterChain chain) throws ServletException, IOException {
        String uri = req.getRequestURI();
        String reason = shouldCheck(uri) && req.getRequestedSessionId() != null
                && !req.isRequestedSessionIdValid() ? tracker.kickReason(req.getRequestedSessionId()) : null;
        if (reason != null) {
            Cookie expired = new Cookie("JSESSIONID", "");
            expired.setPath(req.getContextPath().isEmpty() ? "/" : req.getContextPath());
            expired.setHttpOnly(true);
            expired.setMaxAge(0);
            resp.addCookie(expired);
            resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            resp.setContentType("application/json;charset=UTF-8");
            String escaped = reason.replace("\\", "\\\\").replace("\"", "\\\"").replace("\r", "").replace("\n", " ");
            resp.getWriter().write("{\"code\":401,\"message\":\"" + escaped + "\",\"data\":{\"kicked\":true}}");
            return;
        }
        chain.doFilter(req, resp);
    }
}
