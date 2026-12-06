package com.ittools.interact.service;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ActivityServiceTest {
    private static Map<String, Object> item(String qtype, String answer, boolean numeric) {
        Map<String, Object> m = new HashMap<>();
        m.put("qtype", qtype);
        if (answer != null) m.put("answer", answer);
        if (numeric) m.put("numeric", true);
        return m;
    }

    @Test
    void judgesSurveyAnswersAcrossAllQuestionTypes() {
        assertThat(ActivityService.judgeAnswer(item("SINGLE", null, false), "A")).isNull();
        assertThat(ActivityService.judgeAnswer(item("JUDGE", "T", false), "T")).isTrue();
        assertThat(ActivityService.judgeAnswer(item("JUDGE", "T", false), "F")).isFalse();
        assertThat(ActivityService.judgeAnswer(item("SINGLE", "B", false), "b")).isTrue();
        assertThat(ActivityService.judgeAnswer(item("MULTI", "AC", false), Arrays.asList("C", "A"))).isTrue();
        assertThat(ActivityService.judgeAnswer(item("MULTI", "AC", false), Arrays.asList("A", "B"))).isFalse();
        assertThat(ActivityService.judgeAnswer(item("FILL", "JSON|json格式", false), " json ")).isTrue();
        assertThat(ActivityService.judgeAnswer(item("FILL", "JSON|json格式", false), "XML")).isFalse();
        assertThat(ActivityService.judgeAnswer(item("FILL", "20|20.0", true), "20.00")).isTrue();
        assertThat(ActivityService.judgeAnswer(item("FILL", "20", true), "21")).isFalse();
        assertThat(ActivityService.judgeAnswer(item("MATCH", "CAB", false), "CAB")).isTrue();
        assertThat(ActivityService.judgeAnswer(item("MATCH", "CAB", false), "ACB")).isFalse();
        assertThat(ActivityService.judgeAnswer(item("MATCH", "CAB", false), "CAA")).isFalse();
    }
}
