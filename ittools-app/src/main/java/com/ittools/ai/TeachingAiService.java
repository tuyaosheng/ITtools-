package com.ittools.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.classroom.service.LessonService;
import com.ittools.homework.service.HomeworkService;
import com.ittools.platform.storage.FileStorageService;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

@Service
class TeachingAiService {
    private static final String PY_REVISION = "md5(concat_ws('|', s.submitted_code, s.graded_at, s.problem_version))";
    private static final String MIND_REVISION = "md5(concat_ws('|', s.file_path, s.submitted_at, s.auto_detail))";
    private static final String PY_CURRENT = " AND EXISTS (SELECT 1 FROM py_problem pr WHERE pr.id = s.problem_id AND pr.version = s.problem_version)";
    private final NamedParameterJdbcTemplate jdbc;
    private final LessonService lessons;
    private final HomeworkService homework;
    private final FileStorageService storage;
    private final ObjectMapper json;
    private final TeachingAiClient ai;

    TeachingAiService(NamedParameterJdbcTemplate jdbc, LessonService lessons, HomeworkService homework,
                      FileStorageService storage, ObjectMapper json, TeachingAiClient ai) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.homework = homework;
        this.storage = storage;
        this.json = json;
        this.ai = ai;
    }

    Map<String, Object> classroom(Long teacher, Long lessonId, int history) {
        if (history < 0 || history > 10) throw new IllegalArgumentException("历史课堂范围应为 0 至 10 节");
        lessons.requireTeacher(teacher, lessonId);
        Map<String, ?> params = Collections.singletonMap("lesson", lessonId);
        List<Map<String, Object>> work = new ArrayList<>();
        for (Map<String, Object> row : homework.lessonSummary(teacher, lessonId)) {
            if (work.size() == 25) break;
            Long page = ((Number) row.get("pageId")).longValue();
            work.add(map("title", clean(row.get("title"), 100), "expected", row.get("studentCount"),
                    "submitted", row.get("submitted"), "reviewed", row.get("graded"), "checks", commonChecks(lessonId, page)));
        }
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
                + "history 是同一老师、同一班级更早结束的课堂。用可比指标描述共同趋势，课程任务数和难度不同，不能把原始提交量变化当成进步或退步。"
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
        return jdbc.queryForList("SELECT to_char(previous.started_at, 'YYYY-MM-DD HH24:MI') AS date, "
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
    }

    Map<String, Object> review(Long teacher, String kind, Long id) {
        Map<String, Object> row = workRow(teacher, kind, id);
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
        } else {
            work.put("blocks", blocks(row));
            List<Map<String, Object>> rubric = jdbc.queryForList("SELECT i.name, i.description, i.max_score AS max FROM homework_config c "
                    + "JOIN rubric_item i ON i.rubric_id = c.rubric_id WHERE c.page_id = :page ORDER BY i.id LIMIT 20",
                    Collections.singletonMap("page", row.get("page_id")));
            if (!rubric.isEmpty()) {
                max = rubric.stream().mapToDouble(i -> ((Number) i.get("max")).doubleValue()).sum();
                work.put("rubric", rubric);
            }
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
                        + " s SET ai_feedback = :comment, ai_feedback_revision = :revision FROM lesson l "
                        + "WHERE l.id = s.lesson_id AND l.teacher_id = :teacher AND s.id = :id AND "
                        + (python ? PY_REVISION : MIND_REVISION) + " = :revision" + (python ? PY_CURRENT : ""),
                map("comment", comment.trim(), "revision", revision, "teacher", teacher, "id", id));
        if (count == 0) throw new IllegalArgumentException("学生已更新作品，请重新批阅");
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
                : "SELECT s.page_id, s.file_path, s.file_name, s.auto_detail AS detail, s.auto_score AS score, s.auto_max AS max, "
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

    private List<Map<String, Object>> commonChecks(Long lesson, Long page) {
        Map<String, Integer> counts = new HashMap<>();
        for (String detail : jdbc.queryForList("SELECT auto_detail FROM submission WHERE lesson_id = :lesson AND page_id = :page "
                + "AND auto_detail IS NOT NULL ORDER BY id", map("lesson", lesson, "page", page), String.class)) {
            checks(detail, 100).stream().filter(c -> Boolean.FALSE.equals(c.get("passed")))
                    .map(c -> (String) c.get("check")).distinct().forEach(name -> counts.merge(name, 1, Integer::sum));
        }
        List<Map<String, Object>> result = new ArrayList<>();
        counts.entrySet().stream().sorted(Map.Entry.<String, Integer>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(5).forEach(c -> result.add(map("check", c.getKey(), "failed", c.getValue())));
        return result;
    }

    private List<Map<String, Object>> checks(Object detail, int limit) {
        List<Map<String, Object>> result = new ArrayList<>();
        if (!(detail instanceof String)) return result;
        try {
            for (JsonNode check : json.readTree((String) detail)) {
                if (result.size() >= limit) break;
                if (!check.path("passed").isBoolean()) continue;
                String name = check.path("hidden").asBoolean() ? "隐藏测试点 " + check.path("seq").asInt()
                        : clean(check.path("name").asText("检查项 " + check.path("seq").asInt()), 120);
                result.add(map("check", name, "passed", check.path("passed").asBoolean(),
                        "status", text(check.get("status"), 32)));
            }
        } catch (IOException ignored) {
            // 历史评分明细无法解析时，仍允许使用作品证据。
        }
        return result;
    }

    private List<Map<String, Object>> blocks(Map<String, Object> row) {
        try (ZipFile zip = new ZipFile(storage.resolve((String) row.get("file_path")).toFile())) {
            ZipEntry project = zip.getEntry("project.json");
            if (project == null) throw new IOException();
            try (InputStream input = zip.getInputStream(project)) {
                JsonNode root = json.readTree(TeachingAiClient.readBounded(input, 2 * 1024 * 1024));
                List<Map<String, Object>> out = new ArrayList<>();
                collectBlocks(root.path("targets"), out);
                for (JsonNode page : root) collectBlocks(page.path("targets"), out);
                return out;
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("无法读取这份 Mind+ 作品，或作品数据过大");
        }
    }

    private void collectBlocks(JsonNode targets, List<Map<String, Object>> out) {
        if (!targets.isArray()) return;
        for (JsonNode target : targets) {
            JsonNode blocks = target.path("blocks");
            for (JsonNode block : blocks) {
                if (out.size() >= 100) return;
                String opcode = block.path("opcode").asText();
                if (!opcode.matches("[A-Za-z0-9_]{1,150}")) continue;
                List<String> inputs = new ArrayList<>();
                Iterator<String> keys = block.path("inputs").fieldNames();
                while (keys.hasNext() && inputs.size() < 12) {
                    String name = keys.next();
                    if (name.matches("[A-Za-z0-9_]{1,48}")) inputs.add(name);
                }
                String parent = blocks.path(block.path("parent").asText()).path("opcode").asText();
                out.add(map("opcode", opcode, "inputs", inputs, "parent", parent.matches("[A-Za-z0-9_]{1,150}") ? parent : ""));
            }
        }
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

    private static String clean(Object value, int limit) {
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
