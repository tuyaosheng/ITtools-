package com.ittools.classroom;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.support.AbstractPostgresIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 回归测试：真实局域网学生机 IP 未在 lab_workstation 登记（pcName 为 null）时，
 * 进课签到不应因 PostgreSQL 无类型 NULL 参数（:pc IS NOT NULL）报 500，且换号进课能清除同 IP 旧绑定。
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class LessonJoinUnregisteredIpIT extends AbstractPostgresIT {
    @Autowired
    TestRestTemplate rest;
    @Autowired
    JdbcTemplate db;
    final ObjectMapper om = new ObjectMapper();

    private HttpHeaders session(String body) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<String> login = rest.postForEntity("/api/auth/login", new HttpEntity<>(body, h), String.class);
        assertThat(login.getStatusCode()).as(body).isEqualTo(HttpStatus.OK);
        List<String> setCookies = login.getHeaders().get(HttpHeaders.SET_COOKIE);
        HttpHeaders sess = new HttpHeaders();
        sess.setContentType(MediaType.APPLICATION_JSON);
        sess.add(HttpHeaders.COOKIE, setCookies.stream().map(sc -> sc.split(";", 2)[0]).collect(Collectors.joining("; ")));
        for (String sc : setCookies) {
            String pair = sc.split(";", 2)[0].trim();
            if (pair.startsWith("XSRF-TOKEN=")) sess.add("X-XSRF-TOKEN", pair.substring("XSRF-TOKEN=".length()));
        }
        return sess;
    }

    @Test
    void joinFromUnregisteredLanIpSucceedsAndClearsPreviousSameIpBinding() throws Exception {
        String suffix = String.valueOf(System.nanoTime());
        HttpHeaders admin = session("{\"role\":\"ADMIN\",\"loginName\":\"admin\",\"password\":\"admin123\"}");
        Long teacherId = om.readTree(rest.postForEntity("/api/admin/users",
                new HttpEntity<>("{\"role\":\"TEACHER\",\"loginName\":\"t_join_" + suffix + "\",\"name\":\"张老师\",\"password\":\"pass1234\"}", admin),
                String.class).getBody()).path("data").path("id").asLong();
        Long syId = db.queryForObject("SELECT id FROM school_year ORDER BY id LIMIT 1", Long.class);
        Long classId = om.readTree(rest.postForEntity("/api/admin/classes",
                new HttpEntity<>("{\"schoolYearId\":" + syId + ",\"name\":\"30班" + suffix + "\"}", admin),
                String.class).getBody()).path("data").asLong();
        Long stu1Id = om.readTree(rest.postForEntity("/api/admin/users",
                new HttpEntity<>("{\"role\":\"STUDENT\",\"name\":\"甲同学\",\"studentNo\":\"01\",\"classId\":" + classId + ",\"password\":\"pass1234\"}", admin),
                String.class).getBody()).path("data").path("id").asLong();
        Long stu2Id = om.readTree(rest.postForEntity("/api/admin/users",
                new HttpEntity<>("{\"role\":\"STUDENT\",\"name\":\"乙同学\",\"studentNo\":\"02\",\"classId\":" + classId + ",\"password\":\"pass1234\"}", admin),
                String.class).getBody()).path("data").path("id").asLong();
        String stu1Login = db.queryForObject("SELECT login_name FROM users WHERE id = ?", String.class, stu1Id);
        String stu2Login = db.queryForObject("SELECT login_name FROM users WHERE id = ?", String.class, stu2Id);

        HttpHeaders teacher = session("{\"role\":\"TEACHER\",\"loginName\":\"t_join_" + suffix + "\",\"password\":\"pass1234\"}");
        Long courseId = om.readTree(rest.postForEntity("/api/teacher/courses",
                new HttpEntity<>("{\"name\":\"测试课程" + suffix + "\"}", teacher),
                String.class).getBody()).path("data").path("id").asLong();
        Long lessonId = om.readTree(rest.postForEntity("/api/teacher/lessons/start",
                new HttpEntity<>("{\"courseId\":" + courseId + ",\"classId\":" + classId + "}", teacher),
                String.class).getBody()).path("data").path("id").asLong();

        // 模拟未在 lab_workstation 登记的真实局域网 IP（pcName == null）
        String unregisteredIp = "10.30.99.88";
        HttpHeaders s1 = session("{\"role\":\"STUDENT\",\"loginName\":\"" + stu1Login + "\",\"password\":\"pass1234\"}");
        s1.add("X-Forwarded-For", unregisteredIp);
        ResponseEntity<String> r1 = rest.postForEntity("/api/student/lessons/" + lessonId + "/join", new HttpEntity<>("{}", s1), String.class);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode d1 = om.readTree(r1.getBody()).path("data");
        assertThat(d1.path("myAttendance").path("status").asText()).isEqualTo("PRESENT");

        // 同一台未登记 IP 的学生机换号进课，应成功并清除甲同学的 IP 绑定
        HttpHeaders s2 = session("{\"role\":\"STUDENT\",\"loginName\":\"" + stu2Login + "\",\"password\":\"pass1234\"}");
        s2.add("X-Forwarded-For", unregisteredIp);
        ResponseEntity<String> r2 = rest.postForEntity("/api/student/lessons/" + lessonId + "/join", new HttpEntity<>("{}", s2), String.class);
        assertThat(r2.getStatusCode()).isEqualTo(HttpStatus.OK);

        Map<String, Object> att1 = db.queryForMap("SELECT status, ip_address, pc_name FROM lesson_attendance WHERE lesson_id = ? AND student_id = ?", lessonId, stu1Id);
        Map<String, Object> att2 = db.queryForMap("SELECT status, ip_address, pc_name FROM lesson_attendance WHERE lesson_id = ? AND student_id = ?", lessonId, stu2Id);
        assertThat(att1.get("status")).isEqualTo("PRESENT");
        assertThat(att1.get("ip_address")).isNull();
        assertThat(att2.get("status")).isEqualTo("PRESENT");
        assertThat(att2.get("ip_address")).isEqualTo(unregisteredIp);
        assertThat(att2.get("pc_name")).isNull();
    }
}
