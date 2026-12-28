package com.ittools.monitor;

import org.hibernate.BaseSessionEventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerMapping;
import javax.servlet.*;
import javax.servlet.http.*;
import java.io.IOException;
import java.time.LocalTime;
import java.util.*;
import java.util.concurrent.TimeUnit;

@Component
@org.springframework.core.annotation.Order(-110)
public class PerformanceRecorder extends OncePerRequestFilter {
    private static final ThreadLocal<HttpServletRequest> CURRENT = new ThreadLocal<>();
    private static Window window = new Window();

    static class Window {
        final Map<String,Integer> flow = new TreeMap<>();
        int requests, errors, slowSql, dropped;
        long total, max;
        final List<Map<String,Object>> events = new ArrayList<>();

        void event(String kind, String detail, Long ms) {
            if (events.size() >= 30) { dropped++; return; }
            Map<String,Object> row = new LinkedHashMap<>();
            row.put("time", LocalTime.now().withNano(0).toString());
            row.put("kind", kind);
            row.put("detail", detail);
            row.put("ms", ms);
            events.add(row);
        }
    }

    static synchronized Window rotate() {
        Window previous = window;
        window = new Window();
        return previous;
    }

    private static String handler(HttpServletRequest request) {
        Object h = request == null ? null : request.getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE);
        if (!(h instanceof HandlerMethod)) return "background/unknown";
        HandlerMethod method = (HandlerMethod) h;
        return method.getBeanType().getSimpleName() + "." + method.getMethod().getName();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String uri = req.getServletPath();
        return "/api/mpagent/agent/poll".equals(uri) || !uri.startsWith("/api/") || uri.startsWith("/api/admin/performance");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        long start = System.nanoTime();
        CURRENT.set(req);
        boolean completed = false;
        try {
            chain.doFilter(req, res);
            completed = true;
        } finally {
            CURRENT.remove();
            record(req, completed ? res.getStatus() : 500, TimeUnit.NANOSECONDS.toMillis(System.nanoTime()-start));
        }
    }

    static synchronized void record(HttpServletRequest req, int status, long ms) {
        window.requests++;
        String path = req.getServletPath();
        String stage = null;
        if ("/api/auth/login".equals(path)) stage = "login";
        if ("/api/student/lessons/current".equals(path))
            stage = Boolean.FALSE.equals(req.getAttribute("monitor.lessonFound")) ? "empty" : "current";
        if (path.startsWith("/api/student/lessons/") && path.endsWith("/join")) stage = "join";
        if (stage != null) {
            window.flow.merge(stage+"_"+status,1,Integer::sum);
            if (status >= 400 && status < 500) window.event("HTTP "+status,stage,ms);
        }
        window.total += ms;
        window.max = Math.max(window.max, ms);
        if (status >= 500) window.errors++;
        if (ms >= 1000 || status >= 500)
            window.event("HTTP " + status, handler(req), ms);
        String stats = req.getHeader("X-Client-Stats");
        if (stats != null && stats.length() <= 7 && stats.matches("[0-9]{1,3},[0-9]{1,3}"))
            window.event("浏览器自报", "长任务,脚本错误 = " + stats, null);
    }

    static void sql(long start) {
        long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime()-start);
        if (start != 0 && ms >= 500) {
            String source = Arrays.stream(Thread.currentThread().getStackTrace())
                    .filter(f -> f.getClassName().startsWith("com.ittools.") && !f.getClassName().startsWith("com.ittools.monitor."))
                    .findFirst().map(StackTraceElement::toString).orElse("");
            synchronized (PerformanceRecorder.class) {
                window.slowSql++;
                window.event("慢 SQL", handler(CURRENT.get()) + " " + source, ms);
            }
        }
    }

    // Hibernate creates one listener per session. Never write SQL text or bind values.
    public static class SqlTimer extends BaseSessionEventListener {
        private long start;
        @Override public void jdbcExecuteStatementStart() { start = System.nanoTime(); }
        @Override public void jdbcExecuteStatementEnd() {
            sql(start);
            start = 0;
        }
        @Override public void jdbcExecuteBatchStart() { jdbcExecuteStatementStart(); }
        @Override public void jdbcExecuteBatchEnd() { jdbcExecuteStatementEnd(); }
    }
}
