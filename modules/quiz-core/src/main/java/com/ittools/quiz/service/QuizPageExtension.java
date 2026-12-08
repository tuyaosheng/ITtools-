package com.ittools.quiz.service;

import com.ittools.classroom.service.PageExtension;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.ittools.platform.db.Sql.p;

/** 课堂测验页面的考试方式、限时、是否公布答案。 */
@Component
public class QuizPageExtension implements PageExtension {
    private final NamedParameterJdbcTemplate jdbc;

    private final PaperService papers;
    private final QuestionService questions;

    public QuizPageExtension(NamedParameterJdbcTemplate jdbc, PaperService papers, QuestionService questions) {
        this.jdbc = jdbc;
        this.papers = papers;
        this.questions = questions;
    }

    @Override
    public String key() {
        return "quiz";
    }

    @Override
    public void copy(long fromPage, long toPage) {
        jdbc.update("INSERT INTO quiz_page_config(page_id, mode, time_limit, show_answer, shuffle_questions, shuffle_options) "
                + "SELECT :to, mode, time_limit, show_answer, shuffle_questions, shuffle_options FROM quiz_page_config WHERE page_id = :from", p("from", fromPage, "to", toPage));
    }

    @Override
    public Map<String, Object> export(long pageId) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT mode, time_limit AS \"timeLimit\", show_answer AS \"showAnswer\", "
                + "shuffle_questions AS \"shuffleQuestions\", shuffle_options AS \"shuffleOptions\" FROM quiz_page_config WHERE page_id = :p", p("p", pageId));
        if (l.isEmpty()) return null;
        Map<String, Object> config = l.get(0);
        List<Long> refs = jdbc.queryForList("SELECT ref_id FROM course_page WHERE id=:p AND page_type='QUIZ' "
                + "AND ref_id IS NOT NULL AND (config::jsonb->>'portablePaper') = 'true'", p("p", pageId), Long.class);
        if (!refs.isEmpty()) {
            Map<String, Object> paper = papers.get(refs.get(0));
            config.put("paper", portablePaper(paper));
        }
        return config;
    }

    @Override
    public void importInto(long pageId, long teacherId, Map<String, Object> data) {
        Object mode = data.get("mode");
        if (!Arrays.asList("CONTROL", "AUTO", "INSTANT").contains(mode)) return;
        if (data.get("paper") instanceof Map) importPaper(pageId, teacherId, (Map<?, ?>) data.get("paper"));
        Object tl = data.get("timeLimit");
        Integer limit = tl instanceof Number && ((Number) tl).intValue() > 0 ? Math.min(300, ((Number) tl).intValue()) : null;
        jdbc.update("INSERT INTO quiz_page_config(page_id, mode, time_limit, show_answer, shuffle_questions, shuffle_options) VALUES (:p, :m, :t, :s, :sq, :so)",
                p("p", pageId, "m", mode, "t", limit, "s", !Boolean.FALSE.equals(data.get("showAnswer")),
                        "sq", Boolean.TRUE.equals(data.get("shuffleQuestions")), "so", Boolean.TRUE.equals(data.get("shuffleOptions"))));
    }

    private static Map<String, Object> portablePaper(Map<String, Object> paper) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("name", paper.get("name"));
        result.put("description", paper.get("description"));
        List<Map<String, Object>> items = new ArrayList<>();
        for (Object value : (List<?>) paper.get("questions")) {
            Map<?, ?> question = (Map<?, ?>) value;
            Map<String, Object> item = new LinkedHashMap<>();
            for (String key : Arrays.asList("qtype", "stem", "options", "answer", "analysis", "score", "category")) {
                item.put(key, question.get(key));
            }
            items.add(item);
        }
        result.put("items", items);
        return result;
    }

    private void importPaper(long pageId, long teacherId, Map<?, ?> paper) {
        if (!(paper.get("name") instanceof String) || !(paper.get("items") instanceof List)) {
            throw new IllegalArgumentException("随课试卷须包含名称和题目");
        }
        List<?> entries = (List<?>) paper.get("items");
        if (entries.isEmpty() || entries.size() > 100) throw new IllegalArgumentException("随课试卷须有 1~100 道题目");
        List<Map<String, Object>> items = new ArrayList<>();
        for (Object entry : entries) {
            if (!(entry instanceof Map)) throw new IllegalArgumentException("随课试卷题目格式错误");
            Map<String, Object> body = new LinkedHashMap<>();
            Map<?, ?> item = (Map<?, ?>) entry;
            for (String key : Arrays.asList("qtype", "stem", "options", "answer", "analysis", "score", "category")) {
                body.put(key, item.get(key));
            }
            body.put("force", true);
            Map<String, Object> question = questions.save(teacherId, null, body);
            items.add(p("questionId", question.get("id"), "score", question.get("score")).getValues());
        }
        Object description = paper.get("description");
        Map<String, Object> saved = papers.save(teacherId, null, (String) paper.get("name"),
                description instanceof String ? (String) description : null, false, items);
        jdbc.update("UPDATE course_page SET ref_id = :ref WHERE id = :p AND page_type = 'QUIZ'",
                p("p", pageId, "ref", saved.get("id")));
    }
}
