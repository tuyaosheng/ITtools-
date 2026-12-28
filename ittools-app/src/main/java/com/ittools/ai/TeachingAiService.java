package com.ittools.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.classroom.service.LessonRealtimeEvent;
import com.ittools.classroom.service.LessonService;
import com.ittools.homework.service.HomeworkService;
import com.ittools.platform.storage.FileStorageService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
class TeachingAiService {
    private static final String PY_REVISION = "md5(concat_ws('|', s.submitted_code, s.graded_at, s.problem_version))";
    static final String MIND_REVISION = "md5(concat_ws('|', s.file_path, s.submitted_at, s.auto_detail))";
    private static final String PY_CURRENT = " AND EXISTS (SELECT 1 FROM py_problem pr WHERE pr.id = s.problem_id AND pr.version = s.problem_version)";
    private final NamedParameterJdbcTemplate jdbc;
    private final LessonService lessons;
    private final HomeworkService homework;
    private final ObjectMapper json;
    private final TeachingAiClient ai;
    private final ApplicationEventPublisher events;

    TeachingAiService(NamedParameterJdbcTemplate jdbc, LessonService lessons, HomeworkService homework,
                      ObjectMapper json, TeachingAiClient ai, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.homework = homework;
        this.json = json;
        this.ai = ai;
        this.events = events;
    }

    Map<String, Object> classroom(Long teacher, Long lessonId, int history) {
        if (history < 0 || history > 10) throw new IllegalArgumentException("历史课堂范围应为 0 至 10 节");
        lessons.requireTeacher(teacher, lessonId);
        Map<String, ?> params = Collections.singletonMap("lesson", lessonId);
        List<Map<String, Object>> work = workUnits(teacher, lessonId);
        Map<String, Object> snapshot = map(
                "attendance", jdbc.queryForMap("SELECT count(*) FILTER (WHERE status = 'PRESENT') AS present, "
                        + "count(*) FILTER (WHERE status = 'ABSENT') AS absent, count(*) FILTER (WHERE status = 'LEAVE') AS leave "
                        + "FROM lesson_attendance WHERE lesson_id = :lesson", params),
                "help", jdbc.queryForMap("SELECT count(*) AS total, count(*) FILTER (WHERE status = 'OPEN') AS pending "
                        + "FROM help_request WHERE lesson_id = :lesson", params),
                "works", work,
                "python", jdbc.queryForList("SELECT p.title, count(s.id) FILTER (WHERE s.submit_count > 0) AS submitted, "
                        + "count(s.id) FILTER (WHERE s.problem_version = pr.version AND s.max_score > 0 AND s.score = s.max_score) AS full, "
                        + "count(s.id) FILTER (WHERE s.problem_version = pr.version) AS current, "
                        + "count(s.id) FILTER (WHERE s.problem_version <> pr.version) AS stale "
                        + "FROM lesson l JOIN course_page p ON p.course_id = l.course_id AND p.page_type = 'PYTHON' "
                        + "JOIN py_problem pr ON pr.id = p.ref_id "
                        + "LEFT JOIN py_submission s ON s.lesson_id = l.id AND s.page_id = p.id AND s.problem_id = pr.id "
                        + "WHERE l.id = :lesson GROUP BY p.id ORDER BY p.seq LIMIT 25", params),
                "quizzes", jdbc.queryForList("SELECT t.title, count(a.id) FILTER (WHERE a.submitted_at IS NOT NULL) AS submitted, "
                        + "round(avg(a.score) FILTER (WHERE a.submitted_at IS NOT NULL), 1) AS average "
                        + "FROM quiz_test t LEFT JOIN quiz_attempt a ON a.test_id = t.id WHERE t.lesson_id = :lesson "
                        + "GROUP BY t.id ORDER BY t.id LIMIT 25", params),
                "surveyResponseCount", jdbc.queryForObject("SELECT count(*) FROM survey_answer WHERE lesson_id = :lesson", params, Long.class),
                "history", previousLessons(teacher, lessonId, history));
        String capturedAt = Instant.now().toString();
        JsonNode result = ai.generate(teacher, "你是信息技术课堂助教。字段是平台汇总数据。出缺勤仅统计已记录状态，测验均分只含已评分答卷。"
                + "history 是同一老师与同一班级更早结束的课堂。works 与 history.workEvidence 中的作品按个人或小组分别统计。"
                + "明确每项得分点的分母，仅比较同名且同口径的得分点；小组完成不能归为个人。图形化编程只讲积木操作，不输出代码。"
                + "课程任务数和难度不同，不能把原始提交量变化当成进步或退步。"
                + "history 为空时说明样本不足，不编造以往表现。输出中文 JSON：{\"summary\":\"本节概况\",\"trend\":\"对比以往课堂\","
                + "\"observations\":[\"有数据支持的共同卡点\"],\"actions\":[\"下节课可以怎么做\"],\"comment\":\"给全班的课堂评语\"}。"
                + "每个列表最多三条，不推断个人能力、态度或未记录的原因。", snapshot);
        String summary = text(result.get("summary"), 600);
        if (summary.isEmpty()) throw new IllegalStateException("AI 未生成课堂概况，请重试");
        return map("capturedAt", capturedAt, "stats", snapshot, "summary", summary,
                "trend", text(result.get("trend"), 900), "comment", text(result.get("comment"), 1200),
                "observations", strings(result.path("observations"), 3), "actions", strings(result.path("actions"), 3));
    }

