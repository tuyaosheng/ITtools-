package com.ittools.platform.web;

import com.ittools.platform.domain.Role;
import com.ittools.platform.security.AppUserDetails;
import com.ittools.platform.security.LoginPolicy;
import com.ittools.platform.security.LoginRequest;
import com.ittools.platform.security.MultiLoginAuthenticationProvider;
import com.ittools.platform.security.SessionTracker;
import com.ittools.platform.service.LookupService;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * BINDING Java 8 / Spring Boot 2.7 / Spring Security 5.x translation of the
 * task brief: javax.servlet.http.* (not jakarta.servlet.http.*) since Spring
 * Boot 2.7 runs on the Servlet 4 / javax.servlet API.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final MultiLoginAuthenticationProvider provider;
    private final LookupService lookups;
    private final List<LoginPolicy> policies;
    private final com.ittools.platform.service.LoginLogService loginLogs;
    private static final String LOG_ATTR = SessionTracker.LOG_ATTR;
    private final SessionTracker sessions;
    private final com.ittools.platform.settings.SystemSettingService settings;
    private final com.ittools.platform.security.SsoService sso;
    private final SecurityContextRepository repo = new HttpSessionSecurityContextRepository();

    public AuthController(MultiLoginAuthenticationProvider provider, LookupService lookups,
                          java.util.Optional<List<LoginPolicy>> policies, com.ittools.platform.service.LoginLogService loginLogs,
                          SessionTracker sessions, com.ittools.platform.settings.SystemSettingService settings,
                          com.ittools.platform.security.SsoService sso) {
        this.sso = sso;
        this.loginLogs = loginLogs;
        this.sessions = sessions;
        this.settings = settings;
        this.provider = provider;
        this.lookups = lookups;
        this.policies = policies.orElse(Collections.<LoginPolicy>emptyList());
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@RequestBody LoginRequest req,
                                                    HttpServletRequest request, HttpServletResponse response) {
        AppUserDetails ud = provider.authenticate(req);
        establish(ud, request, response);
        return ApiResponse.ok(principalPayload(ud));
    }

    /**
     * 第三方程序登录学生界面（原 weblogin.aspx?id=&checknum=）。第三方程序与平台共享密钥，生成一次性签名链接：
     * /api/auth/sso?u=学号&t=Unix秒&s=HMAC-SHA256(密钥, "学号|t") 的十六进制，5 分钟内有效且只能使用一次。
     */
    @GetMapping("/sso")
    public void sso(@RequestParam("u") String u, @RequestParam("t") long t, @RequestParam("s") String sig,
                    @RequestParam(value = "r", required = false) String target,
                    HttpServletRequest request, HttpServletResponse response) throws java.io.IOException {
        String error = sso.verify(u, t, sig);
        if (error == null) {
            try {
                AppUserDetails ud = provider.studentByXjh(u);
                establish(ud, request, response);
            } catch (RuntimeException e) {
                error = e.getMessage();
            }
        }
        if (error != null) {
            response.sendRedirect("/login?sso=" + java.net.URLEncoder.encode(error, "UTF-8"));
            return;
        }
        String go = target != null && target.startsWith("/student/") && !target.contains("//") && !target.contains("\\") ? target : "/student/home";
        response.sendRedirect(go);
    }

    private void establish(AppUserDetails ud, HttpServletRequest request, HttpServletResponse response) {
        String ip = ClientIp.of(request);
        for (LoginPolicy p : policies) {
            p.check(ud, ip);
        }
        boolean single = ud.role() == Role.STUDENT && settings.getBool(com.ittools.platform.settings.SystemSettingService.SINGLE_LOGIN);
        // “先登录的占用”：账号在别的电脑（不同 IP）上还在线时拒绝；同一台电脑（关了浏览器、刷新、重启）可以重新登录
        if (single && "KEEP_FIRST".equals(settings.get(com.ittools.platform.settings.SystemSettingService.SINGLE_LOGIN_MODE))) {
            for (String other : sessions.liveIps(ud.userId())) {
                if (!other.equals(ip)) {
                    throw new PolicyViolationException("这个账号已在 " + (other.isEmpty() ? "另一台电脑" : other)
                            + " 上登录，不能在这台电脑登录。要换电脑，请找老师强制下线");
                }
            }
        }
        // 销毁当前浏览器可能残留的旧会话（如未点退出直接进 /login 切换账号），避免旧用户残留锁死并同时防会话固定攻击
        HttpSession prev = request.getSession(false);
        if (prev != null) {
            try {
                Object prevLogId = prev.getAttribute(LOG_ATTR);
                if (prevLogId instanceof Long) loginLogs.recordLogout((Long) prevLogId);
                prev.invalidate();
            } catch (IllegalStateException ignored) {
                // 旧会话已失效
            }
        }
        HttpSession current = request.getSession(true);
        Authentication auth = new UsernamePasswordAuthenticationToken(ud, null, ud.getAuthorities());
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(auth);
        SecurityContextHolder.setContext(ctx);
        repo.saveContext(ctx, request, response);
        current.setAttribute(LOG_ATTR, loginLogs.recordLogin(ud.userId(), ip));
        // 学生账号同一时间只允许一处登录：
        // 1) 让本账号在其他会话下线（“先登录的占用”时走到这里的只剩同一台电脑的旧会话）；
        // 2) 若在真实机房电脑（非本机回环 127.0.0.1）上登录，自动释放同一 IP 上残留的其他学生账号会话，
        //    避免 A 误登 B 后改登 A（无论是否点退出/换浏览器/清 Cookie）导致 B 仍被锁在 A 的电脑上。
        if (single) {
            for (HttpSession old : sessions.others(ud.userId(), current)) {
                sessions.kick(old, SessionTracker.MSG_RELOGIN);
            }
            if (isLanStudentIp(ip)) {
                for (HttpSession stale : sessions.studentSessionsAtIp(ip, ud.userId())) {
                    if (!stale.getId().equals(current.getId())) {
                        sessions.kick(stale, SessionTracker.MSG_SAME_PC_SWITCH);
                    }
                }
            }
        }
        sessions.register(ud.userId(), ud.role(), current, ip);
    }

    private static boolean isLanStudentIp(String ip) {
        return ip != null && !ip.isEmpty() && !"127.0.0.1".equals(ip) && !"::1".equals(ip);
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(HttpServletRequest request) {
        HttpSession s = request.getSession(false);
        if (s != null) {
            try {
                Object logId = s.getAttribute(LOG_ATTR);
                if (logId instanceof Long) loginLogs.recordLogout((Long) logId);
                s.invalidate();
            } catch (IllegalStateException ignored) {
                // 已失效
            }
        }
        SecurityContextHolder.clearContext();
        return ApiResponse.ok(null);
    }

    @GetMapping("/me")
    public ApiResponse<Map<String, Object>> me(@AuthenticationPrincipal AppUserDetails ud) {
        if (ud == null) {
            throw new InsufficientAuthenticationException("未登录");
        }
        return ApiResponse.ok(principalPayload(ud));
    }

    private Map<String, Object> principalPayload(AppUserDetails ud) {
        Map<String, Object> m = new HashMap<>();
        m.put("userId", ud.userId());
        m.put("name", ud.getUsername());
        m.put("displayName", ud.displayName());
        m.put("classId", ud.classId());
        m.put("role", ud.role().name());
        m.put("permissions", lookups.permissionCodesForRole(ud.role()));
        m.put("canAdmin", ud.canAdmin());   // 能进管理后台（管理员，或兼任管理员的教师）
        return m;
    }
}
