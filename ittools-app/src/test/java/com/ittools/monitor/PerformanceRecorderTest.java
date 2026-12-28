package com.ittools.monitor;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import static org.assertj.core.api.Assertions.assertThat;

class PerformanceRecorderTest {
    @Test
    void distinguishesEmptyFromAuthFailureAndBoundsEventMemory() {
        PerformanceRecorder.rotate();
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setServletPath("/api/student/lessons/current");
        r.setQueryString("secret=test-secret");
        r.setAttribute("monitor.lessonFound",false);
        PerformanceRecorder.record(r,200,40);
        r.removeAttribute("monitor.lessonFound");
        PerformanceRecorder.record(r,401,20);
        for (int i=0;i<32;i++) PerformanceRecorder.record(r,200,1300);
        PerformanceRecorder.Window w = PerformanceRecorder.rotate();
        assertThat(w.flow).containsEntry("empty_200",1).containsEntry("current_401",1)
                .containsEntry("current_200",32);
        assertThat(w.events).hasSize(30);
        assertThat(w.dropped).isEqualTo(3);
        assertThat(w.events.toString()).doesNotContain("test-secret");
        assertThat(PerformanceRecorder.rotate().requests).isZero();
    }
}
