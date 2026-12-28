package com.ittools.platform;

import com.ittools.platform.domain.Role;
import com.ittools.platform.security.KickedSessionFilter;
import com.ittools.platform.security.SessionTracker;
import com.ittools.platform.service.LoginLogService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;

import javax.servlet.http.Cookie;
import javax.servlet.http.HttpSession;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/**
 * 同机位学生换号自动解锁、教师会话保护、被踢会话过滤器防死循环单元测试。
 */
class SessionTrackerTest {

    @Test
    void studentSessionsAtIpFindsOnlyOtherStudentsAndNeverTouchesTeacherOrAdmin() {
        LoginLogService logs = mock(LoginLogService.class);
        SessionTracker tracker = new SessionTracker(logs);

        MockHttpSession stuA = new MockHttpSession(null, "sess-a");
        MockHttpSession stuB = new MockHttpSession(null, "sess-b");
        MockHttpSession stuOtherPc = new MockHttpSession(null, "sess-c");
        MockHttpSession teacherSamePc = new MockHttpSession(null, "sess-t");
        MockHttpSession adminSamePc = new MockHttpSession(null, "sess-adm");

        stuB.setAttribute(SessionTracker.LOG_ATTR, 88L);
        tracker.register(1L, Role.STUDENT, stuA, "192.168.10.21");
        tracker.register(2L, Role.STUDENT, stuB, "192.168.10.21");
        tracker.register(3L, Role.STUDENT, stuOtherPc, "192.168.10.22");
        tracker.register(100L, Role.TEACHER, teacherSamePc, "192.168.10.21");
        tracker.register(200L, Role.ADMIN, adminSamePc, "192.168.10.21");

        List<HttpSession> found = tracker.studentSessionsAtIp("192.168.10.21", 1L);
        assertThat(found).containsExactly(stuB);

        // 下线 B 后记录退出日志、标记原因并清除在线 IP
        assertThat(tracker.kick(stuB, SessionTracker.MSG_SAME_PC_SWITCH)).isTrue();
        verify(logs).recordLogout(88L);
        assertThat(tracker.kickReason("sess-b")).isEqualTo(SessionTracker.MSG_SAME_PC_SWITCH);
        assertThat(tracker.onlineIp(2L)).isNull();
        // A、教师、管理员不受影响
        assertThat(tracker.onlineIp(1L)).isEqualTo("192.168.10.21");
        assertThat(tracker.onlineIp(100L)).isEqualTo("192.168.10.21");
        assertThat(tracker.onlineIp(200L)).isEqualTo("192.168.10.21");
    }

    @Test
    void registerReusedSessionDetachesPreviousUser() {
        SessionTracker tracker = new SessionTracker();
        MockHttpSession shared = new MockHttpSession(null, "sess-shared");
        tracker.register(10L, Role.STUDENT, shared, "10.0.0.5");
        assertThat(tracker.onlineIp(10L)).isEqualTo("10.0.0.5");

        tracker.register(20L, Role.STUDENT, shared, "10.0.0.5");
        assertThat(tracker.onlineIp(10L)).isNull();
        assertThat(tracker.onlineIp(20L)).isEqualTo("10.0.0.5");
    }

    @Test
    void kickedSessionFilterSkipsPublicEndpointsAndClearsCookieOnProtectedApi() throws Exception {
        SessionTracker tracker = new SessionTracker();
        MockHttpSession old = new MockHttpSession(null, "kicked-id-1");
        tracker.register(1L, Role.STUDENT, old, "10.0.0.9");
        tracker.kick(old, SessionTracker.MSG_SAME_PC_SWITCH);

        KickedSessionFilter filter = new KickedSessionFilter(tracker);

        // 1. 公开接口 /api/public/settings、登录、退出、助手接口一律放行，避免跳回登录页时死循环弹窗
        for (String openUri : new String[]{
                "/api/public/settings",
                "/api/auth/login",
                "/api/auth/logout",
                "/api/auth/sso",
                "/api/mpagent/agent/heartbeat",
                "/api/mpagent/mindplus/status"
        }) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", openUri);
            req.setRequestedSessionId("kicked-id-1");
            req.setRequestedSessionIdValid(false);
            MockHttpServletResponse resp = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();
            filter.doFilter(req, resp, chain);
            assertThat(resp.getStatus()).as(openUri).isEqualTo(200);
            assertThat(chain.getRequest()).as(openUri + " should pass through").isNotNull();
        }

        // 2. 受保护接口 /api/auth/me 和业务接口返回 401 + kicked 标记 + 清理 JSESSIONID Cookie
        for (String protectedUri : new String[]{"/api/auth/me", "/api/student/records"}) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", protectedUri);
            req.setRequestedSessionId("kicked-id-1");
            req.setRequestedSessionIdValid(false);
            MockHttpServletResponse resp = new MockHttpServletResponse();
            MockFilterChain chain = new MockFilterChain();
            filter.doFilter(req, resp, chain);

            assertThat(resp.getStatus()).as(protectedUri).isEqualTo(401);
            assertThat(resp.getContentAsString()).contains("\"kicked\":true").contains(SessionTracker.MSG_SAME_PC_SWITCH);
            Cookie c = resp.getCookie("JSESSIONID");
            assertThat(c).isNotNull();
            assertThat(c.getMaxAge()).isZero();
            assertThat(chain.getRequest()).isNull();
        }
    }
}