    private List<Map<String, Object>> previousLessons(Long teacher, Long lessonId, int limit) {
        if (limit == 0) return Collections.emptyList();
        List<Map<String, Object>> history = jdbc.queryForList("SELECT previous.id, to_char(previous.started_at, 'YYYY-MM-DD HH24:MI') AS date, "
                + "(SELECT count(*) FROM lesson_attendance a WHERE a.lesson_id = previous.id AND a.status = 'PRESENT') AS present, "
                + "(SELECT count(*) FROM lesson_attendance a WHERE a.lesson_id = previous.id AND a.status = 'ABSENT') AS absent, "
                + "(SELECT count(*) FROM help_request h WHERE h.lesson_id = previous.id) AS help, "
                + "(SELECT count(*) FROM submission s WHERE s.lesson_id = previous.id) AS works, "
                + "(SELECT count(*) FROM py_submission p WHERE p.lesson_id = previous.id AND p.submit_count > 0) AS python, "
                + "(SELECT count(*) FROM quiz_test q JOIN quiz_attempt a ON a.test_id = q.id "
                + "WHERE q.lesson_id = previous.id AND a.submitted_at IS NOT NULL) AS quizzes, "
                + "(SELECT count(*) FROM survey_answer s WHERE s.lesson_id = previous.id) AS surveys "
                + "FROM lesson current_lesson JOIN lesson previous ON previous.class_id = current_lesson.class_id "
                + "AND previous.teacher_id = :teacher AND previous.status = 'ENDED' "
                + "AND previous.ended_at IS NOT NULL AND previous.ended_at <= current_lesson.started_at "
                + "AND previous.id <> current_lesson.id WHERE current_lesson.id = :lesson "
                + "ORDER BY previous.started_at DESC, previous.id DESC LIMIT :limit", map("teacher", teacher, "lesson", lessonId, "limit", limit));
        for (Map<String, Object> row : history) {
            Long id = ((Number) row.remove("id")).longValue();
            row.put("workEvidence", workUnits(teacher, id));
        }
        return history;
    }

    JsonNode savedReport(Long teacher, Long lessonId) {
        lessons.requireTeacher(teacher, lessonId);
        List<String> results = jdbc.queryForList("SELECT content FROM lesson_ai_report WHERE lesson_id = :lesson",
                Collections.singletonMap("lesson", lessonId), String.class);
        if (results.isEmpty()) return null;
        try {
            return json.readTree(results.get(0));
        } catch (IOException e) {
            throw new IllegalStateException("已保存的课堂分析无法读取");
        }
    }

