package com.ittools.classroom;

import com.ittools.classroom.service.LessonService;
import com.ittools.lab.service.LabQueryService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LessonServiceJoinTest {

    @Test
    void joinWithUnregisteredLanIpDoesNotBindUntypedNullPcInWhereClause() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        LabQueryService lab = mock(LabQueryService.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

        Map<String, Object> lesson = new HashMap<>();
        lesson.put("id", 10L);
        lesson.put("classId", 30L);
        lesson.put("groupModelId", null);

        Map<String, Object> ws = new HashMap<>();
        ws.put("ip", "10.30.1.88");
        ws.put("workstationId", null);
        ws.put("pcName", null);

        when(jdbc.queryForList(anyString(), any(SqlParameterSource.class)))
                .thenReturn(Collections.singletonList(lesson))
                .thenReturn(Collections.singletonList(lesson))
                .thenReturn(Collections.emptyList());
        when(jdbc.queryForObject(anyString(), any(SqlParameterSource.class), eq(Long.class))).thenReturn(1L);
        when(jdbc.queryForObject(anyString(), any(SqlParameterSource.class), eq(String.class))).thenReturn("ACTIVE");
        when(jdbc.queryForList(anyString(), any(SqlParameterSource.class), eq(Integer.class))).thenReturn(Collections.emptyList());
        when(lab.workstationByIp("10.30.1.88")).thenReturn(ws);

        LessonService service = new LessonService(jdbc, null, null, null, lab, events);
        service.join(1001L, 10L, "10.30.1.88");

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(jdbc, atLeastOnce()).update(sqlCaptor.capture(), any(SqlParameterSource.class));
        List<String> updates = sqlCaptor.getAllValues();
        assertThat(updates).anySatisfy(sql -> {
            assertThat(sql).contains("UPDATE lesson_attendance SET pc_name = NULL, ip_address = NULL");
            assertThat(sql).contains("ip_address = :ip");
            assertThat(sql).doesNotContain(":pc");
        });
    }

    @Test
    void joinWithRegisteredLanIpClearsByIpOrPcNameWithoutNullableTest() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        LabQueryService lab = mock(LabQueryService.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

        Map<String, Object> lesson = new HashMap<>();
        lesson.put("id", 10L);
        lesson.put("classId", 30L);
        lesson.put("groupModelId", null);

        Map<String, Object> ws = new HashMap<>();
        ws.put("ip", "10.30.1.12");
        ws.put("workstationId", 12L);
        ws.put("pcName", "A12");

        when(jdbc.queryForList(anyString(), any(SqlParameterSource.class)))
                .thenReturn(Collections.singletonList(lesson))
                .thenReturn(Collections.singletonList(lesson))
                .thenReturn(Collections.emptyList());
        when(jdbc.queryForObject(anyString(), any(SqlParameterSource.class), eq(Long.class))).thenReturn(1L);
        when(jdbc.queryForObject(anyString(), any(SqlParameterSource.class), eq(String.class))).thenReturn("ACTIVE");
        when(jdbc.queryForList(anyString(), any(SqlParameterSource.class), eq(Integer.class))).thenReturn(Collections.emptyList());
        when(lab.workstationByIp("10.30.1.12")).thenReturn(ws);

        LessonService service = new LessonService(jdbc, null, null, null, lab, events);
        service.join(1002L, 10L, "10.30.1.12");

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(jdbc, atLeastOnce()).update(sqlCaptor.capture(), any(SqlParameterSource.class));
        List<String> updates = sqlCaptor.getAllValues();
        assertThat(updates).anySatisfy(sql -> {
            assertThat(sql).contains("UPDATE lesson_attendance SET pc_name = NULL, ip_address = NULL");
            assertThat(sql).contains("(ip_address = :ip OR pc_name = :pc)");
            assertThat(sql).doesNotContain("IS NOT NULL");
        });
    }
}
