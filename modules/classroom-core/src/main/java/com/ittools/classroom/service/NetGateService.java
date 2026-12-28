package com.ittools.classroom.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ittools.lab.service.LabQueryService;
import com.ittools.lab.service.NetworkControlService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.ittools.platform.db.Sql.p;

/**
 * 成绩开网：支持按测验、作品页、任务单（任意组合，至少选一项即可启用）及个人/小组全员模式自动控制学生机网络。
 * - 小组模式与“自由选组 / 学生选角色”统一使用同一套控制：选组与选角色关闭时立即按组判定，开放选组时暂停按组自动放行；
 * - 取消成绩开网或下课时，将当前课堂绑定机房（电脑室）在线学生机统一改为断网（不影响其他机房）；
 * - 定时与 CTR 实际状态对账，并在交卷、作品提交/批阅、任务单提交、分组变更后立即对账并推送实时更新。
 */
@Service
public class NetGateService {
    private static final Logger log = LoggerFactory.getLogger(NetGateService.class);
    /** 作品页达标的条件：有提交、没被发回、教师分（没有则自动分）不低于要求。s 为 submission，g 为 lesson_net_gate。 */
    private static final String PROGRAM_OK = "NOT s.returned AND COALESCE(s.teacher_score, s.auto_score) >= g.homework_pass";

    private final NamedParameterJdbcTemplate jdbc;
    private final LessonService lessons;
    private final LabQueryService lab;
    private final NetworkControlService network;
    private final ApplicationEventPublisher events;
    private final ObjectMapper json;