    void saveReport(Long teacher, Long lessonId, JsonNode report) {
        lessons.requireTeacher(teacher, lessonId);
        if (!report.isObject() || !report.path("stats").isObject() || !report.path("summary").isTextual()
                || report.path("summary").asText().trim().isEmpty() || !report.path("observations").isArray()
                || !report.path("actions").isArray() || report.path("summary").asText().length() > 2000
                || report.path("trend").asText().length() > 2000 || report.path("comment").asText().length() > 2000) {
            throw new IllegalArgumentException("请保留课堂概况，并检查分析和评语长度");
        }
        String content = report.toString();
        if (content.length() > 100000) throw new IllegalArgumentException("课堂分析内容太长");
        jdbc.update("INSERT INTO lesson_ai_report(lesson_id, content) VALUES (:lesson, :content) ON CONFLICT (lesson_id) "
                + "DO UPDATE SET content = EXCLUDED.content, updated_at = now()", map("lesson", lessonId, "content", content));
        events.publishEvent(LessonRealtimeEvent.toTeacher(lessonId, "AI_CHANGED", null));
    }

    Map<String, Object> review(Long teacher, String kind, Long id) {
        Map<String, Object> row = workRow(teacher, kind, id);
        if ("mindplus".equals(kind)) return reviewBlocks(teacher, row);
        boolean python = "python".equals(kind);
        double max = row.get("max") instanceof Number ? ((Number) row.get("max")).doubleValue() : 0;
        Map<String, Object> work = map("type", python ? "Python" : "Mind+", "task", clean(row.get("description"), 2500),
                "title", clean(row.get("title"), 150), "checks", checks(row.get("detail"), 25),
                "automaticScore", row.get("score"), "automaticMax", row.get("max"));
        if (python) {
            Object code = row.get("code");
            if (code == null) throw new IllegalArgumentException("请先提交 Python 代码并完成自动评测");
            if (!row.get("current_version").equals(row.get("problem_version"))) {
                throw new IllegalArgumentException("这份代码按旧版题目评测，请先重新评测");
            }
            String source = String.valueOf(code);
            for (String field : Arrays.asList("student_name", "student_no", "xjh")) {
                String value = row.get(field) == null ? "" : row.get(field).toString();
                if (value.length() >= 2) source = source.replace(value, "[已隐藏]");
            }
            work.put("source", redact(clip(source, 8500)));
            work.put("sourceTruncated", source.length() > 8500);
        }
        work.put("suggestedScoreMax", max);
        JsonNode result = ai.generate(teacher, "你是中小学信息技术作品批阅助手。用中文输出 JSON：{\"comment\":\"给学生的评语，"
                + "包含做得好的地方和具体下一步\",\"issues\":[{\"location\":\"代码行或积木名\",\"evidence\":\"可核查依据\","
                + "\"suggestion\":\"改法与验证步骤\"}],\"suggestedScore\":数字或null}。问题最多四条。"
                + "建议分应在 0 到 suggestedScoreMax 之间，有量规时按量规。缺少评分标准、作品片段不完整或证据不足时，建议分为 null。"
                + "只做静态分析，不能声称实际运行过作品，不能透露隐藏测试内容。", work);
        String comment = text(result.get("comment"), 512);
        if (comment.isEmpty()) throw new IllegalStateException("AI 未生成可用的评语，请重试");
        List<Map<String, Object>> issues = new ArrayList<>();
        for (JsonNode item : result.path("issues")) {
            if (issues.size() == 4) break;
            String evidence = text(item.get("evidence"), 240);
            if (!evidence.isEmpty()) issues.add(map("location", text(item.get("location"), 120), "evidence", evidence,
                    "suggestion", text(item.get("suggestion"), 220)));
        }
        JsonNode score = result.path("suggestedScore");
        Double suggested = score.isNumber() && max > 0 && score.asDouble() >= 0 && score.asDouble() <= max ? score.asDouble() : null;
        return map("comment", comment, "issues", issues, "suggestedScore", suggested, "maxScore", max, "revision", row.get("revision"));
    }

