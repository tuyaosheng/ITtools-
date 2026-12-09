package com.ittools.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.platform.storage.FileStorageService;
import com.ittools.homework.service.HomeworkService;
import org.springframework.mock.web.MockMultipartFile;
import com.ittools.support.AbstractPostgresIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.stream.Collectors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "ITTOOLS_AI_ENABLED=true", "ITTOOLS_AI_BASE_URL=https://example.invalid/v1",
        "ITTOOLS_AI_MODEL=environment-model", "ITTOOLS_AI_API_KEY=it-only-placeholder"
})
class TeachingAiIT extends AbstractPostgresIT {
    @Autowired JdbcTemplate jdbc;
    @Autowired TestRestTemplate http;
    @Autowired ObjectMapper json;
    @Autowired PasswordEncoder passwords;
    @Autowired FileStorageService storage;
    @Autowired TeacherAiProfiles profiles;
    @Autowired HomeworkService homework;
    @MockBean TeachingAiClient ai;

    @DynamicPropertySource
    static void keyPath(DynamicPropertyRegistry registry) throws Exception {
        String path = Files.createTempDirectory("ittools-ai-it-").resolve("teacher.key").toString();
        registry.add("ITTOOLS_AI_KEYSTORE_PATH", () -> path);
    }

    @Test
    void analyzesAggregatesAndPublishesFeedbackOnlyForTheCurrentSubmission() throws Exception {
        String hash = passwords.encode("ai-test-pass");
        long teacher = insert("INSERT INTO users(role,name,login_name,password_hash) VALUES ('TEACHER','AI Test','ai_test',?)", hash);
        long otherTeacher = insert("INSERT INTO users(role,name,login_name,password_hash) VALUES ('TEACHER','AI Outsider','ai_other',?)", hash);
        long year = insert("INSERT INTO school_year(year_code,label) VALUES ('AI2082','AI Year')");
        long klass = insert("INSERT INTO klass(school_year_id,name) VALUES (?, 'AI Class')", year);
        long student = insert("INSERT INTO users(role,name,xjh,student_no,password_hash,class_id,enroll_year_id) "
                + "VALUES ('STUDENT','Example Learner','AI208201','35',?,?,?)", hash, klass, year);
        long partner = insert("INSERT INTO users(role,name,xjh,password_hash,class_id,enroll_year_id) "
                + "VALUES ('STUDENT','Other Learner','AI208202',?,?,?)", hash, klass, year);
        long course = insert("INSERT INTO course(teacher_id,name) VALUES (?, 'AI Course')", teacher);
        long past = insert("INSERT INTO lesson(course_id,teacher_id,class_id,status,started_at,ended_at) "
                + "VALUES (?,?,?,'ENDED',now()-interval '3 days',now()-interval '3 days' + interval '45 minutes')", course, teacher, klass);
        insert("INSERT INTO lesson(course_id,teacher_id,class_id,status,started_at,ended_at) "
                + "VALUES (?,?,?,'ENDED',now()-interval '2 days',now()-interval '2 days' + interval '45 minutes')", course, otherTeacher, klass);
        jdbc.update("INSERT INTO lesson_attendance(lesson_id,student_id,status) VALUES (?,?,'PRESENT')", past, student);
        long lesson = insert("INSERT INTO lesson(course_id,teacher_id,class_id) VALUES (?,?,?)", course, teacher, klass);
        jdbc.update("INSERT INTO lesson_attendance(lesson_id,student_id,status) VALUES (?,?,'PRESENT')", lesson, student);
        jdbc.update("INSERT INTO help_request(lesson_id,student_id,message) VALUES (?,?,'private help message')", lesson, student);
        long problem = insert("INSERT INTO py_problem(teacher_id,title,description) VALUES (?, 'AI Python', '<p>输出整数</p>')", teacher);
        long page = insert("INSERT INTO course_page(course_id,seq,title,page_type,ref_id) VALUES (?,1,'Python','PYTHON',?)", course, problem);
        long python = insert("INSERT INTO py_submission(problem_id,student_id,lesson_id,page_id,submitted_code,code,score,max_score,"
                + "problem_version,submit_count,detail,graded_at) VALUES (?,?,?,?,?,?,5,10,1,1,?,now())", problem, student, lesson, page,
                "# Example Learner AI208201\napi_key = 'private-key'\nprint(1)", "print('unsent draft')",
                "[{\"name\":\"private testcase\",\"hidden\":true,\"seq\":1,\"passed\":false,\"stdout\":\"private stdout\"}]");
        long workPage = insert("INSERT INTO course_page(course_id,seq,title,page_type,content) VALUES (?,2,'Mind+','HOMEWORK','<p>显示读数</p>')", course);
        byte[] program;
        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            try (ZipOutputStream zipped = new ZipOutputStream(output)) {
                zipped.putNextEntry(new ZipEntry("project.json"));
                zipped.write("{\"targets\":[{\"blocks\":{\"a\":{\"opcode\":\"control_forever\",\"inputs\":{\"SUBSTACK\":[2,\"b\"]}},\"b\":{\"opcode\":\"looks_say\",\"parent\":\"a\",\"fields\":{\"TEXT\":[\"private literal\"]}}}}]}".getBytes(StandardCharsets.UTF_8));
            }
            program = output.toByteArray();
        }
        String path = storage.storeBytes(program, "ai-it", "student.mpcode").getRelPath();
        try {
            jdbc.update("UPDATE lesson_attendance SET group_no=1 WHERE lesson_id=? AND student_id=?", past, student);
            jdbc.update("INSERT INTO lesson_attendance(lesson_id,student_id,status,group_no) VALUES (?,?,'PRESENT',1)", past, partner);
            jdbc.update("INSERT INTO lesson_ai_group_page(lesson_id,page_id) VALUES (?,?)", past, workPage);
            insert("INSERT INTO submission(lesson_id,page_id,student_id,file_path,file_name,file_size,auto_score,auto_max,auto_detail) "
                            + "VALUES (?,?,?,?,'group.mpcode',?,10,10,?)", past, workPage, partner, path, program.length,
                    "[{\"name\":\"显示积木\",\"passed\":true}]");
            long mindplus = insert("INSERT INTO submission(lesson_id,page_id,student_id,file_path,file_name,file_size,auto_score,auto_max,auto_detail) "
                    + "VALUES (?,?,?,?,'student.mpcode',?,5,10,?)", lesson, workPage, student, path, program.length,
                    "[{\"name\":\"显示积木\",\"passed\":false}]");
            when(ai.chat(anyLong(), anyString(), any())).thenAnswer(call -> {
                assertThat(call.getArgument(0, Long.class)).isEqualTo(teacher);
                String sys = call.getArgument(1, String.class);
                assertThat(sys).contains("总卡与隐私");
                @SuppressWarnings("unchecked")
                List<java.util.Map<String, String>> hist = call.getArgument(2, List.class);
                return "启发回复（第" + ((hist.size() + 1) / 2) + "轮）：可以从安全与便利权衡。";
            });
            when(ai.generate(anyLong(), anyString(), any())).thenAnswer(call -> {
                assertThat(call.getArgument(0, Long.class)).isEqualTo(teacher);
                String evidence = json.writeValueAsString(call.getArgument(2, Object.class));
                assertThat(evidence).doesNotContain("Example Learner", "AI208201", "private", "unsent draft");
                if (evidence.contains("surveyResponseCount")) {
                    assertThat(evidence).contains("\"pending\":1", "\"failed\":1", "\"current\":1");
                    return json.readTree("{\"summary\":\"观察任务完成情况\",\"trend\":\"对照同一班\",\"comment\":\"本节继续练习\",\"observations\":[\"核对显示积木\"],\"actions\":[\"演示验证\"]}");
                }
                if (evidence.contains("teacherScope")) {
                    return json.readTree(evidence.contains("\"question\":\"光照如何测\"") ? "{\"related\":true,\"answer\":\"用光敏传感器测量。\"}" : "{\"related\":false}");
                }
                if (evidence.contains("teacherPolicy")) {
                    return json.readTree(evidence.contains("\"message\":\"刷广告\"") ? "{\"allow\":false}" : "{\"allow\":true}");
                }
                if (evidence.contains("Mind+")) {
                    assertThat(evidence).contains("显示积木", "小组共交").doesNotContain("control_forever", "looks_say");
                } else assertThat(evidence).contains("print(1)", "隐藏测试点 1");
                return json.readTree("{\"comment\":\"请验证当前输出\",\"issues\":[{\"evidence\":\"未通过检查\"}],\"suggestedScore\":7}");
            });

            HttpHeaders owner = session("TEACHER", "loginName", "ai_test");
            HttpHeaders outsider = session("TEACHER", "loginName", "ai_other");
            HttpHeaders studentSession = session("STUDENT_XJH", "xjh", "AI208201");
            HttpHeaders anotherStudent = session("STUDENT_XJH", "xjh", "AI208202");
            HttpHeaders admin = session("ADMIN", "loginName", "admin", "admin123");
            String settingsStatus = "/api/admin/ai/status";
            String adminSettings = "/api/admin/settings";
            assertThat(call(owner, HttpMethod.GET, settingsStatus, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            JsonNode status = data(call(admin, HttpMethod.GET, settingsStatus, null));
            assertThat(status.path("enabled").asBoolean()).isTrue();
            assertThat(status.path("model").asText()).isEqualTo("environment-model");
            assertThat(status.toString()).doesNotContain("it-only-placeholder");
            data(call(admin, HttpMethod.PUT, adminSettings, json.createObjectNode().put("ai.model", "teacher-model")));
            assertThat(data(call(admin, HttpMethod.GET, settingsStatus, null)).path("model").asText()).isEqualTo("teacher-model");
            String profile = "/api/teacher/ai/settings";
            String privateKey = "teacher-only-test-key";
            JsonNode personal = json.createObjectNode().put("usePersonal", true).put("baseUrl", "https://api.deepseek.com")
                    .put("model", "personal-model").put("apiKey", privateKey);
            JsonNode saved = data(call(owner, HttpMethod.PUT, profile, personal));
            assertThat(saved.path("hasApiKey").asBoolean()).isTrue();
            assertThat(saved.toString()).doesNotContain(privateKey);
            assertThat(jdbc.queryForObject("SELECT encrypted_key FROM teacher_ai_settings WHERE teacher_id=?", String.class, teacher))
                    .isNotEqualTo(privateKey);
            assertThat(profiles.connection(teacher).key).isEqualTo(privateKey);
            assertThat(profiles.connection(teacher).model).isEqualTo("personal-model");
            assertThat(profiles.connection(otherTeacher).key).isEqualTo("it-only-placeholder");
            assertThat(data(call(outsider, HttpMethod.GET, profile, null)).path("hasApiKey").asBoolean()).isFalse();
            assertThat(call(studentSession, HttpMethod.GET, profile, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            assertThat(call(owner, HttpMethod.PUT, profile, json.createObjectNode().put("usePersonal", true)
                    .put("model", "x").put("baseUrl", "https://api.openai.com/v1")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            data(call(owner, HttpMethod.PUT, profile, json.createObjectNode().put("usePersonal", false)));
            assertThat(profiles.connection(teacher).key).isEqualTo("it-only-placeholder");
            data(call(owner, HttpMethod.PUT, profile, json.createObjectNode().put("usePersonal", true)
                    .put("baseUrl", "https://api.deepseek.com").put("model", "personal-model")));
            assertThat(profiles.connection(teacher).key).isEqualTo(privateKey);
            String analysis = "/api/teacher/ai/lessons/" + lesson + "/analysis";
            JsonNode report = data(call(owner, HttpMethod.POST, analysis, null));
            assertThat(report.path("stats").path("surveyResponseCount").asLong()).isZero();
            assertThat(report.path("stats").path("history").size()).isEqualTo(1);
            assertThat(data(call(owner, HttpMethod.POST, analysis + "?history=0", null)).path("stats").path("history").size()).isZero();
            String reportPath = "/api/teacher/ai/lessons/" + lesson + "/report";
            ((com.fasterxml.jackson.databind.node.ObjectNode) report).put("comment", "老师修改后的课堂评语");
            data(call(owner, HttpMethod.PUT, reportPath, report));
            assertThat(data(call(owner, HttpMethod.GET, reportPath, null)).path("comment").asText()).isEqualTo("老师修改后的课堂评语");
            assertThat(call(outsider, HttpMethod.GET, reportPath, null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(call(outsider, HttpMethod.POST, analysis, null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(call(studentSession, HttpMethod.POST, analysis, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
            String teacherReview = "/api/teacher/ai/reviews/";
            String studentReview = "/api/student/ai/reviews/";
            for (String work : new String[]{"python/" + python, "mindplus/" + mindplus}) {
                JsonNode draft = data(call(owner, HttpMethod.POST, teacherReview + work, null));
                if (work.startsWith("python")) assertThat(draft.path("suggestedScore").asInt()).isEqualTo(7);
                else {
                    assertThat(draft.path("suggestedScore").isNull()).isTrue();
                    assertThat(draft.path("workHistory").get(0).path("mode").asText()).isEqualTo("小组共交");
                    assertThat(draft.path("issues").get(0).path("evidence").asText()).isEqualTo("未通过");
                }
                assertThat(data(call(studentSession, HttpMethod.GET, studentReview + work, null)).isNull()).isTrue();
                JsonNode edited = json.createObjectNode().put("revision", draft.path("revision").asText()).put("comment", "确认后的评语");
                assertThat(call(outsider, HttpMethod.PUT, teacherReview + work, edited).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                data(call(owner, HttpMethod.PUT, teacherReview + work, edited));
                assertThat(data(call(studentSession, HttpMethod.GET, studentReview + work, null)).asText()).isEqualTo("确认后的评语");
                assertThat(data(call(anotherStudent, HttpMethod.GET, studentReview + work, null)).isNull()).isTrue();
                data(call(admin, HttpMethod.PUT, adminSettings, json.createObjectNode().put("ai.enabled", "false")));
                assertThat(data(call(admin, HttpMethod.GET, settingsStatus, null)).path("enabled").asBoolean()).isFalse();
                assertThat(data(call(owner, HttpMethod.GET, "/api/teacher/ai/available", null)).asBoolean()).isFalse();
                assertThat(data(call(studentSession, HttpMethod.GET, studentReview + work, null)).isNull()).isTrue();
                assertThat(call(owner, HttpMethod.POST, analysis, null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                assertThat(call(owner, HttpMethod.POST, teacherReview + work, null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                assertThat(call(owner, HttpMethod.PUT, teacherReview + work, edited).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                data(call(admin, HttpMethod.PUT, adminSettings, json.createObjectNode().put("ai.enabled", "true")));
                assertThat(data(call(studentSession, HttpMethod.GET, studentReview + work, null)).asText()).isEqualTo("确认后的评语");
                if (work.startsWith("python")) jdbc.update("UPDATE py_submission SET submitted_code='print(2)' WHERE id=?", python);
                else jdbc.update("UPDATE submission SET submitted_at=submitted_at + interval '1 second' WHERE id=?", mindplus);
                assertThat(call(owner, HttpMethod.PUT, teacherReview + work, edited).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                assertThat(data(call(studentSession, HttpMethod.GET, studentReview + work, null)).isNull()).isTrue();
            }
            assertThat(jdbc.queryForObject("SELECT score FROM py_submission WHERE id=?", Integer.class, python)).isEqualTo(5);
            assertThat(jdbc.queryForObject("SELECT teacher_score IS NULL FROM submission WHERE id=?", Boolean.class, mindplus)).isTrue();
            String options = "/api/teacher/ai/lessons/" + lesson + "/options";
            assertThat(data(call(owner, HttpMethod.GET, options, null)).path("autoReview").asBoolean()).isFalse();
            assertThat(call(outsider, HttpMethod.GET, options, null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
            JsonNode switches = json.readTree("{\"autoReview\":true,\"groupPageIds\":[],\"questionEnabled\":true,"
                    + "\"questionScope\":\"光照传感器与花盆\",\"wallEnabled\":true,\"wallPolicy\":\"只讨论花盆，禁止广告\"}");
            data(call(owner, HttpMethod.PUT, options, switches));
            String question = "/api/student/ai/lessons/" + lesson + "/question";
            assertThat(data(call(studentSession, HttpMethod.POST, question,
                    json.createObjectNode().put("question", "光照如何测"))).path("answered").asBoolean()).isTrue();
            assertThat(data(call(anotherStudent, HttpMethod.POST, question,
                    json.createObjectNode().put("question", "足球明星"))).path("answered").asBoolean()).isFalse();

            homework.submit(student, lesson, workPage,
                    new MockMultipartFile("file", "student.mpcode", "application/zip", program), null, "127.0.0.1");
            awaitState("SELECT state FROM lesson_ai_review_job WHERE submission_id=?", mindplus, "DONE");
            JsonNode auto = data(call(studentSession, HttpMethod.GET, studentReview + "mindplus/" + mindplus + "/state", null));
            assertThat(auto.path("automatic").asBoolean()).isTrue();
            assertThat(auto.path("comment").asText()).contains("作品得分点");

            long wall = insert("INSERT INTO course_page(course_id,seq,title,page_type) VALUES (?,3,'弹幕','SURVEY')", course);
            data(call(owner, HttpMethod.PUT, "/api/teacher/activity/pages/" + wall + "/survey",
                    json.readTree("{\"nameMode\":\"NONE\",\"studentWall\":true,\"items\":[{\"id\":\"txt\",\"qtype\":\"FILL\",\"stem\":\"记录发现\"}]}")));
            String survey = "/api/student/activity/lessons/" + lesson + "/pages/" + wall + "/survey";
            data(call(studentSession, HttpMethod.PUT, survey, json.readTree("{\"answers\":{\"txt\":\"花盆现场读数发生变化\"}}")));
            data(call(anotherStudent, HttpMethod.PUT, survey, json.readTree("{\"answers\":{\"txt\":\"刷广告\"}}")));
            long permitted = jdbc.queryForObject("SELECT wall_id FROM survey_answer WHERE lesson_id=? AND page_id=? AND student_id=?",
                    Long.class, lesson, wall, student);
            long filtered = jdbc.queryForObject("SELECT wall_id FROM survey_answer WHERE lesson_id=? AND page_id=? AND student_id=?",
                    Long.class, lesson, wall, partner);
            awaitState("SELECT wall_ai_state FROM survey_answer WHERE wall_id=?", permitted, "APPROVED");
            awaitState("SELECT wall_ai_state FROM survey_answer WHERE wall_id=?", filtered, "REJECTED");
            assertThat(data(call(studentSession, HttpMethod.GET, survey + "/wall", null)).toString())
                    .contains("花盆现场读数发生变化").doesNotContain("刷广告");

            // 页内 AI 多轮对话 + 论证墙限票与取消重投
            long discuss = insert("INSERT INTO course_page(course_id,seq,title,page_type,student_visible) VALUES (?,4,'拓展与提升','SURVEY',true)", course);
            data(call(owner, HttpMethod.PUT, "/api/teacher/activity/pages/" + discuss + "/survey",
                    json.readTree("{\"nameMode\":\"NONE\",\"studentWall\":true,\"wallRank\":true,\"wallMaxVotes\":1,"
                            + "\"aiChat\":{\"enabled\":true,\"title\":\"AI 思路助手\",\"intro\":\"先聊思路再发言\","
                            + "\"maxTurns\":2,\"quickPrompts\":[\"帮我分析正反理由\"],\"systemPrompt\":\"围绕总卡与隐私做启发\"},"
                            + "\"items\":[{\"id\":\"reason\",\"qtype\":\"FILL\",\"stem\":\"写一句话理由\"}]}")));
            String discussSurvey = "/api/student/activity/lessons/" + lesson + "/pages/" + discuss + "/survey";
            JsonNode discussView = data(call(studentSession, HttpMethod.GET, discussSurvey, null));
            assertThat(discussView.path("wallMaxVotes").asInt()).isEqualTo(1);
            assertThat(discussView.path("aiChat").path("enabled").asBoolean()).isTrue();
            assertThat(discussView.path("aiChat").has("systemPrompt")).isFalse();

            String chatUrl = "/api/student/ai/lessons/" + lesson + "/pages/" + discuss + "/chat";
            JsonNode initialChat = data(call(studentSession, HttpMethod.GET, chatUrl, null));
            assertThat(initialChat.path("available").asBoolean()).isTrue();
            assertThat(initialChat.path("maxTurns").asInt()).isEqualTo(2);
            JsonNode firstReply = data(call(studentSession, HttpMethod.POST, chatUrl,
                    json.createObjectNode().put("message", "总卡只发值班人员合理吗？")));
            assertThat(firstReply.path("usedTurns").asInt()).isEqualTo(1);
            assertThat(firstReply.path("reply").asText()).contains("第1轮");
            // 调整第一条时间戳以绕过 3 秒防抖冷却，验证第 2 轮和超限拒绝
            jdbc.update("UPDATE page_ai_chat_message SET created_at = now() - interval '10 seconds' WHERE lesson_id=? AND page_id=? AND student_id=?",
                    lesson, discuss, student);
            JsonNode secondReply = data(call(studentSession, HttpMethod.POST, chatUrl,
                    json.createObjectNode().put("message", "那如果紧急情况找不到人呢？")));
            assertThat(secondReply.path("usedTurns").asInt()).isEqualTo(2);
            assertThat(secondReply.path("reply").asText()).contains("第2轮");
            assertThat(call(studentSession, HttpMethod.POST, chatUrl,
                    json.createObjectNode().put("message", "第三轮提问")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

            // 论证墙限投 1 票与取消重投
            data(call(studentSession, HttpMethod.PUT, discussSurvey, json.readTree("{\"answers\":{\"reason\":\"支持登记，便于追责\"}}")));
            data(call(anotherStudent, HttpMethod.PUT, discussSurvey, json.readTree("{\"answers\":{\"reason\":\"紧急开锁要兼顾效率\"}}")));
            long partnerWallId = jdbc.queryForObject("SELECT wall_id FROM survey_answer WHERE lesson_id=? AND page_id=? AND student_id=?",
                    Long.class, lesson, discuss, partner);
            awaitState("SELECT wall_ai_state FROM survey_answer WHERE wall_id=?", partnerWallId, "APPROVED");
            data(call(studentSession, HttpMethod.PUT, discussSurvey + "/wall/" + partnerWallId + "/like", null));
            assertThat(data(call(studentSession, HttpMethod.GET, discussSurvey + "/wall", null)).toString()).contains("\"likes\":1");
            data(call(studentSession, HttpMethod.DELETE, discussSurvey + "/wall/" + partnerWallId + "/like", null));
            assertThat(data(call(studentSession, HttpMethod.GET, discussSurvey + "/wall", null)).toString()).contains("\"likes\":0");

            data(call(owner, HttpMethod.DELETE, profile, null));
            assertThat(data(call(owner, HttpMethod.GET, profile, null)).path("hasApiKey").asBoolean()).isFalse();
        } finally {
            storage.delete(path);
        }
    }

    private void awaitState(String sql, long id, String expected) throws InterruptedException {
        long deadline = System.currentTimeMillis() + 12000;
        String state;
        do {
            state = jdbc.queryForObject(sql, String.class, id);
            if (expected.equals(state)) return;
            Thread.sleep(120);
        } while (System.currentTimeMillis() < deadline);
        assertThat(state).isEqualTo(expected);
    }

    private long insert(String sql, Object... params) {
        return jdbc.queryForObject(sql + " RETURNING id", Long.class, params);
    }

    private HttpHeaders session(String type, String field, String value) {
        return session(type, field, value, "ai-test-pass");
    }

    private HttpHeaders session(String type, String field, String value, String password) {
        JsonNode body = json.createObjectNode().put("loginType", type).put(field, value).put("password", password);
        ResponseEntity<String> login = http.postForEntity("/api/auth/login", body, String.class);
        assertThat(login.getStatusCode()).isEqualTo(HttpStatus.OK);
        List<String> cookies = login.getHeaders().get(HttpHeaders.SET_COOKIE);
        HttpHeaders headers = new HttpHeaders();
        List<String> pairs = cookies.stream().map(c -> c.split(";", 2)[0]).collect(Collectors.toList());
        headers.add(HttpHeaders.COOKIE, String.join("; ", pairs));
        pairs.stream().filter(c -> c.startsWith("XSRF-TOKEN=")).forEach(c -> headers.add("X-XSRF-TOKEN", c.substring(11)));
        return headers;
    }

    private ResponseEntity<String> call(HttpHeaders headers, HttpMethod method, String url, Object body) {
        return http.exchange(url, method, new HttpEntity<>(body, headers), String.class);
    }

    private JsonNode data(ResponseEntity<String> response) throws Exception {
        assertThat(response.getStatusCode()).as(response.getBody()).isEqualTo(HttpStatus.OK);
        return json.readTree(response.getBody()).path("data");
    }
}