    public NetGateService(NamedParameterJdbcTemplate jdbc, LessonService lessons, LabQueryService lab,
                          NetworkControlService network, ApplicationEventPublisher events, ObjectMapper json) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.lab = lab;
        this.network = network;
        this.events = events;
        this.json = json;
    }

    // ================= 教师：规则与名单 =================

    @Transactional(readOnly = true)
    public Map<String, Object> rule(Long lessonId) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT g.lesson_id AS \"lessonId\", g.test_id AS \"testId\", t.page_id AS \"pageId\", "
                + "t.title AS \"title\", g.pass_score AS \"passScore\", g.max_tries AS \"maxTries\", g.enabled, g.homework_pass AS \"homeworkPass\", "
                + "g.require_group AS \"requireGroup\", g.group_programs AS \"groupPrograms\", g.closed_mode AS \"closedMode\", "
                + "(l.group_join_open OR l.group_role_open) AS \"groupsOpen\", "
                + "(NOT l.group_join_open AND NOT l.group_role_open) AS \"groupsLocked\", "
                + "(g.enabled AND g.require_group AND (l.group_join_open OR l.group_role_open)) AS \"groupLockPending\" "
                + "FROM lesson_net_gate g JOIN lesson l ON l.id = g.lesson_id "
                + "LEFT JOIN quiz_test t ON t.id = g.test_id WHERE g.lesson_id = :l", p("l", lessonId));
        if (l.isEmpty()) return null;
        Map<String, Object> out = l.get(0);
        out.put("hasQuiz", out.get("testId") != null);
        out.put("pages", requiredPages(lessonId));
        return out;
    }

    /** 本堂课规则要求的页面（id、标题、类型）：作品页要达标，任务单要提交并通过检验。按课程页面顺序。 */
    private List<Map<String, Object>> requiredPages(Long lessonId) {
        return jdbc.queryForList("SELECT p.id, p.title, p.page_type AS \"pageType\", p.visible_roles AS \"visibleRoles\" FROM lesson_net_gate_page gp JOIN course_page p ON p.id = gp.page_id "
                + "WHERE gp.lesson_id = :l ORDER BY p.seq, p.id", p("l", lessonId));
    }

    @Transactional
    public void save(Long teacherId, Long lessonId, Long testId, Double passScore, int maxTries, boolean enabled,
                     List<Long> pageIds, double homeworkPass, boolean requireGroup, boolean groupPrograms,
                     boolean closeGroupJoin, String closedMode) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        if (!network.enabled()) throw new IllegalArgumentException("未启用网络控制器（管理员在“系统设置 → 网络控制器”中开启）");
        List<Long> pages = pageIds == null ? Collections.<Long>emptyList() : pageIds;
        if (testId == null && pages.isEmpty()) {
            throw new IllegalArgumentException("请至少选择一项达标条件（测验、作品或任务单）");
        }
        double effectivePassScore = 0.0;
        int effectiveMaxTries = 1;
        if (testId != null) {
            if (passScore == null) throw new IllegalArgumentException("请填写测验达标分数");
            if (passScore < 0) throw new IllegalArgumentException("达标分数不能为负");
            if (maxTries < 1 || maxTries > 20) throw new IllegalArgumentException("机会次数为 1~20 次");
            effectivePassScore = passScore;
            effectiveMaxTries = maxTries;
        }
        if (homeworkPass < 0) throw new IllegalArgumentException("作品达标分数不能为负");
        for (Long pageId : pages) {
            Object type = lessons.requirePageOfLesson(lessonId, pageId).get("pageType");
            if (!"HOMEWORK".equals(type) && !"SURVEY".equals(type)) {
                throw new IllegalArgumentException("只能选择作品提交页面或课堂调查（任务单）页面");
            }
        }
        if (requireGroup && closeGroupJoin) {
            jdbc.queryForList("SELECT id FROM lesson WHERE id = :l FOR UPDATE", p("l", lessonId));
            jdbc.update("UPDATE lesson SET group_join_open = FALSE, group_role_open = FALSE WHERE id = :l", p("l", lessonId));
        }
        String mode = "DISCONNECT".equalsIgnoreCase(closedMode) ? "DISCONNECT" : "WHITELIST";
        jdbc.update("INSERT INTO lesson_net_gate(lesson_id, test_id, pass_score, max_tries, enabled, homework_pass, require_group, group_programs, require_pair, closed_mode, groups_locked) "
                        + "VALUES (:l, CAST(:t AS BIGINT), :ps, :mt, :e, :hp, :rg, :gp, FALSE, :mode, :gl) "
                        + "ON CONFLICT (lesson_id) DO UPDATE SET test_id = EXCLUDED.test_id, pass_score = EXCLUDED.pass_score, "
                        + "max_tries = EXCLUDED.max_tries, enabled = EXCLUDED.enabled, homework_pass = EXCLUDED.homework_pass, require_group = EXCLUDED.require_group, "
                        + "group_programs = EXCLUDED.group_programs, require_pair = FALSE, closed_mode = EXCLUDED.closed_mode, "
                        + "groups_locked = EXCLUDED.groups_locked",
                p("l", lessonId, "t", testId, "ps", effectivePassScore, "mt", effectiveMaxTries, "e", enabled,
                        "hp", homeworkPass, "rg", requireGroup, "gp", requireGroup && groupPrograms,
                        "mode", mode, "gl", requireGroup && closeGroupJoin));
        jdbc.update("DELETE FROM lesson_net_gate_page WHERE lesson_id = :l", p("l", lessonId));
        for (Long pageId : pages) {
            jdbc.update("INSERT INTO lesson_net_gate_page(lesson_id, page_id) VALUES (:l, :p) ON CONFLICT DO NOTHING", p("l", lessonId, "p", pageId));
        }
        if (testId != null) {
            // 已经交过卷的学生按现有答卷计入（换测验时先清掉旧记录）
            jdbc.update("DELETE FROM lesson_net_gate_student WHERE lesson_id = :l AND NOT EXISTS "
                    + "(SELECT 1 FROM quiz_attempt a WHERE a.test_id = :t AND a.student_id = lesson_net_gate_student.student_id) "
                    + "AND extra_tries = 0 AND override IS NULL", p("l", lessonId, "t", testId));
            jdbc.update("INSERT INTO lesson_net_gate_student(lesson_id, student_id, tries, best_score, passed) "
                            + "SELECT :l, a.student_id, 1, a.score, a.score >= :ps FROM quiz_attempt a WHERE a.test_id = :t AND a.status = 'SUBMITTED' "
                            + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET tries = GREATEST(lesson_net_gate_student.tries, 1), "
                            + "best_score = GREATEST(COALESCE(lesson_net_gate_student.best_score, EXCLUDED.best_score), EXCLUDED.best_score)",
                    p("l", lessonId, "t", testId, "ps", effectivePassScore));
            // 改了达标分后重新判定谁达标
            jdbc.update("UPDATE lesson_net_gate_student SET passed = COALESCE(best_score >= :ps, FALSE) WHERE lesson_id = :l",
                    p("l", lessonId, "ps", effectivePassScore));
        } else {
            jdbc.update("DELETE FROM lesson_net_gate_student WHERE lesson_id = :l AND override IS NULL", p("l", lessonId));
            jdbc.update("UPDATE lesson_net_gate_student SET tries = 0, extra_tries = 0, best_score = NULL, passed = FALSE WHERE lesson_id = :l",
                    p("l", lessonId));
        }
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
        afterCommit(() -> {
            events.publishEvent(new NetGateGroupStateChanged(lessonId));
            if (enabled) reconcile(lessonId, null);
            else disconnectRoom(lessonId);
        });
    }

    /** 统一关闭/开放自由选组（与分组管理共用同一把选组开关）。 */
    @Transactional
    public void setGroupsLocked(Long teacherId, Long lessonId, boolean locked) {
        lessons.requireTeacher(teacherId, lessonId);
        String status = jdbc.queryForObject("SELECT status FROM lesson WHERE id = :l FOR UPDATE", p("l", lessonId), String.class);
        if (!"ACTIVE".equals(status)) throw new IllegalArgumentException("课堂已结束");
        int changed = jdbc.update("UPDATE lesson_net_gate SET groups_locked = :locked "
                        + "WHERE lesson_id = :l AND enabled AND require_group",
                p("l", lessonId, "locked", locked));
        if (changed == 0) throw new IllegalArgumentException("请先启用按小组全员开网");
        if (locked) {
            jdbc.update("UPDATE lesson SET group_join_open = FALSE, group_role_open = FALSE WHERE id = :l", p("l", lessonId));
        } else {
            jdbc.update("UPDATE lesson SET group_join_open = TRUE WHERE id = :l AND group_count > 0", p("l", lessonId));
        }
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
        afterCommit(() -> {
            events.publishEvent(new NetGateGroupStateChanged(lessonId));
            reconcile(lessonId, null);
        });
    }

    /** 取消规则：删除并立即将当前课堂电脑室在线学生机统一改为断网。 */
    @Transactional
    public void remove(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        jdbc.update("DELETE FROM lesson_net_gate WHERE lesson_id = :l", p("l", lessonId));
        jdbc.update("DELETE FROM lesson_net_gate_student WHERE lesson_id = :l", p("l", lessonId));
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
        afterCommit(() -> {
            events.publishEvent(new NetGateGroupStateChanged(lessonId));
            disconnectRoom(lessonId);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onLessonEnded(LessonEndedEvent event) {
        if (event != null && event.isDisconnectRoom()) {
            disconnectRoom(event.getLessonId());
        }
    }

    /** 名单：每人的机会、最好成绩、是否达标、网络实际状态（区分已开/白名单/已断）。 */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> students(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        Map<String, Object> g = rule(lessonId);
        if (g == null) return new ArrayList<>();
        boolean hasQuiz = Boolean.TRUE.equals(g.get("hasQuiz"));
        int maxTries = ((Number) g.get("maxTries")).intValue();
        double homeworkPass = ((Number) g.get("homeworkPass")).doubleValue();
        Map<Long, Map<Long, Map<String, Object>>> subs = requiredSubmissions(lessonId);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> pages = (List<Map<String, Object>>) g.get("pages");
        boolean requireGroup = Boolean.TRUE.equals(g.get("requireGroup"));
        boolean shared = Boolean.TRUE.equals(g.get("groupPrograms"));
        Set<String> sheets = sheetsDone(lessonId);
        Map<Long, Map<String, Object>> decided = new HashMap<>();
        Map<Integer, Set<Long>> groupOk = new HashMap<>();
        for (Map<String, Object> m : decisions(lessonId)) {
            decided.put(((Number) m.get("studentId")).longValue(), m);
            @SuppressWarnings("unchecked") Set<Long> ok = (Set<Long>) m.get("groupOk");
            groupOk.put(((Number) m.get("groupNo")).intValue(), ok);
        }
        Map<String, Map<String, Object>> st = network.enabled() ? network.statusByIp() : null;
        Map<Integer, Map<String, Object>> info = lessons.groupInfo(lessonId);
        boolean groupLockPending = Boolean.TRUE.equals(g.get("groupLockPending"));
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT u.id AS \"studentId\", u.name, u.student_no AS \"studentNo\", a.status AS attendance, a.ip_address AS ip, COALESCE(a.group_no, 0) AS \"groupNo\", "
                        + "COALESCE(s.tries, 0) AS tries, COALESCE(s.extra_tries, 0) AS \"extraTries\", s.best_score AS \"bestScore\", "
                        + "COALESCE(s.passed, FALSE) AS passed, s.override, qa.status AS \"attemptStatus\" "
                        + "FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                        + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id "
                        + "LEFT JOIN lesson_net_gate_student s ON s.lesson_id = l.id AND s.student_id = u.id "
                        + "LEFT JOIN quiz_attempt qa ON qa.test_id = CAST(:t AS BIGINT) AND qa.student_id = u.id "
                        + "WHERE l.id = :l ORDER BY u.student_no NULLS LAST, u.name", p("l", lessonId, "t", g.get("testId")));
        for (Map<String, Object> r : rows) {
            int tries = ((Number) r.get("tries")).intValue();
            int allowed = maxTries + ((Number) r.get("extraTries")).intValue();
            r.put("allowed", allowed);
            r.put("left", Math.max(0, allowed - tries));
            boolean passed = !hasQuiz || Boolean.TRUE.equals(r.get("passed"));
            String as = (String) r.get("attemptStatus");
            List<Map<String, Object>> programs = new ArrayList<>();
            boolean programsOk = true;
            boolean sheetsOk = true;
            long sid = ((Number) r.get("studentId")).longValue();
            int groupNo = ((Number) r.get("groupNo")).intValue();
            Map<Long, Map<String, Object>> mine = subs.getOrDefault(sid, new HashMap<>());
            String role = roleOfGroup(info, groupNo);
            r.put("role", role);
            r.put("groupLabel", groupNo <= 0 ? null : info.containsKey(groupNo) ? info.get(groupNo).get("label") : "第" + groupNo + "组");
            for (Map<String, Object> pg : pages) {
                long pageId = ((Number) pg.get("id")).longValue();
                Map<String, Object> one = new LinkedHashMap<>();
                one.put("pageId", pageId);
                if (!LessonService.visibleToRole(pg.get("visibleRoles"), role)) {
                    one.put("na", true);
                    one.put("ok", true);
                    programs.add(one);
                    continue;
                }
                if ("SURVEY".equals(pg.get("pageType"))) {
                    boolean ok = sheets.contains(sid + ":" + pageId);
                    one.put("ok", ok);
                    sheetsOk &= ok;
                } else {
                    Map<String, Object> sub = mine.get(pageId);
                    one.put("score", sub == null ? null : sub.get("score"));
                    one.put("returned", sub != null && Boolean.TRUE.equals(sub.get("returned")));
                    boolean ok = sub != null && !Boolean.TRUE.equals(sub.get("returned")) && sub.get("score") != null
                            && ((Number) sub.get("score")).doubleValue() >= homeworkPass;
                    one.put("ok", ok);
                    one.put("groupOk", shared && groupNo > 0 && groupOk.getOrDefault(groupNo, new HashSet<>()).contains(pageId));
                    if (!shared) programsOk &= ok;
                }
                programs.add(one);
            }
            r.put("programs", programs);
            Map<String, Object> me = decided.get(sid);
            r.put("groupMissing", me == null ? new ArrayList<>() : me.get("groupMissing"));
            boolean opened = me != null && Boolean.TRUE.equals(me.get("open"));
            String groupState = !requireGroup ? "PASS" : opened ? "PASS"
                    : groupLockPending ? "GROUP_PENDING"
                    : groupNo == 0 ? "NO_GROUP"
                    : "GROUP";
            r.put("state", passed && !sheetsOk ? "SHEET" : passed && !programsOk ? "PROGRAM" : passed ? groupState
                    : (tries >= allowed && as != null && !"IN_PROGRESS".equals(as)) ? "EXHAUSTED" : as == null ? "NOT_STARTED" : "TRYING");
            Map<String, Object> agent = st == null || r.get("ip") == null ? null : st.get((String) r.get("ip"));
            String netState = null;
            if (agent != null && Boolean.TRUE.equals(agent.get("online"))) {
                String ns = String.valueOf(agent.get("netState"));
                netState = "normal".equals(ns) ? "on" : "whitelist".equals(ns) ? "whitelist" : "off";
            }
            r.put("net", netState);
        }
        return rows;
    }

    /** 学生看本组的完成情况（“完成情况”标签）：每个组员的测验、任务单、作品还差什么。 */
    @Transactional(readOnly = true)
    public Map<String, Object> studentProgress(Long studentId, Long lessonId) {
        lessons.requireStudent(studentId, lessonId);
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> g = rule(lessonId);
        if (g == null || !Boolean.TRUE.equals(g.get("enabled"))) {
            out.put("enabled", false);
            return out;
        }
        boolean hasQuiz = Boolean.TRUE.equals(g.get("hasQuiz"));
        boolean requireGroup = Boolean.TRUE.equals(g.get("requireGroup"));
        boolean shared = Boolean.TRUE.equals(g.get("groupPrograms"));
        out.put("enabled", true);
        out.put("hasQuiz", hasQuiz);
        out.put("requireGroup", requireGroup);
        out.put("groupLockPending", g.get("groupLockPending"));
        out.put("groupPrograms", shared);
        out.put("quizTitle", g.get("title"));
        out.put("passScore", g.get("passScore"));
        Map<Long, Map<String, Object>> quiz = new HashMap<>();
        for (Map<String, Object> q : jdbc.queryForList("SELECT student_id, passed, best_score, tries FROM lesson_net_gate_student WHERE lesson_id = :l", p("l", lessonId))) {
            quiz.put(((Number) q.get("student_id")).longValue(), q);
        }
        List<Map<String, Object>> dec = decisions(lessonId);
        Map<String, Object> me = null;
        for (Map<String, Object> r : dec) if (((Number) r.get("studentId")).longValue() == studentId) me = r;
        int groupNo = lessons.groupNoOf(lessonId, studentId);
        out.put("groupNo", groupNo);
        out.put("joined", me != null);
        List<Map<String, Object>> members = new ArrayList<>();
        for (Map<String, Object> r : dec) {
            long sid = ((Number) r.get("studentId")).longValue();
            int gno = ((Number) r.get("groupNo")).intValue();
            boolean mine = sid == studentId;
            if (!mine && !(requireGroup && groupNo > 0 && gno == groupNo)) continue;
            Map<String, Object> q = quiz.get(sid);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", r.get("name"));
            m.put("me", mine);
            m.put("quizPassed", !hasQuiz || (q != null && Boolean.TRUE.equals(q.get("passed"))));
            m.put("quizScore", q == null ? null : q.get("best_score"));
            m.put("quizTried", q != null && ((Number) q.get("tries")).intValue() > 0);
            m.put("missing", r.get("missing"));
            List<Map<String, Object>> items = new ArrayList<>();
            @SuppressWarnings("unchecked") List<String> miss = (List<String>) r.get("missing");
            for (Map<String, Object> pg : requiredPages(lessonId)) {
                if (miss.contains((String) pg.get("title"))) {
                    Map<String, Object> it = new LinkedHashMap<>();
                    it.put("title", pg.get("title"));
                    it.put("type", pg.get("pageType"));
                    items.add(it);
                }
            }
            m.put("missingItems", items);
            m.put("done", r.get("done"));
            m.put("override", r.get("override"));
            members.add(m);
        }
        members.sort((a, b) -> Boolean.compare(Boolean.TRUE.equals(b.get("me")), Boolean.TRUE.equals(a.get("me"))));
        out.put("members", members);
        out.put("groupMissing", me == null ? new ArrayList<>() : me.get("groupMissing"));
        out.put("open", me != null && Boolean.TRUE.equals(me.get("open")));
        out.put("groupLabel", lessons.groupLabel(lessonId, groupNo));
        return out;
    }

    /** 本堂课出席学生的开网判定。 */
    private List<Map<String, Object>> decisions(Long lessonId) {
        List<Map<String, Object>> gs = jdbc.queryForList(
                "SELECT g.test_id, g.require_group, g.group_programs, l.group_join_open, l.group_role_open "
                        + "FROM lesson_net_gate g JOIN lesson l ON l.id = g.lesson_id WHERE g.lesson_id = :l",
                p("l", lessonId));
        if (gs.isEmpty()) return new ArrayList<>();
        boolean hasQuiz = gs.get(0).get("test_id") != null;
        boolean requireGroup = Boolean.TRUE.equals(gs.get(0).get("require_group"));
        boolean shared = requireGroup && Boolean.TRUE.equals(gs.get(0).get("group_programs"));
        boolean groupsOpen = Boolean.TRUE.equals(gs.get(0).get("group_join_open"))
                || Boolean.TRUE.equals(gs.get(0).get("group_role_open"));
        boolean groupReady = !requireGroup || !groupsOpen;
        List<Map<String, Object>> pages = requiredPages(lessonId);
        Map<Integer, Map<String, Object>> info = lessons.groupInfo(lessonId);
        Set<String> ok = sheetsDone(lessonId);
        for (Map<String, Object> s : jdbc.queryForList("SELECT s.student_id, s.page_id FROM submission s JOIN lesson_net_gate g ON g.lesson_id = s.lesson_id "
                + "JOIN lesson_net_gate_page gp ON gp.lesson_id = s.lesson_id AND gp.page_id = s.page_id WHERE s.lesson_id = :l AND " + PROGRAM_OK, p("l", lessonId))) {
            ok.add(s.get("student_id") + ":" + s.get("page_id"));
        }
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT a.student_id AS \"studentId\", u.name, a.ip_address AS ip, COALESCE(a.group_no, 0) AS \"groupNo\", "
                + "COALESCE(n.passed, FALSE) AS passed, n.override "
                + "FROM lesson_attendance a JOIN users u ON u.id = a.student_id "
                + "LEFT JOIN lesson_net_gate_student n ON n.lesson_id = a.lesson_id AND n.student_id = a.student_id "
                + "WHERE a.lesson_id = :l AND a.status = 'PRESENT'", p("l", lessonId));
        Map<Integer, Set<Long>> groupOk = new HashMap<>();
        for (Map<String, Object> r : rows) {
            int group = ((Number) r.get("groupNo")).intValue();
            Set<Long> got = groupOk.computeIfAbsent(group, k -> new HashSet<>());
            for (Map<String, Object> pg : pages) {
                if ("HOMEWORK".equals(pg.get("pageType")) && ok.contains(r.get("studentId") + ":" + pg.get("id"))) {
                    got.add(((Number) pg.get("id")).longValue());
                }
            }
        }
        Map<Integer, Boolean> groupDone = new HashMap<>();
        for (Map<String, Object> r : rows) {
            int g0 = ((Number) r.get("groupNo")).intValue();
            String role = roleOfGroup(info, g0);
            r.put("role", role);
            r.put("groupLabel", g0 <= 0 ? null : info.containsKey(g0) ? info.get(g0).get("label") : "第" + g0 + "组");
            List<String> missing = new ArrayList<>();
            for (Map<String, Object> pg : pages) {
                if (!LessonService.visibleToRole(pg.get("visibleRoles"), role)) continue;
                if (shared && "HOMEWORK".equals(pg.get("pageType"))) continue;
                if (!ok.contains(r.get("studentId") + ":" + pg.get("id"))) missing.add((String) pg.get("title"));
            }
            boolean quizPassed = !hasQuiz || Boolean.TRUE.equals(r.get("passed"));
            r.put("passed", quizPassed);
            Object ov = r.get("override");
            boolean done = ov != null ? "OPEN".equals(ov) : quizPassed && missing.isEmpty();
            r.put("missing", missing);
            r.put("done", done);
            groupDone.merge(g0, done, Boolean::logicalAnd);
        }
        Map<Integer, Boolean> groupComplete = new HashMap<>();
        for (Map<String, Object> r : rows) {
            int group = ((Number) r.get("groupNo")).intValue();
            Set<Long> got = groupOk.get(group);
            List<String> groupMissing = new ArrayList<>();
            if (shared && group > 0) {
                for (Map<String, Object> pg : pages) {
                    if (!LessonService.visibleToRole(pg.get("visibleRoles"), (String) r.get("role"))) continue;
                    if ("HOMEWORK".equals(pg.get("pageType")) && !got.contains(((Number) pg.get("id")).longValue())) {
                        groupMissing.add((String) pg.get("title"));
                    }
                }
            }
            r.put("groupOk", group > 0 ? got : new HashSet<Long>());
            r.put("groupMissing", groupMissing);
            boolean complete = group > 0 && Boolean.TRUE.equals(groupDone.get(group)) && groupMissing.isEmpty();
            r.put("groupComplete", complete);
            if (group > 0) groupComplete.merge(group, complete, Boolean::logicalAnd);
        }
        for (Map<String, Object> r : rows) {
            int group = ((Number) r.get("groupNo")).intValue();
            boolean done = Boolean.TRUE.equals(r.get("done"));
            boolean groupOkAll = Boolean.TRUE.equals(r.get("groupComplete"));
            r.put("open", r.get("override") != null ? done
                    : groupReady && done && (!requireGroup || (group > 0 && groupOkAll)));
        }
        return rows;
    }

    private static String roleOfGroup(Map<Integer, Map<String, Object>> info, int group) {
        Map<String, Object> e = group > 0 ? info.get(group) : null;
        return e == null ? null : (String) e.get("role");
    }

    /** 任务单必须完成全部题目，带参考答案的题目还要全部答对。 */
    private Set<String> sheetsDone(Long lessonId) {
        Map<Long, List<Map<String, Object>>> items = new HashMap<>();
        for (Map<String, Object> row : jdbc.queryForList("SELECT cp.id, cp.config FROM lesson_net_gate_page gp "
                + "JOIN course_page cp ON cp.id = gp.page_id WHERE gp.lesson_id = :l AND cp.page_type = 'SURVEY'",
                p("l", lessonId))) {
            items.put(((Number) row.get("id")).longValue(), surveyItems((String) row.get("config")));
        }
        if (items.isEmpty()) return new HashSet<>();
        Map<Long, Map<Long, Map<String, Object>>> answers = new HashMap<>();
        for (Map<String, Object> row : jdbc.queryForList("SELECT a.student_id, a.page_id, a.item_id, a.answer FROM survey_answer a "
                + "JOIN lesson_net_gate_page gp ON gp.lesson_id = a.lesson_id AND gp.page_id = a.page_id WHERE a.lesson_id = :l", p("l", lessonId))) {
            long pageId = ((Number) row.get("page_id")).longValue();
            long studentId = ((Number) row.get("student_id")).longValue();
            answers.computeIfAbsent(pageId, k -> new HashMap<>()).computeIfAbsent(studentId, k -> new HashMap<>())
                    .put((String) row.get("item_id"), surveyValue((String) row.get("answer")));
        }
        Set<String> done = new HashSet<>();
        for (Map.Entry<Long, List<Map<String, Object>>> page : items.entrySet()) {
            if (page.getValue().isEmpty()) continue;
            for (Map.Entry<Long, Map<String, Object>> student : answers.getOrDefault(page.getKey(), Collections.emptyMap()).entrySet()) {
                Map<String, Object> given = student.getValue();
                boolean passed = page.getValue().stream().allMatch(item -> {
                    Object answer = given.get(String.valueOf(item.get("id")));
                    return answer != null && !Boolean.FALSE.equals(SurveyAnswerGrade.judgeAnswer(item, answer));
                });
                if (passed) done.add(student.getKey() + ":" + page.getKey());
            }
        }
        return done;
    }

    private List<Map<String, Object>> surveyItems(String config) {
        if (config == null) return Collections.emptyList();
        try {
            JsonNode items = json.readTree(config).path("items");
            return items.isArray() ? json.convertValue(items, new TypeReference<List<Map<String, Object>>>() {})
                    : Collections.emptyList();
        } catch (IOException e) {
            return Collections.emptyList();
        }
    }

    private Object surveyValue(String value) {
        try {
            return json.readValue(value, Object.class);
        } catch (IOException e) {
            return value;
        }
    }

    /** 提交或订正任务单后，立即按最新作答重新计算开网状态。 */
    public void onSheetSubmitted(Long lessonId, Long pageId, Long studentId) {
        boolean required = Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM lesson_net_gate_page gp "
                + "JOIN lesson_net_gate g ON g.lesson_id = gp.lesson_id WHERE gp.lesson_id=:l AND gp.page_id=:p AND g.enabled)",
                p("l", lessonId, "p", pageId), Boolean.class));
        if (required) {
            events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", studentId));
            afterCommit(() -> reconcile(lessonId, studentId));
        }
    }

    /** 作品提交、批阅、发回、重算后，立即按最新得分重新计算开网状态。 */
    public void onHomeworkChanged(Long lessonId, Long pageId, Long studentId) {
        if (lessonId == null || pageId == null) return;
        boolean required = Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM lesson_net_gate_page gp "
                + "JOIN lesson_net_gate g ON g.lesson_id = gp.lesson_id WHERE gp.lesson_id=:l AND gp.page_id=:p AND g.enabled)",
                p("l", lessonId, "p", pageId), Boolean.class));
        if (required) {
            events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", studentId));
            afterCommit(() -> reconcile(lessonId, studentId));
        }
    }

    /** 分组变更或自由选组开关切换后，立即重算按组开网状态。 */
    public void onGroupChanged(Long lessonId) {
        if (lessonId == null) return;
        boolean enabled = Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM lesson_net_gate WHERE lesson_id = :l AND enabled AND require_group)",
                p("l", lessonId), Boolean.class));
        if (enabled) {
            events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", null));
            afterCommit(() -> reconcile(lessonId, null));
        }
    }

    /** 学生 → 作品页 → 该页的提交（得分、是否被发回）。 */
    private Map<Long, Map<Long, Map<String, Object>>> requiredSubmissions(Long lessonId) {
        Map<Long, Map<Long, Map<String, Object>>> out = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT s.student_id, s.page_id, COALESCE(s.teacher_score, s.auto_score) AS score, s.returned "
                + "FROM submission s JOIN lesson_net_gate_page gp ON gp.lesson_id = s.lesson_id AND gp.page_id = s.page_id WHERE s.lesson_id = :l", p("l", lessonId))) {
            out.computeIfAbsent(((Number) r.get("student_id")).longValue(), k -> new HashMap<>()).put(((Number) r.get("page_id")).longValue(), r);
        }
        return out;
    }

    /** 给学生增加测验机会（仅加次数，不改动其手动放行/手动断网状态）。 */
    @Transactional
    public void grantTry(Long teacherId, Long lessonId, Long studentId, int n) {
        lessons.requireTeacher(teacherId, lessonId);
        Map<String, Object> r = rule(lessonId);
        if (r == null) throw new IllegalArgumentException("还没有设置成绩开网规则");
        if (r.get("testId") == null) throw new IllegalArgumentException("当前规则未设置测验，无需加机会");
        if (n < 1 || n > 10) throw new IllegalArgumentException("一次加 1~10 次机会");
        jdbc.update("INSERT INTO lesson_net_gate_student(lesson_id, student_id, extra_tries) VALUES (:l, :s, :n) "
                        + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET extra_tries = lesson_net_gate_student.extra_tries + :n",
                p("l", lessonId, "s", studentId, "n", n));
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", studentId));
    }

    /** 手动放行（OPEN）/ 手动断网（CUT）/ 恢复按成绩（null）。 */
    @Transactional
    public void setOverride(Long teacherId, Long lessonId, Long studentId, String mode) {
        lessons.requireTeacher(teacherId, lessonId);
        if (mode != null && !"OPEN".equals(mode) && !"CUT".equals(mode)) throw new IllegalArgumentException("无效操作");
        if (rule(lessonId) == null) throw new IllegalArgumentException("还没有设置成绩开网规则");
        jdbc.update("INSERT INTO lesson_net_gate_student(lesson_id, student_id, override) VALUES (:l, :s, :o) "
                        + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET override = EXCLUDED.override",
                p("l", lessonId, "s", studentId, "o", mode));
        events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", studentId));
        events.publishEvent(LessonRealtimeEvent.toTeacher(lessonId, "NETWORK_CHANGED", null));
        afterCommit(() -> reconcile(lessonId, studentId));
    }

    /** 座位图批量开网 / 断网时同步成手动状态，免得被对账改回去。 */
    @Transactional
    public void onManualBatch(Long lessonId, List<String> ips, boolean on) {
        if (rule(lessonId) == null || ips == null || ips.isEmpty()) return;
        List<Long> sids = jdbc.queryForList("SELECT student_id FROM lesson_attendance WHERE lesson_id = :l AND ip_address IN (:ips)",
                p("l", lessonId, "ips", ips), Long.class);
        for (Long sid : sids) {
            jdbc.update("INSERT INTO lesson_net_gate_student(lesson_id, student_id, override) VALUES (:l, :s, :o) "
                            + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET override = EXCLUDED.override",
                    p("l", lessonId, "s", sid, "o", on ? "OPEN" : "CUT"));
        }
    }

    /** 座位图批量“恢复按成绩”：清除选中机位上学生的手动干预并立即对账。 */
    @Transactional
    public int clearOverridesByIps(Long lessonId, List<String> ips) {
        if (rule(lessonId) == null || ips == null || ips.isEmpty()) return 0;
        List<Long> sids = jdbc.queryForList("SELECT student_id FROM lesson_attendance WHERE lesson_id = :l AND ip_address IN (:ips)",
                p("l", lessonId, "ips", ips), Long.class);
        if (sids.isEmpty()) return 0;
        int n = jdbc.update("UPDATE lesson_net_gate_student SET override = NULL WHERE lesson_id = :l AND student_id IN (:sids)",
                p("l", lessonId, "sids", sids));
        afterCommit(() -> reconcile(lessonId, null));
        return n;
    }

    // ================= 学生 / 测验侧 =================

    /** 学生在该测验上的机会信息；该测验没有启用的成绩开网规则时返回 null。 */
    @Transactional(readOnly = true)
    public Map<String, Object> studentInfo(Long studentId, Long testId) {
        List<Map<String, Object>> g = jdbc.queryForList(
                "SELECT g.lesson_id, g.pass_score, g.max_tries, g.require_group, g.group_programs, "
                        + "(l.group_join_open OR l.group_role_open) AS groups_open "
                        + "FROM lesson_net_gate g JOIN lesson l ON l.id = g.lesson_id WHERE g.test_id = :t AND g.enabled",
                p("t", testId));
        if (g.isEmpty()) return null;
        Long lessonId = ((Number) g.get(0).get("lesson_id")).longValue();
        List<Map<String, Object>> s = jdbc.queryForList("SELECT tries, extra_tries, best_score, passed FROM lesson_net_gate_student WHERE lesson_id = :l AND student_id = :s",
                p("l", lessonId, "s", studentId));
        int tries = s.isEmpty() ? 0 : ((Number) s.get(0).get("tries")).intValue();
        int allowed = ((Number) g.get(0).get("max_tries")).intValue() + (s.isEmpty() ? 0 : ((Number) s.get(0).get("extra_tries")).intValue());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("passScore", g.get(0).get("pass_score"));
        out.put("allowed", allowed);
        out.put("tries", tries);
        out.put("left", Math.max(0, allowed - tries));
        out.put("bestScore", s.isEmpty() ? null : s.get(0).get("best_score"));
        out.put("passed", !s.isEmpty() && Boolean.TRUE.equals(s.get(0).get("passed")));
        boolean requireGroup = Boolean.TRUE.equals(g.get(0).get("require_group"));
        boolean groupsOpen = Boolean.TRUE.equals(g.get(0).get("groups_open"));
        out.put("requireGroup", requireGroup);
        out.put("groupLockPending", requireGroup && groupsOpen);
        out.put("groupPrograms", requireGroup && Boolean.TRUE.equals(g.get(0).get("group_programs")));
        List<Map<String, Object>> rows = decisions(lessonId);
        Map<String, Object> me = null;
        for (Map<String, Object> r : rows) if (studentId.equals(((Number) r.get("studentId")).longValue())) me = r;
        out.put("open", me != null && Boolean.TRUE.equals(me.get("open")));
        out.put("missingPrograms", me != null ? me.get("missing") : jdbc.queryForList("SELECT p.title FROM lesson_net_gate_page gp "
                + "JOIN course_page p ON p.id = gp.page_id WHERE gp.lesson_id = :l ORDER BY p.seq, p.id", p("l", lessonId), String.class));
        if (requireGroup) putGroupProgress(out, rows, me);
        return out;
    }

    private void putGroupProgress(Map<String, Object> out, List<Map<String, Object>> rows, Map<String, Object> me) {
        int group = me == null ? 0 : ((Number) me.get("groupNo")).intValue();
        out.put("groupNo", group);
        out.put("groupMissing", me == null ? new ArrayList<>() : me.get("groupMissing"));
        List<Map<String, Object>> waiting = new ArrayList<>();
        if (group > 0) {
            for (Map<String, Object> r : rows) {
                if (r == me || ((Number) r.get("groupNo")).intValue() != group || Boolean.TRUE.equals(r.get("done"))) continue;
                List<String> missing = new ArrayList<>();
                if (!Boolean.TRUE.equals(r.get("passed"))) missing.add("测验");
                @SuppressWarnings("unchecked") List<String> rest = (List<String>) r.get("missing");
                missing.addAll(rest);
                Map<String, Object> w = new LinkedHashMap<>();
                w.put("name", r.get("name"));
                w.put("missing", missing);
                waiting.add(w);
            }
        }
        out.put("waiting", waiting);
    }

    /** 学生交卷 / 教师改分后调用：countTry=true 记一次机会，达标则标记并开网。 */
    @Transactional
    public void onScored(Long testId, Long studentId, double score, boolean countTry) {
        List<Map<String, Object>> gs = jdbc.queryForList("SELECT lesson_id, pass_score FROM lesson_net_gate WHERE test_id = :t AND enabled", p("t", testId));
        for (Map<String, Object> g : gs) {
            Long lessonId = ((Number) g.get("lesson_id")).longValue();
            boolean pass = score >= ((Number) g.get("pass_score")).doubleValue();
            jdbc.update("INSERT INTO lesson_net_gate_student(lesson_id, student_id, tries, best_score, passed) VALUES (:l, :s, :n, :sc, :ps) "
                            + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET tries = lesson_net_gate_student.tries + :n, "
                            + "best_score = GREATEST(COALESCE(lesson_net_gate_student.best_score, EXCLUDED.best_score), EXCLUDED.best_score), "
                            + "passed = lesson_net_gate_student.passed OR EXCLUDED.passed, "
                            + "override = CASE WHEN EXCLUDED.passed AND lesson_net_gate_student.override = 'CUT' THEN NULL ELSE lesson_net_gate_student.override END",
                    p("l", lessonId, "s", studentId, "n", countTry ? 1 : 0, "sc", score, "ps", pass));
            events.publishEvent(LessonRealtimeEvent.toClass(lessonId, "NET_GATE_CHANGED", studentId));
            afterCommit(() -> reconcile(lessonId, studentId));
        }
    }

    // ================= 对账与全室断网 =================

    @Scheduled(fixedDelay = 5000, initialDelay = 15000)
    public void reconcileAll() {
        try {
            if (!network.enabled()) return;
            for (Map<String, Object> g : jdbc.queryForList("SELECT g.lesson_id, l.status FROM lesson_net_gate g JOIN lesson l ON l.id = g.lesson_id WHERE g.enabled", p())) {
                Long lessonId = ((Number) g.get("lesson_id")).longValue();
                if ("ACTIVE".equals(g.get("status"))) {
                    reconcile(lessonId, null);
                } else {
                    // 兜底停用（正常情况下 LessonService.endInternal 已同步停用并按需断开机房网络）
                    jdbc.update("UPDATE lesson_net_gate SET enabled = FALSE, disabled_by_end = TRUE WHERE lesson_id = :l", p("l", lessonId));
                }
            }
        } catch (RuntimeException e) {
            log.debug("成绩开网对账失败：{}", e.getMessage());
        }
    }

    private void reconcile(Long lessonId, Long onlyStudent) {
        try {
            Map<String, Map<String, Object>> st = network.enabled() ? network.statusByIp() : null;
            if (st == null) return;
            boolean requireGroup = !jdbc.queryForList("SELECT 1 FROM lesson_net_gate WHERE lesson_id = :l AND require_group", p("l", lessonId)).isEmpty();
            List<String> cm = jdbc.queryForList("SELECT closed_mode FROM lesson_net_gate WHERE lesson_id = :l", p("l", lessonId), String.class);
            boolean whitelist = cm.isEmpty() || "WHITELIST".equals(cm.get(0));
            for (Map<String, Object> r : decisions(lessonId)) {
                if (r.get("ip") == null || (onlyStudent != null && !requireGroup && !onlyStudent.equals(((Number) r.get("studentId")).longValue()))) continue;
                apply(st, (String) r.get("ip"), Boolean.TRUE.equals(r.get("open")), whitelist && !"CUT".equals(r.get("override")));
            }
        } catch (RuntimeException e) {
            log.debug("成绩开网对账失败（课堂 {}）：{}", lessonId, e.getMessage());
        }
    }

    /** 将当前课堂绑定电脑室（机房）所有在线学生机统一改为断网，不影响其他机房。 */
    public void disconnectRoom(Long lessonId) {
        try {
            if (!network.enabled() || lessonId == null) return;
            Map<String, Map<String, Object>> st = network.statusByIp();
            if (st == null) return;
            List<Long> cls = jdbc.queryForList("SELECT class_id FROM lesson WHERE id = :l", p("l", lessonId), Long.class);
            Set<String> targetIps = cls.isEmpty() ? Collections.<String>emptySet() : lab.roomIpsForClass(cls.get(0));
            if (targetIps.isEmpty()) {
                // 班级未绑定机房模型时，退回到本堂课已签到的学生机 IP
                targetIps = new HashSet<>(jdbc.queryForList(
                        "SELECT ip_address FROM lesson_attendance WHERE lesson_id = :l AND status = 'PRESENT' AND ip_address IS NOT NULL",
                        p("l", lessonId), String.class));
            }
            List<String> onlineIps = new ArrayList<>();
            for (String ip : targetIps) {
                Map<String, Object> agent = st.get(ip);
                if (agent != null && Boolean.TRUE.equals(agent.get("online"))) {
                    onlineIps.add(ip);
                }
            }
            if (!onlineIps.isEmpty()) {
                network.setIps(onlineIps, false);
                events.publishEvent(LessonRealtimeEvent.toTeacher(lessonId, "NETWORK_CHANGED", null));
            }
        } catch (RuntimeException e) {
            log.debug("断开电脑室网络失败（课堂 {}）：{}", lessonId, e.getMessage());
        }
    }

    /**
     * 只在电脑在线且实际状态与期望不同时下发指令（CTR 的 normal = 网络正常）。
     * 没达标时：whitelist = true 走白名单（CTR 白名单为空或没有这个接口时退回断网），否则断网。
     */
    private void apply(Map<String, Map<String, Object>> st, String ip, boolean wantOpen, boolean whitelist) {
        Map<String, Object> agent = st.get(ip);
        if (agent == null || !Boolean.TRUE.equals(agent.get("online"))) return;
        String cur = String.valueOf(agent.get("netState"));
        boolean open = "normal".equals(cur);
        try {
            if (wantOpen) {
                if (!open) network.setIp(ip, true);
            } else if (whitelist) {
                if ("whitelist".equals(cur)) return;
                try {
                    network.setIpWhitelist(ip);
                } catch (IllegalArgumentException e) {
                    log.warn("白名单模式失败，{} 改为断网：{}", ip, e.getMessage());
                    if (open) network.setIp(ip, false);
                }
            } else if (open || "whitelist".equals(cur)) {
                network.setIp(ip, false);
            }
        } catch (RuntimeException e) {
            log.debug("{} {} 失败：{}", wantOpen ? "开网" : "断网", ip, e.getMessage());
        }
    }

    private static void afterCommit(Runnable r) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    r.run();
                }
            });
        } else {
            r.run();
        }
    }
}