    void publish(Long teacher, String kind, Long id, String revision, String comment) {
        Map<String, Object> row = workRow(teacher, kind, id);
        if (comment == null || comment.trim().isEmpty() || comment.length() > 512) {
            throw new IllegalArgumentException("评语应填写 1 至 512 字");
        }
        if (revision == null || !revision.equals(row.get("revision"))) throw new IllegalArgumentException("学生已更新作品，请重新批阅");
        boolean python = "python".equals(kind);
        int count = jdbc.update("UPDATE " + (python ? "py_submission" : "submission")
                        + " s SET ai_feedback = :comment, ai_feedback_revision = :revision"
                        + (python ? "" : ", ai_feedback_automatic = false") + " FROM lesson l "
                        + "WHERE l.id = s.lesson_id AND l.teacher_id = :teacher AND s.id = :id AND "
                        + (python ? PY_REVISION : MIND_REVISION) + " = :revision" + (python ? PY_CURRENT : ""),
                map("comment", comment.trim(), "revision", revision, "teacher", teacher, "id", id));
        if (count == 0) throw new IllegalArgumentException("学生已更新作品，请重新批阅");
        Object lid = row.get("lesson_id");
        if (lid instanceof Number) {
            events.publishEvent(LessonRealtimeEvent.toTeacher(((Number) lid).longValue(), python ? "PYTHON_CHANGED" : "HOMEWORK_CHANGED", null));
        }
    }

    String studentFeedback(Long student, String kind, Long id) {
        boolean python = isPython(kind);
        List<String> rows = jdbc.queryForList("SELECT ai_feedback FROM " + (python ? "py_submission" : "submission")
                        + " s WHERE s.id = :id AND s.student_id = :student AND ai_feedback_revision = "
                        + (python ? PY_REVISION + PY_CURRENT : MIND_REVISION), map("id", id, "student", student), String.class);
        return rows.isEmpty() ? null : rows.get(0);
    }

    private Map<String, Object> workRow(Long teacher, String kind, Long id) {
        boolean python = isPython(kind);
        String sql = python
                ? "SELECT s.submitted_code AS code, s.problem_version, pr.version AS current_version, s.detail, s.score, s.max_score AS max, "
                    + "pr.title, pr.description, u.name AS student_name, u.student_no, u.xjh, " + PY_REVISION + " AS revision "
                    + "FROM py_submission s JOIN py_problem pr ON pr.id = s.problem_id JOIN users u ON u.id = s.student_id "
                    + "JOIN lesson l ON l.id = s.lesson_id JOIN course_page p ON p.id = s.page_id AND p.course_id = l.course_id "
                    + "AND p.page_type = 'PYTHON' AND p.ref_id = pr.id "
                : "SELECT s.lesson_id, s.student_id, s.page_id, s.file_path, s.file_name, s.auto_detail AS detail, s.auto_score AS score, s.auto_max AS max, "
                    + "p.title, COALESCE(task.content, p.content) AS description, " + MIND_REVISION + " AS revision "
                    + "FROM submission s JOIN lesson l ON l.id = s.lesson_id JOIN course_page p ON p.id = s.page_id "
                    + "LEFT JOIN homework_config c ON c.page_id = p.id LEFT JOIN LATERAL (SELECT content FROM course_page "
                    + "WHERE course_id = p.course_id AND title = c.task_page_title ORDER BY seq, id LIMIT 1) task ON TRUE ";
        List<Map<String, Object>> found = jdbc.queryForList(sql + "WHERE s.id = :id AND l.teacher_id = :teacher",
                map("id", id, "teacher", teacher));
        if (found.isEmpty()) throw new IllegalArgumentException("作品不存在或无权访问");
        Map<String, Object> row = found.get(0);
        if (!python && !Arrays.asList("mp", "mpcode").contains(FileStorageService.extensionOf((String) row.get("file_name")))) {
            throw new IllegalArgumentException("目前仅支持 Mind+ .mp 或 .mpcode 作品");
        }
        return row;
    }

