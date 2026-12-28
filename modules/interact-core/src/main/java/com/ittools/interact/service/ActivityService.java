package com.ittools.interact.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.classroom.service.CourseService;
import com.ittools.classroom.service.LessonService;
import com.ittools.classroom.service.NetGateService;
import com.ittools.classroom.service.SurveyAnswerGrade;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static com.ittools.platform.db.Sql.p;

/**
 * 课堂调查（原 coursecheck / editcoursecheck）与随机抽题（原 courseTakequestions）。
 * 题目配置存放在 course_page.config（JSON）中，随课程复制与课程包导出。
 */
@Service
public class ActivityService {
    public static final List<String> SURVEY_TYPES = Arrays.asList("JUDGE", "SINGLE", "MULTI", "FILL", "MATCH");
    public static final List<String> NAME_MODES = Arrays.asList("NONE", "TEACHER", "ALL");

    private final NamedParameterJdbcTemplate jdbc;
    private final LessonService lessons;
    private final CourseService courses;
    private final NetGateService netGate;
    private final LessonEvents events;
    private final ObjectMapper json = new ObjectMapper();

    public ActivityService(NamedParameterJdbcTemplate jdbc, LessonService lessons, CourseService courses, NetGateService netGate, LessonEvents events) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.courses = courses;
        this.netGate = netGate;
        this.events = events;
    }

    // ================= 配置读写 =================

    private Map<String, Object> config(Long pageId) {
        List<String> l = jdbc.queryForList("SELECT config FROM course_page WHERE id = :id", p("id", pageId), String.class);
        if (l.isEmpty()) throw new IllegalArgumentException("页面不存在");
        if (l.get(0) == null || l.get(0).isEmpty()) return new LinkedHashMap<>();
        try {
            return json.readValue(l.get(0), new TypeReference<LinkedHashMap<String, Object>>() { });
        } catch (IOException e) {
            return new LinkedHashMap<>();
        }
    }

    private void saveConfig(Long pageId, Map<String, Object> cfg) {
        try {
            jdbc.update("UPDATE course_page SET config = :c WHERE id = :id", p("c", json.writeValueAsString(cfg), "id", pageId));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private Map<String, Object> ownedPage(Long teacherId, Long pageId, String type) {
        Map<String, Object> pg = courses.page(pageId);
        courses.requireOwner(teacherId, ((Number) pg.get("courseId")).longValue());
        if (!type.equals(pg.get("pageType"))) throw new IllegalArgumentException("页面类型不匹配");
        return pg;
    }

    /** 教师端读取配置（编辑页面用）。 */
    @Transactional(readOnly = true)
    public Map<String, Object> teacherConfig(Long teacherId, Long pageId) {
        Map<String, Object> pg = courses.page(pageId);
        courses.getReadable(teacherId, ((Number) pg.get("courseId")).longValue());
        Map<String, Object> cfg = config(pageId);
        Long answered = jdbc.queryForObject("SELECT COUNT(DISTINCT item_id) FROM survey_answer WHERE page_id = :p", p("p", pageId), Long.class);
        cfg.put("answeredItems", jdbc.queryForList("SELECT DISTINCT item_id FROM survey_answer WHERE page_id = :p", p("p", pageId), String.class));
        cfg.put("hasAnswers", answered != null && answered > 0);
        return cfg;
    }

    // ================= 课堂调查 =================

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> items(Map<String, Object> cfg) {
        Object o = cfg.get("items");
        return o instanceof List ? (List<Map<String, Object>>) o : new ArrayList<>();
    }

    @SuppressWarnings("unchecked")
    private static List<String> options(Map<String, Object> item) {
        Object o = item.get("options");
        return o instanceof List ? (List<String>) o : new ArrayList<>();
    }

    /** 保存调查题目。已有作答的题目不能删除、不能改题型和选项个数（原系统：已有调查记录后只能编辑题目内容）。 */
    @Transactional
    public Map<String, Object> saveSurvey(Long teacherId, Long pageId, Map<String, Object> body) {
        ownedPage(teacherId, pageId, "SURVEY");
        Object nm = body.get("nameMode");
        String nameMode = nm == null ? "NONE" : String.valueOf(nm);
        if (!NAME_MODES.contains(nameMode)) throw new IllegalArgumentException("学生名字显示设置无效");
        Object rawItems = body.get("items");
        if (!(rawItems instanceof List)) throw new IllegalArgumentException("请添加调查题目");
        List<?> list = (List<?>) rawItems;
        if (list.isEmpty() || list.size() > 50) throw new IllegalArgumentException("调查题目为 1~50 道");
        Map<String, Object> existingCfg = config(pageId);
        Map<String, Map<String, Object>> old = new HashMap<>();
        for (Map<String, Object> it : items(existingCfg)) old.put(String.valueOf(it.get("id")), it);
        Set<String> answered = new HashSet<>(jdbc.queryForList("SELECT DISTINCT item_id FROM survey_answer WHERE page_id = :p", p("p", pageId), String.class));
        List<Map<String, Object>> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Object o : list) {
            if (!(o instanceof Map)) throw new IllegalArgumentException("题目格式错误");
            Map<?, ?> m = (Map<?, ?>) o;
            String qtype = String.valueOf(m.get("qtype"));
            if (!SURVEY_TYPES.contains(qtype)) throw new IllegalArgumentException("题型无效");
            String stem = m.get("stem") == null ? "" : String.valueOf(m.get("stem")).trim();
            if (stem.isEmpty() || stem.length() > 500) throw new IllegalArgumentException("题目内容为 1~500 字");
            List<String> opts = new ArrayList<>();
            if ("SINGLE".equals(qtype) || "MULTI".equals(qtype) || "MATCH".equals(qtype)) {
                Object ol = m.get("options");
                if (ol instanceof List) for (Object x : (List<?>) ol) opts.add(x == null ? "" : String.valueOf(x).trim());
                if (opts.size() < 2 || opts.size() > 8) throw new IllegalArgumentException("「" + stem + "」选项为 2~8 个");
                for (String x : opts) if (x.isEmpty() || x.length() > 100) throw new IllegalArgumentException("「" + stem + "」选项内容为 1~100 字");
            }
            List<String> slots = new ArrayList<>();
            if ("MATCH".equals(qtype)) {
                Object rawSlots = m.get("slots");
                if (rawSlots instanceof List) for (Object x : (List<?>) rawSlots) slots.add(x == null ? "" : String.valueOf(x).trim());
                if (slots.size() != opts.size() || slots.stream().anyMatch(x -> x.isEmpty() || x.length() > 100)) {
                    throw new IllegalArgumentException("「" + stem + "」每张配对卡需要一个配对位置，位置描述为 1~100 字");
                }
            }
            String id = m.get("id") == null || String.valueOf(m.get("id")).isEmpty() ? UUID.randomUUID().toString().substring(0, 8) : String.valueOf(m.get("id"));
            if (id.length() > 128) throw new IllegalArgumentException("任务单题目编号不能超过128个字符");
            if (!seen.add(id)) throw new IllegalArgumentException("题目编号重复");
            if (answered.contains(id)) {
                Map<String, Object> prev = old.get(id);
                if (prev != null && (!qtype.equals(prev.get("qtype")) || options(prev).size() != opts.size())) {
                    throw new IllegalArgumentException("「" + stem + "」已有学生作答，不能修改题型或选项个数");
                }
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", id);
            item.put("qtype", qtype);
            item.put("stem", stem);
            if (!opts.isEmpty()) item.put("options", opts);
            if (!slots.isEmpty()) item.put("slots", slots);
            if ("FILL".equals(qtype) && Boolean.TRUE.equals(m.get("numeric"))) item.put("numeric", true);
            String answer = normalizeAnswer(qtype, opts.size(), m.get("answer"), stem);
            if ("MATCH".equals(qtype) && answer.isEmpty()) throw new IllegalArgumentException("请设置配对题的参考答案");
            if (!answer.isEmpty()) item.put("answer", answer);
            String analysis = m.get("analysis") == null ? "" : String.valueOf(m.get("analysis")).trim();
            if (analysis.length() > 500) throw new IllegalArgumentException("「" + stem + "」解析不能超过 500 字");
            if (!analysis.isEmpty()) item.put("analysis", analysis);
            Object prompts = m.get("prompts");
            if (prompts instanceof List) {
                List<?> variants = (List<?>) prompts;
                if (variants.size() > 12) throw new IllegalArgumentException("每题最多设置 12 条提示");
                for (Object v : variants) {
                    if (!(v instanceof Map)) throw new IllegalArgumentException("题目提示格式错误");
                    Map<?, ?> variant = (Map<?, ?>) v;
                    Object text = variant.get("text"), when = variant.get("when");
                    if (!(text instanceof String) || ((String) text).trim().isEmpty() || ((String) text).length() > 500
                            || !(when instanceof Map) || ((Map<?, ?>) when).isEmpty()
                            || ((Map<?, ?>) when).values().stream().anyMatch(value -> !(value instanceof String))) {
                        throw new IllegalArgumentException("题目提示须包含选项条件及不超过 500 字的文字");
                    }
                }
                item.put("prompts", variants);
            }
            out.add(item);
        }
        for (String a : answered) if (!seen.contains(a)) throw new IllegalArgumentException("已有学生作答的题目不能删除");
        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("nameMode", nameMode);
        cfg.put("showResult", !Boolean.FALSE.equals(body.get("showResult")));
        cfg.put("showAnswer", !Boolean.FALSE.equals(body.get("showAnswer")));
        if ("NONE".equals(nameMode) && Boolean.TRUE.equals(body.get("studentWall"))) {
            cfg.put("studentWall", true);
            if (Boolean.TRUE.equals(body.get("wallRank"))) {
                cfg.put("wallRank", true);
                Object maxVotes = body.containsKey("wallMaxVotes") ? body.get("wallMaxVotes") : existingCfg.get("wallMaxVotes");
                int mv = normalizeWallMaxVotes(maxVotes);
                if (mv > 0) cfg.put("wallMaxVotes", mv);
            }
        }
        boolean sidebarOnly = body.containsKey("sidebarOnly")
                ? Boolean.TRUE.equals(body.get("sidebarOnly"))
                : Boolean.TRUE.equals(existingCfg.get("sidebarOnly"));
        if (sidebarOnly) cfg.put("sidebarOnly", true);
        Object fontSize = body.containsKey("questionFontSize") ? body.get("questionFontSize") : existingCfg.get("questionFontSize");
        if (fontSize != null && !Integer.valueOf(0).equals(fontSize)) {
            if (!(fontSize instanceof Integer) || (Integer) fontSize < 12 || (Integer) fontSize > 36) {
                throw new IllegalArgumentException("题目字号须为 12 至 36 的整数");
            }
            cfg.put("questionFontSize", fontSize);
        }
        Object rawAiChat = body.containsKey("aiChat") ? body.get("aiChat") : existingCfg.get("aiChat");
        Map<String, Object> aiChat = normalizeAiChat(rawAiChat);
        if (aiChat != null) cfg.put("aiChat", aiChat);
        Object rawEmbedUrl = body.containsKey("embedUrl") ? body.get("embedUrl") : existingCfg.get("embedUrl");
        String embedUrl = normalizeEmbedUrl(rawEmbedUrl);
        if (!embedUrl.isEmpty()) {
            cfg.put("embedUrl", embedUrl);
            Object rawEmbedTitle = body.containsKey("embedTitle") ? body.get("embedTitle") : existingCfg.get("embedTitle");
            String embedTitle = rawEmbedTitle == null ? "" : String.valueOf(rawEmbedTitle).trim();
            if (embedTitle.length() > 60) throw new IllegalArgumentException("嵌入窗口标题不能超过 60 字");
            if (!embedTitle.isEmpty()) cfg.put("embedTitle", embedTitle);
        }
        if (aiChat != null && !embedUrl.isEmpty()) {
            Object rawDefaultHelper = body.containsKey("defaultHelper") ? body.get("defaultHelper") : existingCfg.get("defaultHelper");
            String defaultHelper = normalizeDefaultHelper(rawDefaultHelper);
            if ("embed".equals(defaultHelper)) cfg.put("defaultHelper", "embed");
        }
        cfg.put("items", out);
        saveConfig(pageId, cfg);
        return cfg;
    }

    private static String normalizeDefaultHelper(Object raw) {
        if (raw == null) return "ai";
        String v = String.valueOf(raw).trim().toLowerCase();
        if (v.isEmpty() || "ai".equals(v)) return "ai";
        if ("embed".equals(v)) return "embed";
        throw new IllegalArgumentException("默认助手须为 ai 或 embed");
    }

    private static String normalizeEmbedUrl(Object raw) {
        if (raw == null) return "";
        String url = String.valueOf(raw).trim();
        if (url.isEmpty()) return "";
        if (url.length() > 1000) throw new IllegalArgumentException("嵌入网页地址不能超过 1000 字");
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            throw new IllegalArgumentException("嵌入网页地址须以 http:// 或 https:// 开头");
        }
        if (url.chars().anyMatch(c -> Character.isWhitespace(c) || Character.isISOControl(c))) {
            throw new IllegalArgumentException("嵌入网页地址格式无效");
        }
        return url;
    }

    private static int normalizeWallMaxVotes(Object raw) {
        if (raw == null || "".equals(raw)) return 0;
        if (!(raw instanceof Number)) throw new IllegalArgumentException("每人最多投票数须为 0 至 20 的整数");
        int n = ((Number) raw).intValue();
        if (n < 0 || n > 20) throw new IllegalArgumentException("每人最多投票数须为 0 至 20 的整数");
        return n;
    }

    private static Map<String, Object> normalizeAiChat(Object raw) {
        if (raw == null) return null;
        if (!(raw instanceof Map)) throw new IllegalArgumentException("页内 AI 对话设置格式错误");
        Map<?, ?> m = (Map<?, ?>) raw;
        if (!Boolean.TRUE.equals(m.get("enabled"))) return null;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", true);
        String title = m.get("title") == null ? "" : String.valueOf(m.get("title")).trim();
        if (title.length() > 60) throw new IllegalArgumentException("AI 助手标题不能超过 60 字");
        out.put("title", title.isEmpty() ? "AI 思路助手" : title);
        String intro = m.get("intro") == null ? "" : String.valueOf(m.get("intro")).trim();
        if (intro.length() > 300) throw new IllegalArgumentException("AI 助手引导语不能超过 300 字");
        if (!intro.isEmpty()) out.put("intro", intro);
        String systemPrompt = m.get("systemPrompt") == null ? "" : String.valueOf(m.get("systemPrompt")).trim();
        if (systemPrompt.length() > 2000) throw new IllegalArgumentException("AI 引导规则不能超过 2000 字");
        if (!systemPrompt.isEmpty()) out.put("systemPrompt", systemPrompt);
        int maxTurns = 5;
        Object rawTurns = m.get("maxTurns");
        if (rawTurns != null && !"".equals(rawTurns)) {
            if (!(rawTurns instanceof Number)) throw new IllegalArgumentException("每人最多对话轮次须为 1 至 12 的整数");
            maxTurns = ((Number) rawTurns).intValue();
            if (maxTurns < 1 || maxTurns > 12) throw new IllegalArgumentException("每人最多对话轮次须为 1 至 12 的整数");
        }
        out.put("maxTurns", maxTurns);
        Object rawPrompts = m.get("quickPrompts");
        if (rawPrompts instanceof List) {
            List<String> prompts = new ArrayList<>();
            for (Object item : (List<?>) rawPrompts) {
                String p = item == null ? "" : String.valueOf(item).trim();
                if (p.isEmpty()) continue;
                if (p.length() > 120) throw new IllegalArgumentException("单条快捷提问不能超过 120 字");
                if (prompts.size() >= 6) throw new IllegalArgumentException("快捷提问最多设置 6 条");
                prompts.add(p);
            }
            if (!prompts.isEmpty()) out.put("quickPrompts", prompts);
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> studentVisibleAiChat(Map<String, Object> cfg) {
        Object raw = cfg.get("aiChat");
        if (!(raw instanceof Map)) return null;
        Map<String, Object> m = (Map<String, Object>) raw;
        if (!Boolean.TRUE.equals(m.get("enabled"))) return null;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", true);
        out.put("title", m.get("title") != null ? m.get("title") : "AI 思路助手");
        if (m.get("intro") != null) out.put("intro", m.get("intro"));
        if (m.get("quickPrompts") instanceof List) out.put("quickPrompts", m.get("quickPrompts"));
        out.put("maxTurns", m.get("maxTurns") instanceof Number ? ((Number) m.get("maxTurns")).intValue() : 5);
        return out;
    }

    private static String normalizeAnswer(String qtype, int optionCount, Object raw, String stem) {
        if (raw == null) return "";
        if ("MULTI".equals(qtype)) {
            List<String> letters = new ArrayList<>();
            if (raw instanceof List) {
                for (Object x : (List<?>) raw) {
                    String s = x == null ? "" : String.valueOf(x).trim().toUpperCase();
                    if (!s.isEmpty() && !letters.contains(s)) letters.add(s);
                }
            } else {
                String s = String.valueOf(raw).trim().toUpperCase();
                for (int i = 0; i < s.length(); i++) {
                    char c = s.charAt(i);
                    if (c >= 'A' && c <= 'Z') {
                        String ch = String.valueOf(c);
                        if (!letters.contains(ch)) letters.add(ch);
                    }
                }
            }
            if (letters.isEmpty()) return "";
            for (String ch : letters) {
                if (!validLetter(ch, optionCount)) throw new IllegalArgumentException("「" + stem + "」参考答案选项超出范围");
            }
            java.util.Collections.sort(letters);
            return String.join("", letters);
        }
        String s = String.valueOf(raw).trim();
        if (s.isEmpty()) return "";
        if ("JUDGE".equals(qtype)) {
            String u = s.toUpperCase();
            if ("T".equals(u) || "对".equals(s) || "是".equals(s) || "正确".equals(s) || "TRUE".equals(u)) return "T";
            if ("F".equals(u) || "错".equals(s) || "否".equals(s) || "错误".equals(s) || "FALSE".equals(u)) return "F";
            throw new IllegalArgumentException("「" + stem + "」判断题参考答案应为对或错");
        }
        if ("SINGLE".equals(qtype)) {
            String u = s.toUpperCase();
            if (!validLetter(u, optionCount)) throw new IllegalArgumentException("「" + stem + "」单选题参考答案选项超出范围");
            return u;
        }
        if ("MATCH".equals(qtype)) {
            String u = s.toUpperCase();
            if (!validMatch(u, optionCount)) throw new IllegalArgumentException("「" + stem + "」参考答案需要为每个位置配上一张不同的卡");
            return u;
        }
        if (s.length() > 300) throw new IllegalArgumentException("「" + stem + "」参考答案不能超过 300 字");
        return s;
    }

    public static Boolean judgeAnswer(Map<String, Object> item, Object studentAnswer) {
        return SurveyAnswerGrade.judgeAnswer(item, studentAnswer);
    }

    private static List<Map<String, Object>> studentVisibleItems(Map<String, Object> cfg) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> it : items(cfg)) {
            Map<String, Object> copy = new LinkedHashMap<>(it);
            copy.remove("answer");
            copy.remove("analysis");
            out.add(copy);
        }
        return out;
    }

    private static Map<String, Object> buildFeedback(Map<String, Object> cfg, Map<String, Object> mine) {
        if (mine.isEmpty()) return null;
        boolean showAnswer = !Boolean.FALSE.equals(cfg.get("showAnswer"));
        int gradedCount = 0;
        int correctCount = 0;
        Map<String, Object> perItem = new LinkedHashMap<>();
        for (Map<String, Object> it : items(cfg)) {
            String id = String.valueOf(it.get("id"));
            Boolean ok = judgeAnswer(it, mine.get(id));
            if (ok == null) continue;
            gradedCount++;
            if (ok) correctCount++;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("correct", ok);
            if (showAnswer) row.put("answer", it.get("answer"));
            if (it.get("analysis") != null && !String.valueOf(it.get("analysis")).isEmpty()) {
                row.put("analysis", it.get("analysis"));
            }
            perItem.put(id, row);
        }
        if (gradedCount == 0) return null;
        Map<String, Object> fb = new LinkedHashMap<>();
        fb.put("gradedCount", gradedCount);
        fb.put("correctCount", correctCount);
        fb.put("showAnswer", showAnswer);
        fb.put("items", perItem);
        return fb;
    }

    private Map<String, Object> answersOf(Long lessonId, Long pageId, Long studentId) {
        Map<String, Object> m = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT item_id, answer FROM survey_answer WHERE lesson_id = :l AND page_id = :p AND student_id = :s",
                p("l", lessonId, "p", pageId, "s", studentId))) {
            m.put((String) r.get("item_id"), parse((String) r.get("answer")));
        }
        return m;
    }

    private Object parse(String s) {
        try {
            return json.readValue(s, Object.class);
        } catch (IOException e) {
            return s;
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> studentSurvey(Long studentId, Long lessonId, Long pageId) {
        lessons.studentPage(studentId, lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        Map<String, Object> mine = answersOf(lessonId, pageId, studentId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", studentVisibleItems(cfg));
        out.put("questionFontSize", cfg.get("questionFontSize"));
        out.put("answers", mine);
        out.put("submitted", !mine.isEmpty());
        out.put("feedback", buildFeedback(cfg, mine));
        out.put("studentWall", studentWallEnabled(cfg));
        boolean wallRank = studentWallEnabled(cfg) && Boolean.TRUE.equals(cfg.get("wallRank"));
        out.put("wallRank", wallRank);
        out.put("wallMaxVotes", wallRank ? wallMaxVotesOf(cfg) : 0);
        Map<String, Object> aiChat = studentVisibleAiChat(cfg);
        if (aiChat != null) out.put("aiChat", aiChat);
        String embedUrl = normalizeEmbedUrl(cfg.get("embedUrl"));
        if (!embedUrl.isEmpty()) {
            out.put("embedUrl", embedUrl);
            String embedTitle = cfg.get("embedTitle") == null ? "" : String.valueOf(cfg.get("embedTitle")).trim();
            out.put("embedTitle", embedTitle.isEmpty() ? "外部学习网页" : embedTitle);
        }
        if (aiChat != null && !embedUrl.isEmpty()) {
            out.put("defaultHelper", "embed".equals(String.valueOf(cfg.get("defaultHelper"))) ? "embed" : "ai");
        }
        boolean show = !mine.isEmpty() && !Boolean.FALSE.equals(cfg.get("showResult"));
        out.put("results", show ? results(Arrays.asList(lessonId), pageId, cfg, "ALL".equals(cfg.get("nameMode")), false) : null);
        return out;
    }

    private boolean studentWallEnabled(Map<String, Object> config) {
        return "NONE".equals(config.get("nameMode")) && Boolean.TRUE.equals(config.get("studentWall"))
                && items(config).stream().anyMatch(it -> "FILL".equals(it.get("qtype")) && !Boolean.TRUE.equals(it.get("numeric")));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> studentSurveyWall(Long studentId, Long lessonId, Long pageId) {
        lessons.studentPage(studentId, lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        if (!studentWallEnabled(cfg)) throw new IllegalArgumentException("老师没有开放学生弹幕");
        List<String> ids = new ArrayList<>();
        for (Map<String, Object> item : items(cfg)) {
            if ("FILL".equals(item.get("qtype")) && !Boolean.TRUE.equals(item.get("numeric"))) ids.add(String.valueOf(item.get("id")));
        }
        boolean ranked = Boolean.TRUE.equals(cfg.get("wallRank"));
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT CAST(a.wall_id AS TEXT) AS id, a.answer"
                        + (ranked ? ", a.student_id = :s AS mine, EXISTS (SELECT 1 FROM survey_wall_like v WHERE v.wall_id = a.wall_id "
                            + "AND v.student_id = :s) AS liked, (SELECT COUNT(*) FROM survey_wall_like v WHERE v.wall_id = a.wall_id) AS likes" : "")
                        + " FROM survey_answer a WHERE a.lesson_id = :l AND a.page_id = :p AND a.item_id IN (:ids) AND NOT a.wall_hidden "
                        + (ranked ? "ORDER BY likes DESC, a.wall_id" : "ORDER BY a.answered_at DESC, a.wall_id DESC LIMIT 120"),
                p("l", lessonId, "p", pageId, "ids", ids, "s", studentId));
        for (Map<String, Object> row : rows) row.put("text", parse((String) row.remove("answer")));
        return rows;
    }

    private static int wallMaxVotesOf(Map<String, Object> cfg) {
        Object raw = cfg.get("wallMaxVotes");
        if (raw instanceof Number) {
            int n = ((Number) raw).intValue();
            if (n > 0 && n <= 20) return n;
        }
        return 0;
    }

    @Transactional
    public void likeSurveyWall(Long studentId, Long lessonId, Long pageId, Long wallId) {
        Map<String, Object> lesson = lessons.requireStudent(studentId, lessonId);
        lessons.studentPage(studentId, lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        if (!"ACTIVE".equals(lesson.get("status")) || !studentWallEnabled(cfg) || !Boolean.TRUE.equals(cfg.get("wallRank"))) {
            throw new IllegalArgumentException("当前不能点赞");
        }
        List<String> textItems = items(cfg).stream()
                .filter(it -> "FILL".equals(it.get("qtype")) && !Boolean.TRUE.equals(it.get("numeric")))
                .map(it -> String.valueOf(it.get("id"))).collect(java.util.stream.Collectors.toList());
        List<Long> visible = jdbc.queryForList("SELECT wall_id FROM survey_answer WHERE wall_id = :w AND lesson_id = :l "
                + "AND page_id = :p AND item_id IN (:ids) AND student_id <> :s AND NOT wall_hidden FOR UPDATE",
                p("w", wallId, "l", lessonId, "p", pageId, "ids", textItems, "s", studentId), Long.class);
        if (visible.isEmpty()) throw new IllegalArgumentException("这条发言不可点赞");
        Boolean already = jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM survey_wall_like WHERE wall_id = :w AND student_id = :s)",
                p("w", wallId, "s", studentId), Boolean.class);
        if (Boolean.TRUE.equals(already)) return;
        int maxVotes = wallMaxVotesOf(cfg);
        if (maxVotes > 0) {
            Long used = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM survey_wall_like v JOIN survey_answer a ON a.wall_id = v.wall_id "
                            + "WHERE v.student_id = :s AND a.lesson_id = :l AND a.page_id = :p AND a.item_id IN (:ids) AND NOT a.wall_hidden",
                    p("s", studentId, "l", lessonId, "p", pageId, "ids", textItems), Long.class);
            if (used != null && used >= maxVotes) {
                throw new IllegalArgumentException("每人最多投 " + maxVotes + " 票，可先取消已投票再改投");
            }
        }
        if (jdbc.update("INSERT INTO survey_wall_like(wall_id,student_id) VALUES (:w,:s) ON CONFLICT DO NOTHING",
                p("w", wallId, "s", studentId)) > 0) notifyWallChanged(lessonId, pageId);
    }

    @Transactional
    public void unlikeSurveyWall(Long studentId, Long lessonId, Long pageId, Long wallId) {
        Map<String, Object> lesson = lessons.requireStudent(studentId, lessonId);
        lessons.studentPage(studentId, lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        if (!"ACTIVE".equals(lesson.get("status")) || !studentWallEnabled(cfg) || !Boolean.TRUE.equals(cfg.get("wallRank"))) {
            throw new IllegalArgumentException("当前不能取消点赞");
        }
        int deleted = jdbc.update(
                "DELETE FROM survey_wall_like v USING survey_answer a "
                        + "WHERE v.wall_id = a.wall_id AND v.wall_id = :w AND v.student_id = :s AND a.lesson_id = :l AND a.page_id = :p",
                p("w", wallId, "s", studentId, "l", lessonId, "p", pageId));
        if (deleted > 0) notifyWallChanged(lessonId, pageId);
    }

    private void notifyWallChanged(Long lessonId, Long pageId) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                events.toClass(lessonId, "survey-wall-changed", pageId);
            }
        });
    }

    /** 提交/修改调查（课堂进行中可修改）。全部题目都要作答。 */
    @Transactional
    public void submitSurvey(Long studentId, Long lessonId, Long pageId, Map<String, Object> answers) {
        Map<String, Object> l = lessons.requireStudent(studentId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        lessons.studentPage(studentId, lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        boolean moderate = "NONE".equals(cfg.get("nameMode"))
                && Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM lesson_ai_options "
                + "WHERE lesson_id=:lesson AND wall_policy<>'')", p("lesson", lessonId), Boolean.class));
        Map<String, Object> normalized = normalizeSurveyAnswers(cfg, answers);
        for (Map<String, Object> item : items(cfg)) {
            String id = String.valueOf(item.get("id"));
            boolean screen = moderate && "FILL".equals(item.get("qtype")) && !Boolean.TRUE.equals(item.get("numeric"));
            try {
                if ("FILL".equals(item.get("qtype")) && Boolean.TRUE.equals(cfg.get("wallRank"))) {
                    String next = json.writeValueAsString(normalized.get(id));
                    List<Long> changed = jdbc.queryForList("SELECT wall_id FROM survey_answer WHERE lesson_id = :l AND page_id = :p "
                            + "AND item_id = :i AND student_id = :s AND answer <> :a FOR UPDATE",
                            p("l", lessonId, "p", pageId, "i", id, "s", studentId, "a", next), Long.class);
                    if (!changed.isEmpty()) jdbc.update("DELETE FROM survey_wall_like WHERE wall_id IN (:ids)", p("ids", changed));
                }
                jdbc.update("INSERT INTO survey_answer(lesson_id,page_id,item_id,student_id,answer,wall_hidden,wall_ai_state,wall_ai_at) "
                                + "VALUES (:l,:p,:i,:s,:a,:screen,CASE WHEN :screen THEN 'PENDING' END,CASE WHEN :screen THEN now() END) "
                                + "ON CONFLICT (lesson_id,page_id,item_id,student_id) DO UPDATE SET answer=EXCLUDED.answer,answered_at=now(), "
                                + "wall_hidden=CASE WHEN :screen THEN true ELSE survey_answer.wall_hidden END, "
                                + "wall_ai_state=CASE WHEN :screen THEN 'PENDING' ELSE survey_answer.wall_ai_state END, "
                                + "wall_ai_at=CASE WHEN :screen THEN now() ELSE survey_answer.wall_ai_at END",
                        p("l", lessonId, "p", pageId, "i", id, "s", studentId, "a", json.writeValueAsString(normalized.get(id)), "screen", screen));
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }
        netGate.onSheetSubmitted(lessonId, pageId, studentId);
        events.toTeacher(lessonId, "SURVEY_CHANGED", pageId);
        if (studentWallEnabled(cfg)) notifyWallChanged(lessonId, pageId);
    }

    /** 按学生规则检验教师演示的答案，不写入作答记录。 */
    @Transactional(readOnly = true)
    public Map<String, Object> surveyDemo(Long teacherId, Long lessonId, Long pageId, Map<String, Object> answers) {
        lessons.requireTeacher(teacherId, lessonId);
        if (!"SURVEY".equals(lessons.requirePageOfLesson(lessonId, pageId).get("pageType"))) {
            throw new IllegalArgumentException("页面类型不匹配");
        }
        Map<String, Object> cfg = config(pageId);
        Map<String, Object> mine = answers == null ? java.util.Collections.emptyMap() : normalizeSurveyAnswers(cfg, answers);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", studentVisibleItems(cfg));
        out.put("questionFontSize", cfg.get("questionFontSize"));
        out.put("answers", mine);
        out.put("submitted", !mine.isEmpty());
        out.put("feedback", buildFeedback(cfg, mine));
        return out;
    }

    private static Map<String, Object> normalizeSurveyAnswers(Map<String, Object> cfg, Map<String, Object> answers) {
        List<Map<String, Object>> its = items(cfg);
        if (its.isEmpty()) throw new IllegalArgumentException("教师还没有设置调查题目");
        if (answers == null) answers = new HashMap<>();
        Map<String, Object> normalized = new LinkedHashMap<>();
        for (Map<String, Object> it : its) {
            String id = String.valueOf(it.get("id"));
            Object a = answers.get(id);
            String qtype = String.valueOf(it.get("qtype"));
            int n = options(it).size();
            Object norm;
            switch (qtype) {
                case "JUDGE":
                    if (!"T".equals(a) && !"F".equals(a)) throw new IllegalArgumentException("请完成第 " + (its.indexOf(it) + 1) + " 题");
                    norm = a;
                    break;
                case "SINGLE":
                    if (!(a instanceof String) || !validLetter((String) a, n)) throw new IllegalArgumentException("请完成第 " + (its.indexOf(it) + 1) + " 题");
                    norm = a;
                    break;
                case "MULTI":
                    List<String> picks = new ArrayList<>();
                    if (a instanceof List) for (Object x : (List<?>) a) if (x instanceof String && validLetter((String) x, n) && !picks.contains(x)) picks.add((String) x);
                    if (picks.isEmpty()) throw new IllegalArgumentException("请完成第 " + (its.indexOf(it) + 1) + " 题");
                    java.util.Collections.sort(picks);
                    norm = picks;
                    break;
                case "MATCH":
                    if (!(a instanceof String) || !validMatch((String) a, n)) {
                        throw new IllegalArgumentException("请完成第 " + (its.indexOf(it) + 1) + " 题的所有配对");
                    }
                    norm = a;
                    break;
                default:
                    String txt = a == null ? "" : String.valueOf(a).trim();
                    if (txt.isEmpty()) throw new IllegalArgumentException("请完成第 " + (its.indexOf(it) + 1) + " 题");
                    if (txt.length() > 500) throw new IllegalArgumentException("填空内容不超过 500 字");
                    if (Boolean.TRUE.equals(it.get("numeric")) && !txt.matches("\\d+(\\.\\d+)?")) {
                        throw new IllegalArgumentException("第 " + (its.indexOf(it) + 1) + " 题只能填数字");
                    }
                    norm = txt;
            }
            normalized.put(id, norm);
        }
        return normalized;
    }

    private static boolean validLetter(String s, int n) {
        return s.length() == 1 && s.charAt(0) >= 'A' && s.charAt(0) < 'A' + n;
    }

    private static boolean validMatch(String s, int n) {
        return n >= 2 && n <= 8 && s.length() == n && s.chars().distinct().count() == n
                && s.chars().allMatch(c -> c >= 'A' && c < 'A' + n);
    }

    /** 统计：判断/单选/多选按选项计数，填空列出内容（按设置附带学生名）。 */
    private Map<String, Object> results(List<Long> lessonIds, Long pageId, Map<String, Object> cfg, boolean withNames, boolean withWall) {
        List<Map<String, Object>> rows = lessonIds.isEmpty() ? new ArrayList<>() : jdbc.queryForList(
                 "SELECT a.item_id, a.answer, a.student_id, a.wall_id, a.wall_hidden, a.wall_ai_state, u.name"
                        + (withWall && Boolean.TRUE.equals(cfg.get("wallRank"))
                            ? ", (SELECT COUNT(*) FROM survey_wall_like v WHERE v.wall_id = a.wall_id) AS likes" : "")
                        + " FROM survey_answer a JOIN users u ON u.id = a.student_id "
                        + "WHERE a.page_id = :p AND a.lesson_id IN (:ls) ORDER BY u.student_no NULLS LAST, u.name", p("p", pageId, "ls", lessonIds));
        Set<Object> respondents = new HashSet<>();
        Map<String, List<Map<String, Object>>> byItem = new HashMap<>();
        for (Map<String, Object> r : rows) {
            respondents.add(r.get("student_id"));
            byItem.computeIfAbsent((String) r.get("item_id"), k -> new ArrayList<>()).add(r);
        }
        List<Map<String, Object>> stats = new ArrayList<>();
        for (Map<String, Object> it : items(cfg)) {
            String qtype = String.valueOf(it.get("qtype"));
            List<Map<String, Object>> ans = byItem.getOrDefault(String.valueOf(it.get("id")), new ArrayList<>());
            Map<String, Object> st = new LinkedHashMap<>();
            st.put("id", it.get("id"));
            st.put("count", ans.size());
            if ("FILL".equals(qtype)) {
                List<Map<String, Object>> texts = new ArrayList<>();
                for (Map<String, Object> a : ans) {
                    if (!withWall && a.get("wall_ai_state") != null && Boolean.TRUE.equals(a.get("wall_hidden"))) continue;
                    Map<String, Object> t = new LinkedHashMap<>();
                    t.put("text", parse((String) a.get("answer")));
                    if (withNames) t.put("name", a.get("name"));
                    if (withWall && !Boolean.TRUE.equals(it.get("numeric"))) {
                        t.put("wallId", a.get("wall_id").toString());
                        t.put("wallHidden", a.get("wall_hidden"));
                        t.put("wallAiState", a.get("wall_ai_state"));
                        if (a.containsKey("likes")) t.put("likes", a.get("likes"));
                    }
                    texts.add(t);
                }
                st.put("texts", texts);
            } else {
                List<String> keys = new ArrayList<>();
                if ("JUDGE".equals(qtype) || "MATCH".equals(qtype)) keys = Arrays.asList("T", "F");
                else for (int i = 0; i < options(it).size(); i++) keys.add(String.valueOf((char) ('A' + i)));
                Map<String, Integer> counts = new LinkedHashMap<>();
                for (String k : keys) counts.put(k, 0);
                for (Map<String, Object> a : ans) {
                    Object v = parse((String) a.get("answer"));
                    if ("MATCH".equals(qtype)) {
                        counts.merge(Boolean.TRUE.equals(judgeAnswer(it, v)) ? "T" : "F", 1, Integer::sum);
                        continue;
                    }
                    List<Object> vs = v instanceof List ? new ArrayList<>((List<?>) v) : Arrays.asList(v);
                    for (Object x : vs) if (counts.containsKey(String.valueOf(x))) counts.merge(String.valueOf(x), 1, Integer::sum);
                }
                st.put("counts", counts);
            }
            stats.add(st);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("respondents", respondents.size());
        out.put("items", stats);
        return out;
    }

    /** 教师查看调查结果：scope=CLASS 本堂课；GRADE 同年级各班上过该页面的课堂（原“查看年级段结果”）。 */
    @Transactional(readOnly = true)
    public Map<String, Object> teacherSurvey(Long teacherId, Long lessonId, Long pageId, String scope) {
        lessons.requireTeacher(teacherId, lessonId);
        lessons.requirePageOfLesson(lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        List<Long> ids;
        if ("GRADE".equals(scope)) {
            ids = jdbc.queryForList("SELECT DISTINCT l.id FROM lesson l JOIN klass k ON k.id = l.class_id "
                    + "WHERE k.school_year_id = (SELECT k2.school_year_id FROM lesson l2 JOIN klass k2 ON k2.id = l2.class_id WHERE l2.id = :l) "
                    + "AND l.id IN (SELECT lesson_id FROM survey_answer WHERE page_id = :p)", p("l", lessonId, "p", pageId), Long.class);
        } else {
            ids = Arrays.asList(lessonId);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("config", cfg);
        boolean anonymous = "NONE".equals(cfg.get("nameMode"));
        boolean classOnly = !"GRADE".equals(scope);
        out.put("results", results(ids, pageId, cfg, !anonymous && classOnly, anonymous && classOnly));
        out.put("classSize", jdbc.queryForObject("SELECT COUNT(*) FROM lesson_attendance WHERE lesson_id = :l AND status = 'PRESENT'", p("l", lessonId), Long.class));
        if (classOnly) out.put("students", studentDetails(lessonId, pageId, cfg));
        if ("GRADE".equals(scope)) out.put("lessons", ids.size());
        return out;
    }

    /** 本堂课按学生列出作答明细（含提交状态、每题答案与自动判分对错）。 */
    private List<Map<String, Object>> studentDetails(Long lessonId, Long pageId, Map<String, Object> cfg) {
        List<Map<String, Object>> roster = jdbc.queryForList(
                "SELECT u.id AS \"studentId\", u.student_no AS \"studentNo\", u.name, a.group_no AS \"groupNo\", "
                        + "g.role AS \"groupRole\", g.pair_no AS \"pairNo\" "
                        + "FROM lesson_attendance a JOIN users u ON u.id = a.student_id "
                        + "LEFT JOIN lesson_group g ON g.lesson_id = a.lesson_id AND g.group_no = a.group_no "
                        + "WHERE a.lesson_id = :l AND (a.status = 'PRESENT' OR EXISTS ("
                        + "SELECT 1 FROM survey_answer sa WHERE sa.lesson_id = :l AND sa.page_id = :p AND sa.student_id = u.id)) "
                        + "ORDER BY u.student_no NULLS LAST, u.name", p("l", lessonId, "p", pageId));
        List<Map<String, Object>> ansRows = jdbc.queryForList(
                "SELECT student_id, item_id, answer, answered_at FROM survey_answer "
                        + "WHERE lesson_id = :l AND page_id = :p", p("l", lessonId, "p", pageId));
        Map<Long, Map<String, Object>> byStudent = new HashMap<>();
        Map<Long, Object> lastTime = new HashMap<>();
        for (Map<String, Object> r : ansRows) {
            Long sid = ((Number) r.get("student_id")).longValue();
            byStudent.computeIfAbsent(sid, k -> new HashMap<>()).put((String) r.get("item_id"), parse((String) r.get("answer")));
            Object t = r.get("answered_at");
            if (t != null && (!lastTime.containsKey(sid) || String.valueOf(t).compareTo(String.valueOf(lastTime.get(sid))) > 0)) {
                lastTime.put(sid, t);
            }
        }
        List<Map<String, Object>> its = items(cfg);
        int gradedTotal = 0;
        for (Map<String, Object> it : its) {
            if (it.get("answer") != null && !String.valueOf(it.get("answer")).trim().isEmpty()) gradedTotal++;
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> s : roster) {
            Long sid = ((Number) s.get("studentId")).longValue();
            Map<String, Object> stuAns = byStudent.getOrDefault(sid, java.util.Collections.emptyMap());
            boolean submitted = !stuAns.isEmpty();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", sid);
            row.put("studentNo", s.get("studentNo"));
            row.put("name", s.get("name"));
            int gno = s.get("groupNo") instanceof Number ? ((Number) s.get("groupNo")).intValue() : 0;
            row.put("groupNo", gno > 0 ? gno : null);
            String role = s.get("groupRole") == null ? "" : String.valueOf(s.get("groupRole")).trim();
            Object pairNo = s.get("pairNo");
            if (gno > 0) {
                row.put("groupLabel", !role.isEmpty() ? role + (pairNo != null ? pairNo : gno) + "组" : "第 " + gno + " 组");
            }
            row.put("submitted", submitted);
            row.put("answeredAt", lastTime.get(sid));
            Map<String, Object> answers = new LinkedHashMap<>();
            Map<String, Boolean> judgements = new LinkedHashMap<>();
            int correct = 0;
            for (Map<String, Object> it : its) {
                String id = String.valueOf(it.get("id"));
                Object v = stuAns.get(id);
                if (v != null) {
                    answers.put(id, v);
                    Boolean ok = judgeAnswer(it, v);
                    if (ok != null) {
                        judgements.put(id, ok);
                        if (ok) correct++;
                    }
                }
            }
            row.put("answers", answers);
            row.put("judgements", judgements);
            row.put("gradedCount", gradedTotal);
            row.put("correctCount", submitted ? correct : 0);
            out.add(row);
        }
        return out;
    }

    @Transactional
    public void setSurveyWallHidden(Long teacherId, Long lessonId, Long pageId, Long wallId, boolean hidden) {
        lessons.requireTeacher(teacherId, lessonId);
        lessons.requirePageOfLesson(lessonId, pageId);
        Map<String, Object> cfg = config(pageId);
        if (!"NONE".equals(cfg.get("nameMode"))) throw new IllegalArgumentException("只有匿名调查支持弹幕管理");
        List<String> textItems = new ArrayList<>();
        for (Map<String, Object> item : items(cfg)) {
            if ("FILL".equals(item.get("qtype")) && !Boolean.TRUE.equals(item.get("numeric"))) {
                textItems.add(String.valueOf(item.get("id")));
            }
        }
        if (textItems.isEmpty() || jdbc.update(
                "UPDATE survey_answer SET wall_hidden = :h, wall_ai_state = 'MANUAL' WHERE lesson_id = :l AND page_id = :p AND wall_id = :w AND item_id IN (:items)",
                p("h", hidden, "l", lessonId, "p", pageId, "w", wallId, "items", textItems)) == 0) {
            throw new IllegalArgumentException("弹幕不存在");
        }
        if (studentWallEnabled(cfg)) notifyWallChanged(lessonId, pageId);
    }

    // ================= 随机抽题 =================

    @SuppressWarnings("unchecked")
    private static List<String> questions(Map<String, Object> cfg) {
        Object o = cfg.get("questions");
        return o instanceof List ? (List<String>) o : new ArrayList<>();
    }

    @Transactional
    public Map<String, Object> saveQuestions(Long teacherId, Long pageId, List<?> raw) {
        ownedPage(teacherId, pageId, "TAKE_QUESTION");
        if (raw == null || raw.isEmpty() || raw.size() > 60) throw new IllegalArgumentException("题目为 1~60 道");
        List<String> qs = new ArrayList<>();
        for (Object o : raw) {
            String s = o == null ? "" : String.valueOf(o).trim();
            if (s.isEmpty() || s.length() > 2000) throw new IllegalArgumentException("每道题内容为 1~2000 字");
            qs.add(s);
        }
        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("questions", qs);
        saveConfig(pageId, cfg);
        return cfg;
    }

    /** 题号 = 学号 mod 题目数（余 0 取最后一题），与原系统一致：相邻学号拿到不同题目。学号无数字时按用户 id。 */
    static int questionNo(String studentNo, long studentId, int count) {
        long base = studentId;
        if (studentNo != null) {
            String digits = studentNo.replaceAll("\\D", "");
            if (!digits.isEmpty()) base = Long.parseLong(digits.length() > 15 ? digits.substring(digits.length() - 15) : digits);
        }
        int no = (int) (base % count);
        return no == 0 ? count : no;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> studentTake(Long studentId, Long lessonId, Long pageId) {
        lessons.studentPage(studentId, lessonId, pageId);
        List<String> qs = questions(config(pageId));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("count", qs.size());
        List<Integer> d = jdbc.queryForList("SELECT question_no FROM take_question_draw WHERE lesson_id = :l AND page_id = :p AND student_id = :s",
                p("l", lessonId, "p", pageId, "s", studentId), Integer.class);
        if (!d.isEmpty() && d.get(0) <= qs.size()) {
            out.put("no", d.get(0));
            out.put("question", qs.get(d.get(0) - 1));
        }
        return out;
    }

    @Transactional
    public Map<String, Object> draw(Long studentId, Long lessonId, Long pageId) {
        Map<String, Object> l = lessons.requireStudent(studentId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        lessons.studentPage(studentId, lessonId, pageId);
        List<String> qs = questions(config(pageId));
        if (qs.isEmpty()) throw new IllegalArgumentException("教师还没有设置题目");
        String no = jdbc.queryForObject("SELECT student_no FROM users WHERE id = :s", p("s", studentId), String.class);
        jdbc.update("INSERT INTO take_question_draw(lesson_id, page_id, student_id, question_no) VALUES (:l, :p, :s, :n) "
                + "ON CONFLICT (lesson_id, page_id, student_id) DO NOTHING", p("l", lessonId, "p", pageId, "s", studentId, "n", questionNo(no, studentId, qs.size())));
        events.toTeacher(lessonId, "TAKE_QUESTION_CHANGED", pageId);
        return studentTake(studentId, lessonId, pageId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> teacherTake(Long teacherId, Long lessonId, Long pageId) {
        lessons.requireTeacher(teacherId, lessonId);
        lessons.requirePageOfLesson(lessonId, pageId);
        List<String> qs = questions(config(pageId));
        List<Map<String, Object>> students = jdbc.queryForList("SELECT u.id AS \"studentId\", u.student_no AS \"studentNo\", u.name, a.status, "
                + "d.question_no AS \"drawnNo\", d.drawn_at AS \"drawnAt\" FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id "
                + "LEFT JOIN take_question_draw d ON d.lesson_id = l.id AND d.page_id = :p AND d.student_id = u.id "
                + "WHERE l.id = :l ORDER BY u.student_no NULLS LAST, u.name", p("l", lessonId, "p", pageId));
        for (Map<String, Object> s : students) {
            if (!qs.isEmpty()) s.put("questionNo", questionNo((String) s.get("studentNo"), ((Number) s.get("studentId")).longValue(), qs.size()));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("questions", qs);
        out.put("students", students);
        return out;
    }

    // ================= 随机点名（原 stu_dianming） =================

    private List<Map<String, Object>> presentStudents(Long teacherId, Long lessonId) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束，不能点名");
        List<Map<String, Object>> present = jdbc.queryForList("SELECT u.id AS \"studentId\", u.name, u.student_no AS \"studentNo\", a.pc_name AS \"pcName\", "
                + "COALESCE(a.group_no, 0) AS \"groupNo\" "
                + "FROM lesson_attendance a JOIN users u ON u.id = a.student_id WHERE a.lesson_id = :l AND a.status = 'PRESENT'", p("l", lessonId));
        if (present.isEmpty()) throw new IllegalArgumentException("还没有学生进入课堂");
        return present;
    }

    private static int groupOf(Map<String, Object> s) {
        return ((Number) s.get("groupNo")).intValue();
    }

    /**
     * 从候选人中抽 count 人（同一次不重复）；repeat=false 时本堂课已点过的不再点，候选人都点过后重新开始一轮
     * （只重置候选人的记录，因此按组抽时不影响其他组）。
     */
    private List<Map<String, Object>> draw(Long lessonId, List<Map<String, Object>> cand, Set<Long> called, boolean repeat, int count,
                                           java.security.SecureRandom rnd) {
        int n = Math.max(1, Math.min(count, cand.size()));
        List<Map<String, Object>> pool = new ArrayList<>(cand);
        if (!repeat) pool.removeIf(s -> called.contains(((Number) s.get("studentId")).longValue()));
        java.util.Collections.shuffle(pool, rnd);
        List<Map<String, Object>> picks = new ArrayList<>(pool.subList(0, Math.min(n, pool.size())));
        if (picks.size() < n) {
            // 本轮剩余不够：开启新一轮，从其余人里补足
            List<Long> ids = new ArrayList<>();
            for (Map<String, Object> s : cand) ids.add(((Number) s.get("studentId")).longValue());
            jdbc.update("DELETE FROM roll_call WHERE lesson_id = :l AND student_id IN (:ids)", p("l", lessonId, "ids", ids));
            List<Map<String, Object>> rest = new ArrayList<>(cand);
            rest.removeAll(picks);
            java.util.Collections.shuffle(rest, rnd);
            picks.addAll(rest.subList(0, n - picks.size()));
        }
        for (Map<String, Object> pk : picks)
            jdbc.update("INSERT INTO roll_call(lesson_id, student_id) VALUES (:l, :s)", p("l", lessonId, "s", pk.get("studentId")));
        return picks;
    }

    /**
     * 随机点名。scope：ALL 全班出席学生；GROUP 只在 groupNo 这一组里抽 count 人；EACH 每个小组各抽 count 人。
     * 返回 picks（本次抽中的全部人）；EACH 另带 groups（按组分开）。
     */
    @Transactional
    public Map<String, Object> rollCall(Long teacherId, Long lessonId, boolean repeat, int count, String scope, Integer groupNo) {
        List<Map<String, Object>> present = presentStudents(teacherId, lessonId);
        Set<Long> called = new HashSet<>(repeat ? new ArrayList<Long>()
                : jdbc.queryForList("SELECT student_id FROM roll_call WHERE lesson_id = :l", p("l", lessonId), Long.class));
        java.security.SecureRandom rnd = new java.security.SecureRandom();
        List<Map<String, Object>> picks = new ArrayList<>();
        Map<String, Object> out = new LinkedHashMap<>();
        if ("EACH".equals(scope)) {
            java.util.TreeMap<Integer, List<Map<String, Object>>> byGroup = new java.util.TreeMap<>();
            for (Map<String, Object> s : present) if (groupOf(s) > 0) byGroup.computeIfAbsent(groupOf(s), k -> new ArrayList<>()).add(s);
            if (byGroup.isEmpty()) throw new IllegalArgumentException("出席的学生还没有分组");
            List<Map<String, Object>> groups = new ArrayList<>();
            for (Map.Entry<Integer, List<Map<String, Object>>> e : byGroup.entrySet()) {
                List<Map<String, Object>> g = draw(lessonId, e.getValue(), called, repeat, count, rnd);
                picks.addAll(g);
                Map<String, Object> gm = new LinkedHashMap<>();
                gm.put("groupNo", e.getKey());
                gm.put("picks", g);
                groups.add(gm);
            }
            out.put("groups", groups);
        } else {
            List<Map<String, Object>> cand = present;
            if ("GROUP".equals(scope)) {
                if (groupNo == null || groupNo <= 0) throw new IllegalArgumentException("请选择小组");
                cand = new ArrayList<>();
                for (Map<String, Object> s : present) if (groupOf(s) == groupNo) cand.add(s);
                if (cand.isEmpty()) throw new IllegalArgumentException("第 " + groupNo + " 组还没有出席的学生");
            }
            picks.addAll(draw(lessonId, cand, called, repeat, count, rnd));
        }
        out.putAll(new LinkedHashMap<>(picks.get(0)));
        out.put("picks", picks);
        out.put("candidates", present);
        events.toTeacher(lessonId, "ROLL_CALL_CHANGED", null);
        return out;
    }

    /** 随机抽一个小组（只在有出席学生的小组里抽），返回组号和组员。 */
    @Transactional(readOnly = true)
    public Map<String, Object> rollCallGroup(Long teacherId, Long lessonId) {
        List<Map<String, Object>> present = presentStudents(teacherId, lessonId);
        java.util.TreeMap<Integer, List<Map<String, Object>>> byGroup = new java.util.TreeMap<>();
        for (Map<String, Object> s : present) if (groupOf(s) > 0) byGroup.computeIfAbsent(groupOf(s), k -> new ArrayList<>()).add(s);
        if (byGroup.isEmpty()) throw new IllegalArgumentException("出席的学生还没有分组");
        List<Integer> nos = new ArrayList<>(byGroup.keySet());
        int g = nos.get(new java.security.SecureRandom().nextInt(nos.size()));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groupNo", g);
        out.put("members", byGroup.get(g));
        out.put("groupNos", nos);
        return out;
    }

    /** 点名面板：出席名单、缺席/请假名单（含原因）、已点记录。 */
    @Transactional(readOnly = true)
    public Map<String, Object> rollCallOverview(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("students", jdbc.queryForList("SELECT u.id AS \"studentId\", u.name, u.student_no AS \"studentNo\", "
                + "COALESCE(a.status, 'ABSENT') AS status, a.pc_name AS \"pcName\", a.leave_reason AS \"leaveReason\", COALESCE(a.group_no, 0) AS \"groupNo\" "
                + "FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id WHERE l.id = :l "
                + "ORDER BY u.student_no NULLS LAST, u.name", p("l", lessonId)));
        out.put("called", jdbc.queryForList("SELECT r.student_id AS \"studentId\", u.name, r.called_at AS \"calledAt\" FROM roll_call r "
                + "JOIN users u ON u.id = r.student_id WHERE r.lesson_id = :l ORDER BY r.id DESC", p("l", lessonId)));
        return out;
    }
}