    private List<Map<String, Object>> workUnits(Long teacher, Long lesson) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (Map<String, Object> page : homework.lessonSummary(teacher, lesson)) {
            if (result.size() == 25) break;
            Long id = ((Number) page.get("pageId")).longValue();
            boolean grouped = groupWork(lesson, id);
            Map<String, Object> keys = map("lesson", lesson, "page", id);
            List<Map<String, Object>> samples = jdbc.queryForList(grouped
                    ? "SELECT DISTINCT ON (a.group_no) s.auto_detail, s.graded_at FROM submission s "
                    + "JOIN lesson_attendance a ON a.lesson_id=s.lesson_id AND a.student_id=s.student_id AND a.group_no>0 "
                    + "WHERE s.lesson_id=:lesson AND s.page_id=:page ORDER BY a.group_no, s.submitted_at DESC, s.id DESC"
                    : "SELECT auto_detail, graded_at FROM submission WHERE lesson_id=:lesson AND page_id=:page", keys);
            Object expected = grouped ? jdbc.queryForObject("SELECT count(DISTINCT group_no) FROM lesson_attendance WHERE "
                    + "lesson_id=:lesson AND group_no>0", keys, Long.class) : page.get("studentCount");
            Map<String, int[]> stats = new LinkedHashMap<>();
            for (Map<String, Object> sample : samples) for (Map<String, Object> point : checks(sample.get("auto_detail"), 50)) {
                int[] counts = stats.computeIfAbsent(String.valueOf(point.get("check")), key -> new int[2]);
                counts[0]++;
                if (Boolean.FALSE.equals(point.get("passed"))) counts[1]++;
            }
            List<Map<String, Object>> points = new ArrayList<>();
            stats.forEach((name, counts) -> points.add(map("check", name, "checked", counts[0], "failed", counts[1])));
            result.add(map("title", clean(page.get("title"), 100), "mode", grouped ? "小组" : "个人", "expected", expected,
                    "submitted", samples.size(), "reviewed", samples.stream().filter(r -> r.get("graded_at") != null).count(),
                    "checks", points));
        }
        return result;
    }

    private List<Map<String, Object>> checks(Object detail, int limit) {
        List<Map<String, Object>> result = new ArrayList<>();
        if (!(detail instanceof String)) return result;
        try {
            for (JsonNode check : json.readTree((String) detail)) {
                if (result.size() >= limit) break;
                if (!check.path("passed").isBoolean()) continue;
                String note = text(check.get("note"), 120);
                String name = check.path("hidden").asBoolean() ? "隐藏测试点 " + check.path("seq").asInt()
                        : clean(note.isEmpty() ? check.path("name").asText("得分点 " + (result.size() + 1)) : note, 120);
                result.add(map("id", result.size() + 1, "check", name, "passed", check.path("passed").asBoolean(),
                        "score", check.path("score").isNumber() ? check.path("score").numberValue() : null,
                        "max", check.path("max").isNumber() ? check.path("max").numberValue() : null,
                        "status", text(check.get("status"), 32)));
            }
        } catch (IOException ignored) {
            // 历史评分明细无法解析时，仍允许使用作品证据。
        }
        return result;
    }

    private Map<String, Object> reviewBlocks(Long teacher, Map<String, Object> row) {
        List<Map<String, Object>> checks = checks(row.get("detail"), 50);
        List<Map<String, Object>> history = previousWorks(teacher, row);
        boolean group = groupWork(row.get("lesson_id"), row.get("page_id"));
        JsonNode advice = ai.generate(teacher, "你是八年级图形化编程教师。按老师指定的每个得分点给很短的中文积木操作建议。"
                + "checks 的 passed、score 和 max 是平台结论，不得改判，不给出程序代码、代码行、opcode、代码区建议或完整答案。"
                + "用『把某积木放到某积木里』『核对某个输入』这样的语言。历史仅比较同名得分点；小组作品只代表该组，不能归为个人完成。"
                + "输出 {\"tips\":[{\"id\":1,\"suggestion\":\"一句积木操作建议\"}],\"comparison\":\"仅基于可比得分点的历史对照或空字符串\"}。",
                map("type", "Mind+ 图形化积木", "title", clean(row.get("title"), 120), "workMode", group ? "小组共交" : "个人作品",
                        "checks", checks, "history", history));
        Map<Integer, String> tips = new HashMap<>();
        for (JsonNode tip : advice.path("tips")) {
            if (tips.size() >= checks.size()) break;
            int id = tip.path("id").asInt(0);
            String suggestion = plain(tip.path("suggestion"), 100);
            if (id > 0 && id <= checks.size() && !suggestion.isEmpty()) tips.putIfAbsent(id, suggestion);
        }
        List<Map<String, Object>> issues = new ArrayList<>();
        StringBuilder comment = new StringBuilder(group ? "小组作品得分点" : "作品得分点");
        for (Map<String, Object> point : checks) {
            int id = (int) point.get("id");
            boolean passed = Boolean.TRUE.equals(point.get("passed"));
            String status = passed ? "已完成" : "未通过";
            String score = point.get("max") == null ? "" : "（" + point.get("score") + "/" + point.get("max") + " 分）";
            String suggestion = tips.getOrDefault(id, passed ? "" : "按任务单核对积木位置和输入。");
            issues.add(map("location", point.get("check"), "evidence", status + score, "suggestion", suggestion));
            if (comment.length() < 390) comment.append("\n").append(status).append("  ").append(clip(String.valueOf(point.get("check")), 38));
        }
        if (checks.isEmpty()) comment.append("\n当前作品没有可核对的自动评分记录，请教师查看积木。");
        String previous = compareChecks(checks, history, group);
        for (Map<String, Object> issue : issues) {
            String suggestion = String.valueOf(issue.get("suggestion"));
            if (String.valueOf(issue.get("evidence")).startsWith("未通过") && !suggestion.isEmpty()) {
                comment.append("\n下一步  ").append(clip(suggestion, 72));
                break;
            }
        }
        if (comment.length() < 450) comment.append("\n历史对照  ").append(previous);
        return map("comment", clip(comment.toString(), 512), "issues", issues, "suggestedScore", null,
                "maxScore", row.get("max"), "revision", row.get("revision"), "workHistory", history, "comparison", previous);
    }

    @SuppressWarnings("unchecked")
    private static String compareChecks(List<Map<String, Object>> current, List<Map<String, Object>> history, boolean grouped) {
        if (history.isEmpty()) return "暂无可核对的历史作品。";
        String mode = grouped ? "小组共交" : "个人提交";
        for (Map<String, Object> older : history) {
            if (!mode.equals(older.get("mode"))) continue;
            List<Map<String, Object>> points = (List<Map<String, Object>>) older.get("checks");
            int compared = 0;
            List<String> changes = new ArrayList<>();
            for (Map<String, Object> point : current) for (Map<String, Object> past : points) {
                if (!point.get("check").equals(past.get("check"))) continue;
                compared++;
                if (!point.get("passed").equals(past.get("passed")) && changes.size() < 2) {
                    changes.add(clip(String.valueOf(point.get("check")), 22) + "由"
                            + (Boolean.TRUE.equals(past.get("passed")) ? "通过变为未通过" : "未通过变为通过"));
                }
                break;
            }
            if (compared > 0) return older.get("date") + "的" + mode + "有 " + compared + " 项得分点可比。"
                    + (changes.isEmpty() ? "这些得分点的完成情况一致。" : String.join("，", changes) + "。");
        }
        return "已有历史作品。尚缺同一交付方式、同名得分点的可比记录。";
    }

    private boolean groupWork(Object lesson, Object page) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM lesson_ai_group_page "
                + "WHERE lesson_id=:lesson AND page_id=:page)", map("lesson", lesson, "page", page), Boolean.class));
    }

    private List<Map<String, Object>> previousWorks(Long teacher, Map<String, Object> current) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT to_char(l.started_at,'YYYY-MM-DD') AS date, p.title, s.auto_detail, "
                + "CASE WHEN gp.page_id IS NULL THEN '个人提交' ELSE '小组共交' END AS mode "
                + "FROM submission s JOIN lesson l ON l.id=s.lesson_id JOIN lesson current ON current.id=:lesson "
                + "JOIN course_page p ON p.id=s.page_id "
                + "LEFT JOIN lesson_ai_group_page gp ON gp.lesson_id=s.lesson_id AND gp.page_id=s.page_id "
                + "LEFT JOIN lesson_attendance member ON member.lesson_id=s.lesson_id AND member.student_id=:student "
                + "LEFT JOIN lesson_attendance author ON author.lesson_id=s.lesson_id AND author.student_id=s.student_id "
                + "WHERE l.teacher_id=:teacher AND l.class_id=current.class_id AND l.started_at<current.started_at "
                + "AND l.status='ENDED' AND (lower(s.file_name) LIKE '%.mp' OR lower(s.file_name) LIKE '%.mpcode') "
                + "AND ((gp.page_id IS NULL AND s.student_id=:student) OR (gp.page_id IS NOT NULL AND member.group_no>0 "
                + "AND member.group_no=author.group_no AND s.id=(SELECT other.id FROM submission other "
                + "JOIN lesson_attendance teammate ON teammate.lesson_id=other.lesson_id AND teammate.student_id=other.student_id "
                + "WHERE other.lesson_id=s.lesson_id AND other.page_id=s.page_id AND teammate.group_no=member.group_no "
                + "ORDER BY other.submitted_at DESC, other.id DESC LIMIT 1))) "
                + "ORDER BY l.started_at DESC, s.id DESC LIMIT 10",
                map("teacher", teacher, "lesson", current.get("lesson_id"), "student", current.get("student_id")));
        List<Map<String, Object>> history = new ArrayList<>();
        for (Map<String, Object> row : rows) history.add(map("date", row.get("date"), "title", clean(row.get("title"), 110),
                "mode", row.get("mode"), "checks", checks(row.get("auto_detail"), 30)));
        return history;
    }

    static String plain(JsonNode value, int limit) {
        String result = text(value, limit);
        return result.contains("`") || result.matches("(?is).*\\b(import|def|print|console)\\s*[( .].*")
                || result.matches("(?s).*[_a-zA-Z][a-zA-Z0-9_]+\\s*=\\s*[^=].*") ? "" : result;
    }

    private static boolean isPython(String kind) {
        if ("python".equals(kind)) return true;
        if ("mindplus".equals(kind)) return false;
        throw new IllegalArgumentException("不支持的作品类型");
    }

    private static List<String> strings(JsonNode items, int limit) {
        List<String> out = new ArrayList<>();
        for (JsonNode item : items) {
            if (out.size() == limit) break;
            String content = text(item, 400);
            if (!content.isEmpty()) out.add(content);
        }
        return out;
    }

    private static String text(JsonNode node, int limit) {
        return node != null && node.isTextual() ? clip(node.asText().trim(), limit) : "";
    }

    static String clean(Object value, int limit) {
        return value == null ? "" : clip(redact(String.valueOf(value).replaceAll("<[^>]*>", " ")).trim(), limit);
    }

    private static String redact(String text) {
        return text.replaceAll("(?im)^(\\s*\\w*(?:password|passwd|secret|token|api_?key)\\w*\\s*[:=]).*$", "$1 [已隐藏]")
                .replaceAll("(?i)\\bhttps?://[^\\s<>\"']+", "[链接已隐藏]")
                .replaceAll("\\b(?:[0-9]{1,3}\\.){3}[0-9]{1,3}\\b", "[地址已隐藏]")
                .replaceAll("\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b", "[邮箱已隐藏]");
    }

    private static String clip(String value, int limit) {
        if (value.length() <= limit) return value;
        int end = Character.isHighSurrogate(value.charAt(limit - 1)) ? limit - 1 : limit;
        return value.substring(0, end);
    }

    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) out.put((String) pairs[i], pairs[i + 1]);
        return out;
    }
}
