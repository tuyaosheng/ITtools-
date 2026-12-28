package com.ittools.interact.service;

import com.ittools.classroom.service.LessonService;
import com.ittools.classroom.service.NetGateGroupStateChanged;
import com.ittools.classroom.service.NetGateService;
import com.ittools.platform.storage.FileStorageService;
import com.ittools.platform.storage.StoredFile;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.ittools.platform.db.Sql.p;

/**
 * 分组与小组活动（原 courseingroup / coursegroupmanage / courseloadgroup / coursegroupactive / courseviewgroupfile）。
 * 学生所在组以 lesson_attendance.group_no 为准（0 = 未分组）；尚未进课的学生分组记在 lesson_group_preset，进课时生效。
 */
@Service
public class GroupService {
    private static final int MAX_GROUPS = 30;
    private static final String STUDENT_NUMBER_ORDER = " ORDER BY CASE WHEN btrim(u.student_no) ~ '^[0-9]+$' "
            + "THEN btrim(u.student_no)::numeric END NULLS LAST, NULLIF(btrim(u.student_no), '') NULLS LAST, u.name, u.id";


    private final NamedParameterJdbcTemplate jdbc;
    private final LessonService lessons;
    private final LessonEvents events;
    private final FileStorageService storage;
    private final NetGateService netGate;

    public GroupService(NamedParameterJdbcTemplate jdbc, LessonService lessons, LessonEvents events,
                        FileStorageService storage, NetGateService netGate) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.events = events;
        this.storage = storage;
        this.netGate = netGate;
    }

    // ================= 分组概览 =================

    private Map<String, Object> settings(Long lessonId) {
        return jdbc.queryForMap("SELECT group_count AS \"groupCount\", group_join_open AS \"joinOpen\", leader_vote_open AS \"voteOpen\", "
                + "group_max_size AS \"maxSize\", class_id AS \"classId\", status, group_roles AS \"roles\", group_role_open AS \"roleOpen\", "
                + "EXISTS (SELECT 1 FROM lesson_net_gate g WHERE g.lesson_id = lesson.id AND g.enabled AND g.require_group) AS \"netGateGroupActive\", "
                + "FALSE AS locked, "
                + "EXISTS (SELECT 1 FROM lesson_net_gate g WHERE g.lesson_id = lesson.id AND g.enabled "
                + "AND g.require_group AND (lesson.group_join_open OR lesson.group_role_open)) AS \"groupLockPending\" "
                + "FROM lesson WHERE id = :l", p("l", lessonId));
    }

    /**
     * 全班分组情况。includeAbsent=true（教师）时未进课学生也列出（预分组显示在组内并标记 joined=false）。
     */
    private Map<String, Object> overview(Long lessonId, boolean includeAbsent) {
        Map<String, Object> s = settings(lessonId);
        List<Map<String, Object>> students = jdbc.queryForList(
                "SELECT u.id AS \"studentId\", u.name, u.student_no AS \"studentNo\", (a.id IS NOT NULL) AS joined, a.status, "
                        + "a.pc_name AS \"pcName\", a.group_task AS task, COALESCE(a.group_no, pr.group_no, 0) AS \"groupNo\", "
                        + "(SELECT COUNT(*) FROM lesson_group_vote v WHERE v.lesson_id = l.id AND v.candidate_id = u.id) AS votes "
                        + "FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                        + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id "
                        + "LEFT JOIN lesson_group_preset pr ON pr.lesson_id = l.id AND pr.student_id = u.id "
                        + "WHERE l.id = :l" + STUDENT_NUMBER_ORDER, p("l", lessonId));
        Map<Integer, Map<String, Object>> meta = new HashMap<>();
        for (Map<String, Object> g : jdbc.queryForList("SELECT g.group_no AS \"groupNo\", g.leader_id AS \"leaderId\", g.topic, "
                + "g.result_text AS \"resultText\", g.result_file_id AS \"resultFileId\", f.file_name AS \"resultFileName\" "
                + "FROM lesson_group g LEFT JOIN lesson_group_file f ON f.id = g.result_file_id WHERE g.lesson_id = :l", p("l", lessonId))) {
            meta.put(((Number) g.get("groupNo")).intValue(), g);
        }
        int count = ((Number) s.get("groupCount")).intValue();
        for (Map<String, Object> st : students) count = Math.max(count, ((Number) st.get("groupNo")).intValue());
        List<Map<String, Object>> groups = new ArrayList<>();
        for (int g = 1; g <= count; g++) {
            Map<String, Object> m = new LinkedHashMap<>();
            Map<String, Object> mt = meta.get(g);
            m.put("groupNo", g);
            m.put("leaderId", mt == null ? null : mt.get("leaderId"));
            m.put("topic", mt == null ? null : mt.get("topic"));
            m.put("resultText", mt == null ? null : mt.get("resultText"));
            m.put("resultFileId", mt == null ? null : mt.get("resultFileId"));
            m.put("resultFileName", mt == null ? null : mt.get("resultFileName"));
            m.put("members", new ArrayList<Map<String, Object>>());
            groups.add(m);
        }
        List<Map<String, Object>> ungrouped = new ArrayList<>();
        int[] sizes = new int[count + 1];
        for (Map<String, Object> st : students) {
            int g = ((Number) st.get("groupNo")).intValue();
            sizes[g]++;
            boolean joined = Boolean.TRUE.equals(st.get("joined"));
            if (!joined && !includeAbsent) continue;
            if (g == 0) ungrouped.add(st);
            else members(groups.get(g - 1)).add(st);
        }
        int maxSize = ((Number) s.get("maxSize")).intValue();
        for (int g = 1; g <= count; g++) groups.get(g - 1).put("full", maxSize > 0 && sizes[g] >= maxSize);
        // 组名、角色、配对号（门铃1组 / 显示1组）
        Map<Integer, Map<String, Object>> info = lessons.groupInfo(lessonId);
        for (Map<String, Object> g : groups) {
            Map<String, Object> e = info.get(((Number) g.get("groupNo")).intValue());
            g.put("role", e == null ? null : e.get("role"));
            g.put("pairNo", e == null ? null : e.get("pairNo"));
            g.put("name", e == null ? null : e.get("name"));
            g.put("label", e == null ? "第" + g.get("groupNo") + "组" : e.get("label"));
        }
        for (Map<String, Object> g : groups) {
            Object leader = g.get("leaderId");
            String leaderName = null;
            for (Map<String, Object> m : members(g)) {
                if (leader != null && ((Number) leader).longValue() == ((Number) m.get("studentId")).longValue()) leaderName = (String) m.get("name");
            }
            g.put("leaderName", leaderName);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groupCount", s.get("groupCount"));
        out.put("joinOpen", s.get("joinOpen"));
        out.put("voteOpen", s.get("voteOpen"));
        out.put("maxSize", maxSize);
        out.put("locked", s.get("locked"));
        out.put("netGateGroupActive", s.get("netGateGroupActive"));
        out.put("groupLockPending", s.get("groupLockPending"));
        out.put("roles", roleList(s.get("roles")));
        out.put("roleOpen", s.get("roleOpen"));
        out.put("pairCount", pairCount(count, roleList(s.get("roles")).size()));
        out.put("groups", groups);
        out.put("ungrouped", ungrouped);
        return out;
    }

    private static List<String> roleList(Object v) {
        List<String> out = new ArrayList<>();
        if (v != null) for (String s : String.valueOf(v).split(",")) if (!s.trim().isEmpty()) out.add(s.trim());
        return out;
    }

    /** 配对号的范围：组数 ÷ 角色数（至少 1）；凑不成对多出来的组并进已有的对。 */
    private static int pairCount(int groupCount, int roleCount) {
        if (roleCount <= 0) return groupCount;
        return Math.max(1, groupCount / roleCount);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> members(Map<String, Object> group) {
        return (List<Map<String, Object>>) group.get("members");
    }

    private int groupOf(Long lessonId, Long studentId) {
        return lessons.groupNoOf(lessonId, studentId);
    }

    private Long leaderOf(Long lessonId, int groupNo) {
        List<Long> l = jdbc.queryForList("SELECT leader_id FROM lesson_group WHERE lesson_id = :l AND group_no = :g AND leader_id IS NOT NULL",
                p("l", lessonId, "g", groupNo), Long.class);
        return l.isEmpty() ? null : l.get(0);
    }

    private void ensureGroup(Long lessonId, int groupNo) {
        jdbc.update("INSERT INTO lesson_group(lesson_id, group_no) VALUES (:l, :g) ON CONFLICT DO NOTHING", p("l", lessonId, "g", groupNo));
    }

    private void changed(Long lessonId) {
        events.toClass(lessonId, "GROUPS_CHANGED", null);
    }

    private void changedAndReconcile(Long lessonId) {
        changed(lessonId);
        if (netGate != null) netGate.onGroupChanged(lessonId);
    }

    @EventListener
    public void netGateGroupStateChanged(NetGateGroupStateChanged event) {
        changed(event.getLessonId());
    }

    /** 学生离开原组时：撤销其投票、清掉其得票、如是组长则卸任。 */
    private void leaveGroup(Long lessonId, Long studentId, int oldGroup) {
        jdbc.update("DELETE FROM lesson_group_vote WHERE lesson_id = :l AND (voter_id = :s OR candidate_id = :s)", p("l", lessonId, "s", studentId));
        if (oldGroup > 0) {
            jdbc.update("UPDATE lesson_group SET leader_id = NULL WHERE lesson_id = :l AND group_no = :g AND leader_id = :s",
                    p("l", lessonId, "g", oldGroup, "s", studentId));
        }
        jdbc.update("UPDATE lesson_attendance SET group_task = NULL WHERE lesson_id = :l AND student_id = :s", p("l", lessonId, "s", studentId));
    }

    // ================= 学生：自由分组 / 组长推选 =================

    @Transactional(readOnly = true)
    public Map<String, Object> studentOverview(Long studentId, Long lessonId) {
        lessons.requireStudent(studentId, lessonId);
        Map<String, Object> o = overview(lessonId, false);
        int g = groupOf(lessonId, studentId);
        Map<String, Object> me = new HashMap<>();
        me.put("studentId", studentId);
        me.put("groupNo", g);
        me.put("joined", !jdbc.queryForList("SELECT 1 FROM lesson_attendance WHERE lesson_id = :l AND student_id = :s",
                p("l", lessonId, "s", studentId)).isEmpty());
        me.put("isLeader", g > 0 && studentId.equals(leaderOf(lessonId, g)));
        List<Long> v = jdbc.queryForList("SELECT candidate_id FROM lesson_group_vote WHERE lesson_id = :l AND voter_id = :s",
                p("l", lessonId, "s", studentId), Long.class);
        me.put("myVote", v.isEmpty() ? null : v.get(0));
        me.put("groupLabel", lessons.groupLabel(lessonId, g));
        me.put("role", lessons.roleOf(lessonId, studentId));
        o.put("me", me);
        return o;
    }

    /**
     * 学生整组选角色和配对号（如 显示 + 3 → 显示3组）：组里任何一人选了，全组都是这个角色，组员不变。
     * 同一角色同一配对号已被别的组选了就不能再选（凑不成对时让老师在分组管理里调）。
     */
    @Transactional
    public Map<String, Object> studentSetRole(Long studentId, Long lessonId, String role, Integer pairNo) {
        Map<String, Object> l = lessons.requireStudent(studentId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        jdbc.queryForList("SELECT id FROM lesson WHERE id = :l FOR UPDATE", p("l", lessonId));
        Map<String, Object> s = settings(lessonId);
        if (Boolean.TRUE.equals(s.get("locked"))) throw new IllegalArgumentException("老师已锁定分组，需要调整小组角色或配对请找老师");
        if (!Boolean.TRUE.equals(s.get("roleOpen"))) throw new IllegalArgumentException("老师还没有开放选角色");
        int g = groupOf(lessonId, studentId);
        if (g == 0) throw new IllegalArgumentException("你还没有加入小组");
        List<String> roles = roleList(s.get("roles"));
        if (role == null || role.trim().isEmpty()) {
            // 撤销本组的选择
            ensureGroup(lessonId, g);
            jdbc.update("UPDATE lesson_group SET role = NULL, pair_no = NULL, updated_at = now() WHERE lesson_id = :l AND group_no = :g", p("l", lessonId, "g", g));
            changedAndReconcile(lessonId);
            return studentOverview(studentId, lessonId);
        }
        role = role.trim();
        if (!roles.contains(role)) throw new IllegalArgumentException("没有“" + role + "”这个角色");
        int max = pairCount(((Number) s.get("groupCount")).intValue(), roles.size());
        if (pairNo == null || pairNo < 1 || pairNo > max) throw new IllegalArgumentException("配对号要在 1~" + max + " 之间");
        List<Integer> taken = jdbc.queryForList("SELECT group_no FROM lesson_group WHERE lesson_id = :l AND role = :r AND pair_no = :p AND group_no <> :g",
                p("l", lessonId, "r", role, "p", pairNo, "g", g), Integer.class);
        if (!taken.isEmpty()) {
            throw new IllegalArgumentException(role + pairNo + "组已经被" + lessons.groupLabel(lessonId, taken.get(0)) + "选了，请换一个号");
        }
        ensureGroup(lessonId, g);
        jdbc.update("UPDATE lesson_group SET role = :r, pair_no = :p, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                p("r", role, "p", pairNo, "l", lessonId, "g", g));
        changedAndReconcile(lessonId);
        return studentOverview(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> studentJoin(Long studentId, Long lessonId, int groupNo) {
        Map<String, Object> l = lessons.requireStudent(studentId, lessonId);
        if (!"ACTIVE".equals(l.get("status"))) throw new IllegalArgumentException("课堂已结束");
        // 锁住本堂课：多人同时加入同一组时逐个判断人数，不会超员
        jdbc.queryForList("SELECT id FROM lesson WHERE id = :l FOR UPDATE", p("l", lessonId));
        Map<String, Object> s = settings(lessonId);
        int count = ((Number) s.get("groupCount")).intValue();
        if (groupNo < 0 || groupNo > count) throw new IllegalArgumentException("没有第 " + groupNo + " 组");
        int old = groupOf(lessonId, studentId);
        if (old != groupNo && Boolean.TRUE.equals(s.get("locked"))) {
            throw new IllegalArgumentException("老师已锁定分组并开始开网判定，需要选组或换组请找老师");
        }
        if (!Boolean.TRUE.equals(s.get("joinOpen"))) {
            throw new IllegalArgumentException(old > 0 ? "自由选组已关闭，不能再换组" : "老师还没有开放自由选组");
        }
        int maxSize = ((Number) s.get("maxSize")).intValue();
        if (maxSize > 0 && groupNo > 0 && old != groupNo) {
            Long size = jdbc.queryForObject("SELECT COUNT(*) FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                    + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id "
                    + "LEFT JOIN lesson_group_preset pr ON pr.lesson_id = l.id AND pr.student_id = u.id "
                    + "WHERE l.id = :l AND COALESCE(a.group_no, pr.group_no, 0) = :g", p("l", lessonId, "g", groupNo), Long.class);
            if (size != null && size >= maxSize) throw new IllegalArgumentException("第 " + groupNo + " 组已满（最多 " + maxSize + " 人），请选别的组");
        }
        if (jdbc.update("UPDATE lesson_attendance SET group_no = :g WHERE lesson_id = :l AND student_id = :s",
                p("g", groupNo, "l", lessonId, "s", studentId)) == 0) {
            throw new IllegalArgumentException("请先进入课堂签到");
        }
        if (old != groupNo) leaveGroup(lessonId, studentId, old);
        changedAndReconcile(lessonId);
        return studentOverview(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> studentVote(Long studentId, Long lessonId, Long candidateId) {
        lessons.requireStudent(studentId, lessonId);
        if (!Boolean.TRUE.equals(settings(lessonId).get("voteOpen"))) throw new IllegalArgumentException("老师还没有开放组长推选");
        int g = groupOf(lessonId, studentId);
        if (g == 0) throw new IllegalArgumentException("你还没有加入小组");
        if (candidateId == null) {
            jdbc.update("DELETE FROM lesson_group_vote WHERE lesson_id = :l AND voter_id = :s", p("l", lessonId, "s", studentId));
        } else {
            if (candidateId.equals(studentId)) throw new IllegalArgumentException("不能推选自己");
            if (groupOf(lessonId, candidateId) != g) throw new IllegalArgumentException("只能推选本组同学");
            jdbc.update("INSERT INTO lesson_group_vote(lesson_id, voter_id, candidate_id) VALUES (:l, :s, :c) "
                    + "ON CONFLICT (lesson_id, voter_id) DO UPDATE SET candidate_id = EXCLUDED.candidate_id, created_at = now()",
                    p("l", lessonId, "s", studentId, "c", candidateId));
        }
        events.toTeacher(lessonId, "GROUPS_CHANGED", null);
        return studentOverview(studentId, lessonId);
    }

    // ================= 教师：分组管理 =================

    @Transactional(readOnly = true)
    public Map<String, Object> teacherOverview(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        return overview(lessonId, true);
    }

    @Transactional
    public Map<String, Object> updateSettings(Long teacherId, Long lessonId, Integer groupCount, Boolean joinOpen, Boolean voteOpen, Integer maxSize) {
        return updateSettings(teacherId, lessonId, groupCount, joinOpen, voteOpen, maxSize, null, null);
    }

    /** roles：本节课可选角色（"门铃,显示"，空串 = 清除）；roleOpen：是否让学生整组选角色和配对号。null = 不改。 */
    @Transactional
    public Map<String, Object> updateSettings(Long teacherId, Long lessonId, Integer groupCount, Boolean joinOpen, Boolean voteOpen, Integer maxSize,
                                              Object roles, Boolean roleOpen) {
        lessons.requireTeacher(teacherId, lessonId);
        if (roles != null) {
            String norm = com.ittools.classroom.service.CourseService.normalizeRoles(roles);
            jdbc.update("UPDATE lesson SET group_roles = :r WHERE id = :l", p("r", norm, "l", lessonId));
        }
        if (roleOpen != null) jdbc.update("UPDATE lesson SET group_role_open = :o WHERE id = :l", p("o", roleOpen, "l", lessonId));
        if (maxSize != null && (maxSize < 0 || maxSize > 100)) throw new IllegalArgumentException("每组上限须在 0~100 之间（0 表示不限）");
        if (groupCount != null) {
            if (groupCount < 0 || groupCount > MAX_GROUPS) throw new IllegalArgumentException("组数须在 0~" + MAX_GROUPS + " 之间");
            Integer used = jdbc.queryForObject("SELECT COALESCE(MAX(group_no), 0) FROM lesson_attendance WHERE lesson_id = :l", p("l", lessonId), Integer.class);
            if (used != null && groupCount < used) throw new IllegalArgumentException("第 " + used + " 组还有学生，请先调整后再减少组数");
        }
        jdbc.update("UPDATE lesson SET group_count = COALESCE(:c, group_count), group_join_open = COALESCE(:j, group_join_open), "
                + "leader_vote_open = COALESCE(:v, leader_vote_open), group_max_size = COALESCE(:m, group_max_size) WHERE id = :l",
                p("c", groupCount, "j", joinOpen, "v", voteOpen, "m", maxSize, "l", lessonId));
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    /** 教师把学生调到某组（0 = 移出小组）；未进课学生记为预分组。 */
    @Transactional
    public Map<String, Object> assign(Long teacherId, Long lessonId, Long studentId, int groupNo) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        if (groupNo < 0 || groupNo > MAX_GROUPS) throw new IllegalArgumentException("组号无效");
        Long inClass = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE id = :s AND class_id = :k AND role = 'STUDENT'",
                p("s", studentId, "k", l.get("classId")), Long.class);
        if (inClass == null || inClass == 0) throw new IllegalArgumentException("学生不在该班级");
        int old = groupOf(lessonId, studentId);
        if (jdbc.update("UPDATE lesson_attendance SET group_no = :g WHERE lesson_id = :l AND student_id = :s",
                p("g", groupNo, "l", lessonId, "s", studentId)) == 0) {
            jdbc.update("INSERT INTO lesson_group_preset(lesson_id, student_id, group_no) VALUES (:l, :s, :g) "
                    + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET group_no = EXCLUDED.group_no", p("l", lessonId, "s", studentId, "g", groupNo));
        }
        if (old != groupNo) leaveGroup(lessonId, studentId, old);
        if (groupNo > ((Number) settings(lessonId).get("groupCount")).intValue()) {
            jdbc.update("UPDATE lesson SET group_count = :g WHERE id = :l", p("g", groupNo, "l", lessonId));
        }
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    @Transactional
    public Map<String, Object> setLeader(Long teacherId, Long lessonId, int groupNo, Long studentId) {
        lessons.requireTeacher(teacherId, lessonId);
        if (studentId != null) {
            List<Integer> g = jdbc.queryForList("SELECT COALESCE(a.group_no, pr.group_no, 0) FROM users u "
                    + "LEFT JOIN lesson_attendance a ON a.lesson_id = :l AND a.student_id = u.id "
                    + "LEFT JOIN lesson_group_preset pr ON pr.lesson_id = :l AND pr.student_id = u.id WHERE u.id = :s",
                    p("l", lessonId, "s", studentId), Integer.class);
            if (g.isEmpty() || g.get(0) != groupNo) throw new IllegalArgumentException("组长必须是本组成员");
        }
        ensureGroup(lessonId, groupNo);
        jdbc.update("UPDATE lesson_group SET leader_id = :s, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                p("s", studentId, "l", lessonId, "g", groupNo));
        changed(lessonId);
        return overview(lessonId, true);
    }

    /** 按推选票数自动确定各组组长（原"学生推选票数最高的设为组长"）；平票取学号靠前者，无人得票的组不变。 */
    @Transactional
    public Map<String, Object> autoLeaders(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        List<Map<String, Object>> top = jdbc.queryForList(
                "SELECT DISTINCT ON (a.group_no) a.group_no AS g, v.candidate_id AS s, COUNT(*) AS n "
                        + "FROM lesson_group_vote v JOIN lesson_attendance a ON a.lesson_id = v.lesson_id AND a.student_id = v.candidate_id "
                        + "JOIN users u ON u.id = v.candidate_id WHERE v.lesson_id = :l AND a.group_no > 0 "
                        + "GROUP BY a.group_no, v.candidate_id, u.student_no ORDER BY a.group_no, COUNT(*) DESC, u.student_no", p("l", lessonId));
        for (Map<String, Object> t : top) {
            int g = ((Number) t.get("g")).intValue();
            ensureGroup(lessonId, g);
            jdbc.update("UPDATE lesson_group SET leader_id = :s, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                    p("s", t.get("s"), "l", lessonId, "g", g));
        }
        changed(lessonId);
        return overview(lessonId, true);
    }

    /** 老师设置某组的角色、配对号、组名（不受“同号已被选”限制，凑不成对时三组共用一个号）。空值 = 清除。 */
    @Transactional
    public Map<String, Object> setGroupRole(Long teacherId, Long lessonId, int groupNo, String role, Integer pairNo, String name) {
        lessons.requireTeacher(teacherId, lessonId);
        if (groupNo < 1 || groupNo > MAX_GROUPS) throw new IllegalArgumentException("组号无效");
        if (pairNo != null && pairNo < 1) throw new IllegalArgumentException("配对号从 1 开始");
        String r = role == null || role.trim().isEmpty() ? null : role.trim();
        String n = name == null || name.trim().isEmpty() ? null : name.trim();
        if (r != null && r.length() > 20) throw new IllegalArgumentException("角色名不超过 20 字");
        if (n != null && n.length() > 40) throw new IllegalArgumentException("组名不超过 40 字");
        ensureGroup(lessonId, groupNo);
        jdbc.update("UPDATE lesson_group SET role = :r, pair_no = :p, name = :n, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                p("r", r, "p", r == null ? null : pairNo, "n", n, "l", lessonId, "g", groupNo));
        if (groupNo > ((Number) settings(lessonId).get("groupCount")).intValue()) {
            jdbc.update("UPDATE lesson SET group_count = :g WHERE id = :l", p("g", groupNo, "l", lessonId));
        }
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    /**
     * 一键生成角色：组按组号依次分给各角色，每个角色 组数÷角色数 个组，配对号 1..N（如 6 组、门铃/显示 → 门铃1~3组、显示1~3组）。
     * 组数凑不成对时，多出来的组用最后一个角色，依次并进第 1、2…对（三组共用一个主题）。手改的组名会清掉。
     */
    @Transactional
    public Map<String, Object> autoRoles(Long teacherId, Long lessonId, Object rolesArg) {
        lessons.requireTeacher(teacherId, lessonId);
        if (rolesArg != null) {
            jdbc.update("UPDATE lesson SET group_roles = :r WHERE id = :l",
                    p("r", com.ittools.classroom.service.CourseService.normalizeRoles(rolesArg), "l", lessonId));
        }
        Map<String, Object> s = settings(lessonId);
        List<String> roles = roleList(s.get("roles"));
        if (roles.isEmpty()) throw new IllegalArgumentException("先填写角色，如：门铃,显示");
        int count = ((List<?>) overview(lessonId, true).get("groups")).size();
        if (count < 1) throw new IllegalArgumentException("先分好组再生成角色");
        int pairs = pairCount(count, roles.size());
        for (int i = 0; i < count; i++) {
            int g = i + 1;
            String role;
            int pair;
            if (i < pairs * roles.size()) {
                role = roles.get(i / pairs);
                pair = i % pairs + 1;
            } else {
                role = roles.get(roles.size() - 1);
                pair = (i - pairs * roles.size()) % pairs + 1;
            }
            ensureGroup(lessonId, g);
            jdbc.update("UPDATE lesson_group SET role = :r, pair_no = :p, name = NULL, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                    p("r", role, "p", pair, "l", lessonId, "g", g));
        }
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    /** 清掉本节课所有组的角色、配对号和手改的组名。 */
    @Transactional
    public Map<String, Object> clearRoles(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        jdbc.update("UPDATE lesson_group SET role = NULL, pair_no = NULL, name = NULL WHERE lesson_id = :l", p("l", lessonId));
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    /**
     * 按学号分组。连续排按指定人数切块，余下的学生单独成为最后一组。
     * 间隔排沿用均分规则。预分组在学生签到时生效。
     */
    @Transactional
    public Map<String, Object> autoByNumber(Long teacherId, Long lessonId, int size, String mode) {
        lessons.requireTeacher(teacherId, lessonId);
        if (size < 1 || size > 20) throw new IllegalArgumentException("每组人数须在 1~20 之间");
        boolean interleaved = "INTERLEAVED".equalsIgnoreCase(mode);
        jdbc.queryForList("SELECT id FROM lesson WHERE id = :l FOR UPDATE", p("l", lessonId));
        List<Map<String, Object>> students = jdbc.queryForList(
                "SELECT u.id, (a.id IS NOT NULL) AS joined FROM lesson l JOIN users u ON u.class_id = l.class_id AND u.role = 'STUDENT' AND NOT u.graduated "
                        + "LEFT JOIN lesson_attendance a ON a.lesson_id = l.id AND a.student_id = u.id "
                        + "WHERE l.id = :l" + STUDENT_NUMBER_ORDER, p("l", lessonId));
        int n = students.size();
        if (n == 0) throw new IllegalArgumentException("班里没有学生");
        int groups = interleaved ? Math.min(MAX_GROUPS, Math.max(1, n / size)) : (n + size - 1) / size;
        if (groups > MAX_GROUPS) {
            throw new IllegalArgumentException("每班最多设置 " + MAX_GROUPS + " 组，请增加每组人数");
        }
        resetGroups(lessonId);
        jdbc.update("UPDATE lesson_group SET role = NULL, pair_no = NULL, name = NULL WHERE lesson_id = :l", p("l", lessonId));
        for (int i = 0; i < n; i++) {
            int target = (interleaved ? i % groups : i / size) + 1;
            Map<String, Object> st = students.get(i);
            SqlParameterSource keys = p("g", target, "l", lessonId, "s", st.get("id"));
            if (Boolean.TRUE.equals(st.get("joined"))) {
                jdbc.update("UPDATE lesson_attendance SET group_no = :g WHERE lesson_id = :l AND student_id = :s", keys);
            } else {
                jdbc.update("INSERT INTO lesson_group_preset(lesson_id, student_id, group_no) VALUES (:l, :s, :g) "
                        + "ON CONFLICT (lesson_id, student_id) DO UPDATE SET group_no = EXCLUDED.group_no", keys);
            }
        }
        jdbc.update("UPDATE lesson SET group_count = :c, "
                + "group_max_size = CASE WHEN :interleaved THEN group_max_size ELSE :size END WHERE id = :l",
                p("c", groups, "l", lessonId, "interleaved", interleaved, "size", size));
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    /** 已进课学生随机均分到 n 个组。 */
    @Transactional
    public Map<String, Object> randomize(Long teacherId, Long lessonId, int groupCount) {
        lessons.requireTeacher(teacherId, lessonId);
        if (groupCount < 1 || groupCount > MAX_GROUPS) throw new IllegalArgumentException("组数须在 1~" + MAX_GROUPS + " 之间");
        List<Long> present = jdbc.queryForList("SELECT student_id FROM lesson_attendance WHERE lesson_id = :l AND status = 'PRESENT'",
                p("l", lessonId), Long.class);
        Collections.shuffle(present);
        resetGroups(lessonId);
        for (int i = 0; i < present.size(); i++) {
            jdbc.update("UPDATE lesson_attendance SET group_no = :g WHERE lesson_id = :l AND student_id = :s",
                    p("g", i % groupCount + 1, "l", lessonId, "s", present.get(i)));
        }
        jdbc.update("UPDATE lesson SET group_count = :c WHERE id = :l", p("c", groupCount, "l", lessonId));
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    @Transactional
    public Map<String, Object> clear(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        resetGroups(lessonId);
        changedAndReconcile(lessonId);
        return overview(lessonId, true);
    }

    private void resetGroups(Long lessonId) {
        jdbc.update("UPDATE lesson_attendance SET group_no = 0, group_task = NULL WHERE lesson_id = :l", p("l", lessonId));
        jdbc.update("DELETE FROM lesson_group_preset WHERE lesson_id = :l", p("l", lessonId));
        jdbc.update("DELETE FROM lesson_group_vote WHERE lesson_id = :l", p("l", lessonId));
        jdbc.update("UPDATE lesson_group SET leader_id = NULL WHERE lesson_id = :l", p("l", lessonId));
    }

    /** 本班以往有分组记录的课堂（原 courseloadgroup 历史课程列表）。 */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> history(Long teacherId, Long lessonId) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        return jdbc.queryForList("SELECT l.id, c.name AS \"courseName\", l.started_at AS \"startedAt\", "
                + "(SELECT COUNT(DISTINCT a.group_no) FROM lesson_attendance a WHERE a.lesson_id = l.id AND a.group_no > 0) AS \"groupCount\" "
                + "FROM lesson l JOIN course c ON c.id = l.course_id WHERE l.class_id = :k AND l.id <> :id "
                + "AND EXISTS (SELECT 1 FROM lesson_attendance a WHERE a.lesson_id = l.id AND a.group_no > 0) "
                + "ORDER BY l.started_at DESC LIMIT 30", p("k", l.get("classId"), "id", lessonId));
    }

    /** 加载历史分组：组号与组长照搬；已进课学生直接生效，未进课学生记为预分组。 */
    @Transactional
    public Map<String, Object> loadHistory(Long teacherId, Long lessonId, Long fromLessonId) {
        Map<String, Object> l = lessons.requireTeacher(teacherId, lessonId);
        Map<String, Object> from = lessons.get(fromLessonId);
        if (!l.get("classId").equals(from.get("classId"))) throw new IllegalArgumentException("只能加载本班的历史分组");
        resetGroups(lessonId);
        int max = 0;
        for (Map<String, Object> a : jdbc.queryForList("SELECT student_id, group_no FROM lesson_attendance WHERE lesson_id = :f AND group_no > 0",
                p("f", fromLessonId))) {
            int g = ((Number) a.get("group_no")).intValue();
            max = Math.max(max, g);
            if (jdbc.update("UPDATE lesson_attendance SET group_no = :g WHERE lesson_id = :l AND student_id = :s",
                    p("g", g, "l", lessonId, "s", a.get("student_id"))) == 0) {
                jdbc.update("INSERT INTO lesson_group_preset(lesson_id, student_id, group_no) VALUES (:l, :s, :g)",
                        p("l", lessonId, "s", a.get("student_id"), "g", g));
            }
        }
        // 组长、角色、配对号、组名一起照搬（上节课是门铃3组，这节课还是门铃3组）
        jdbc.update("UPDATE lesson_group SET role = NULL, pair_no = NULL, name = NULL WHERE lesson_id = :l", p("l", lessonId));
        for (Map<String, Object> g : jdbc.queryForList("SELECT group_no, leader_id, role, pair_no, name FROM lesson_group WHERE lesson_id = :f "
                + "AND (leader_id IS NOT NULL OR role IS NOT NULL OR name IS NOT NULL)", p("f", fromLessonId))) {
            int no = ((Number) g.get("group_no")).intValue();
            max = Math.max(max, no);
            ensureGroup(lessonId, no);
            jdbc.update("UPDATE lesson_group SET leader_id = :s, role = :r, pair_no = :p, name = :n WHERE lesson_id = :l AND group_no = :g",
                    p("s", g.get("leader_id"), "r", g.get("role"), "p", g.get("pair_no"), "n", g.get("name"), "l", lessonId, "g", no));
        }
        List<String> roles = jdbc.queryForList("SELECT group_roles FROM lesson WHERE id = :f AND group_roles IS NOT NULL", p("f", fromLessonId), String.class);
        if (!roles.isEmpty()) jdbc.update("UPDATE lesson SET group_roles = :r WHERE id = :l", p("r", roles.get(0), "l", lessonId));
        jdbc.update("UPDATE lesson SET group_count = GREATEST(group_count, :c) WHERE id = :l", p("c", max, "l", lessonId));
        changed(lessonId);
        return overview(lessonId, true);
    }

    // ================= 小组合作 =================

    private int requireMyGroup(Long studentId, Long lessonId) {
        lessons.requireStudent(studentId, lessonId);
        int g = groupOf(lessonId, studentId);
        if (g == 0) throw new IllegalArgumentException("你还没有加入小组");
        return g;
    }

    private void requireLeader(Long studentId, Long lessonId, int g) {
        if (!studentId.equals(leaderOf(lessonId, g))) throw new IllegalArgumentException("只有组长可以操作");
    }

    private List<Map<String, Object>> files(Long lessonId, int groupNo) {
        return jdbc.queryForList("SELECT f.id, f.title, f.intro, f.file_name AS \"fileName\", f.file_size AS \"fileSize\", "
                + "f.uploader_id AS \"uploaderId\", u.name AS \"uploaderName\", f.created_at AS \"createdAt\" "
                + "FROM lesson_group_file f JOIN users u ON u.id = f.uploader_id WHERE f.lesson_id = :l AND f.group_no = :g ORDER BY f.id DESC",
                p("l", lessonId, "g", groupNo));
    }

    /** 组员互评汇总：每位组员收到的平均星级与评价数。 */
    private Map<Long, Map<String, Object>> peerSummary(Long lessonId) {
        Map<Long, Map<String, Object>> out = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT target_id, ROUND(AVG(score), 1) AS avg, COUNT(*) AS n FROM lesson_group_peer "
                + "WHERE lesson_id = :l GROUP BY target_id", p("l", lessonId))) {
            out.put(((Number) r.get("target_id")).longValue(), r);
        }
        return out;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> myWork(Long studentId, Long lessonId) {
        lessons.requireStudent(studentId, lessonId);
        int g = groupOf(lessonId, studentId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groupNo", g);
        if (g == 0) return out;
        Map<String, Object> group = null;
        for (Map<String, Object> x : groupsOf(overview(lessonId, false))) {
            if (((Number) x.get("groupNo")).intValue() == g) group = x;
        }
        out.put("group", group);
        out.put("isLeader", studentId.equals(leaderOf(lessonId, g)));
        out.put("files", files(lessonId, g));
        Map<Long, Integer> mine = new HashMap<>();
        Map<Long, String> myComments = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT target_id, score, comment FROM lesson_group_peer WHERE lesson_id = :l AND evaluator_id = :s",
                p("l", lessonId, "s", studentId))) {
            mine.put(((Number) r.get("target_id")).longValue(), ((Number) r.get("score")).intValue());
            myComments.put(((Number) r.get("target_id")).longValue(), (String) r.get("comment"));
        }
        List<Map<String, Object>> evals = new ArrayList<>();
        for (Map<String, Object> m : members(group)) {
            Long sid = ((Number) m.get("studentId")).longValue();
            if (sid.equals(studentId)) continue;
            Map<String, Object> e = new LinkedHashMap<>();
            e.put("studentId", sid);
            e.put("name", m.get("name"));
            e.put("score", mine.get(sid));
            e.put("comment", myComments.get(sid));
            evals.add(e);
        }
        out.put("myEvaluations", evals);
        return out;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> groupsOf(Map<String, Object> overview) {
        return (List<Map<String, Object>>) overview.get("groups");
    }

    @Transactional
    public Map<String, Object> setTopic(Long studentId, Long lessonId, String topic) {
        int g = requireMyGroup(studentId, lessonId);
        requireLeader(studentId, lessonId, g);
        if (topic != null && topic.length() > 200) throw new IllegalArgumentException("主题不超过 200 字");
        ensureGroup(lessonId, g);
        jdbc.update("UPDATE lesson_group SET topic = :t, updated_at = now() WHERE lesson_id = :l AND group_no = :g", p("t", topic, "l", lessonId, "g", g));
        changed(lessonId);
        return myWork(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> setTasks(Long studentId, Long lessonId, List<Map<String, Object>> tasks) {
        int g = requireMyGroup(studentId, lessonId);
        requireLeader(studentId, lessonId, g);
        for (Map<String, Object> t : tasks) {
            Object task = t.get("task");
            String text = task == null ? null : String.valueOf(task).trim();
            if (text != null && text.length() > 200) throw new IllegalArgumentException("分工不超过 200 字");
            jdbc.update("UPDATE lesson_attendance SET group_task = :t WHERE lesson_id = :l AND student_id = :s AND group_no = :g",
                    p("t", text == null || text.isEmpty() ? null : text, "l", lessonId, "s", ((Number) t.get("studentId")).longValue(), "g", g));
        }
        changed(lessonId);
        return myWork(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> uploadFile(Long studentId, Long lessonId, MultipartFile file, String title, String intro) {
        int g = requireMyGroup(studentId, lessonId);
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请选择文件");
        StoredFile sf = storage.store(file, "group");
        jdbc.update("INSERT INTO lesson_group_file(lesson_id, group_no, uploader_id, title, intro, file_path, file_name, file_size) "
                        + "VALUES (:l, :g, :u, :t, :i, :fp, :fn, :sz)",
                p("l", lessonId, "g", g, "u", studentId, "t", title == null || title.trim().isEmpty() ? sf.getOriginalName() : title.trim(),
                        "i", intro, "fp", sf.getRelPath(), "fn", sf.getOriginalName(), "sz", sf.getSize()));
        changed(lessonId);
        return myWork(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> deleteFile(Long studentId, Long lessonId, Long fileId) {
        int g = requireMyGroup(studentId, lessonId);
        Map<String, Object> f = fileRow(fileId);
        if (!lessonId.equals(((Number) f.get("lesson_id")).longValue()) || ((Number) f.get("group_no")).intValue() != g) {
            throw new IllegalArgumentException("文件不属于你的小组");
        }
        if (!studentId.equals(((Number) f.get("uploader_id")).longValue()) && !studentId.equals(leaderOf(lessonId, g))) {
            throw new IllegalArgumentException("只能删除自己上传的文件");
        }
        jdbc.update("UPDATE lesson_group SET result_file_id = NULL WHERE result_file_id = :f", p("f", fileId));
        jdbc.update("DELETE FROM lesson_group_file WHERE id = :f", p("f", fileId));
        storage.delete((String) f.get("file_path"));
        changed(lessonId);
        return myWork(studentId, lessonId);
    }

    private Map<String, Object> fileRow(Long fileId) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT * FROM lesson_group_file WHERE id = :f", p("f", fileId));
        if (l.isEmpty()) throw new IllegalArgumentException("文件不存在");
        return l.get(0);
    }

    @Transactional
    public Map<String, Object> setResult(Long studentId, Long lessonId, String text, Long fileId) {
        int g = requireMyGroup(studentId, lessonId);
        requireLeader(studentId, lessonId, g);
        if (fileId != null) {
            Map<String, Object> f = fileRow(fileId);
            if (!lessonId.equals(((Number) f.get("lesson_id")).longValue()) || ((Number) f.get("group_no")).intValue() != g) {
                throw new IllegalArgumentException("只能选择本组的资源作为成果");
            }
        }
        ensureGroup(lessonId, g);
        jdbc.update("UPDATE lesson_group SET result_text = :t, result_file_id = :f, updated_at = now() WHERE lesson_id = :l AND group_no = :g",
                p("t", text, "f", fileId, "l", lessonId, "g", g));
        changed(lessonId);
        return myWork(studentId, lessonId);
    }

    @Transactional
    public Map<String, Object> evaluatePeer(Long studentId, Long lessonId, Long targetId, int score, String comment) {
        int g = requireMyGroup(studentId, lessonId);
        if (targetId.equals(studentId)) throw new IllegalArgumentException("不能评价自己");
        if (groupOf(lessonId, targetId) != g) throw new IllegalArgumentException("只能评价本组同学");
        if (score < 1 || score > 5) throw new IllegalArgumentException("评分为 1~5 星");
        jdbc.update("INSERT INTO lesson_group_peer(lesson_id, evaluator_id, target_id, score, comment) VALUES (:l, :e, :t, :s, :c) "
                        + "ON CONFLICT (lesson_id, evaluator_id, target_id) DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment, created_at = now()",
                p("l", lessonId, "e", studentId, "t", targetId, "s", score, "c", comment));
        events.toTeacher(lessonId, "GROUPS_CHANGED", null);
        return myWork(studentId, lessonId);
    }

    /** 下载组内文件：本组成员、本课堂教师；已设为小组成果的文件全班可下载（成果展示）。 */
    @Transactional(readOnly = true)
    public Map<String, Object> fileForDownload(Long userId, String role, Long fileId) {
        Map<String, Object> f = fileRow(fileId);
        Long lessonId = ((Number) f.get("lesson_id")).longValue();
        if ("TEACHER".equals(role)) {
            lessons.requireTeacher(userId, lessonId);
        } else {
            lessons.requireStudent(userId, lessonId);
            boolean sameGroup = groupOf(lessonId, userId) == ((Number) f.get("group_no")).intValue();
            Long asResult = jdbc.queryForObject("SELECT COUNT(*) FROM lesson_group WHERE result_file_id = :f", p("f", fileId), Long.class);
            if (!sameGroup && (asResult == null || asResult == 0)) throw new IllegalArgumentException("无权下载该文件");
        }
        return f;
    }

    // ================= 小组成果展示 =================

    private Map<Integer, Map<String, Object>> reviewSummary(Long lessonId) {
        Map<Integer, Map<String, Object>> out = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT group_no, ROUND(AVG(score), 1) AS avg, COUNT(*) AS n FROM lesson_group_review "
                + "WHERE lesson_id = :l GROUP BY group_no", p("l", lessonId))) {
            out.put(((Number) r.get("group_no")).intValue(), r);
        }
        return out;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> showcase(Long studentId, Long lessonId) {
        lessons.requireStudent(studentId, lessonId);
        int mine = groupOf(lessonId, studentId);
        Map<Integer, Map<String, Object>> my = new HashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("SELECT group_no, score, comment FROM lesson_group_review WHERE lesson_id = :l AND reviewer_id = :s",
                p("l", lessonId, "s", studentId))) {
            my.put(((Number) r.get("group_no")).intValue(), r);
        }
        Map<Integer, Map<String, Object>> sum = reviewSummary(lessonId);
        List<Map<String, Object>> groups = new ArrayList<>();
        for (Map<String, Object> g : groupsOf(overview(lessonId, false))) {
            if (members(g).isEmpty()) continue;
            int no = ((Number) g.get("groupNo")).intValue();
            Map<String, Object> r = my.get(no);
            g.put("myScore", r == null ? null : r.get("score"));
            g.put("myComment", r == null ? null : r.get("comment"));
            g.put("reviewCount", sum.containsKey(no) ? sum.get(no).get("n") : 0);
            g.put("isMine", no == mine);
            groups.add(g);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("myGroupNo", mine);
        out.put("groups", groups);
        return out;
    }

    @Transactional
    public Map<String, Object> review(Long studentId, Long lessonId, int groupNo, int score, String comment) {
        lessons.requireStudent(studentId, lessonId);
        if (groupOf(lessonId, studentId) == groupNo) throw new IllegalArgumentException("不能评价自己的小组");
        if (score < 0 || score > 100) throw new IllegalArgumentException("评分为 0~100 分");
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM lesson_attendance WHERE lesson_id = :l AND group_no = :g", p("l", lessonId, "g", groupNo), Long.class);
        if (groupNo < 1 || n == null || n == 0) throw new IllegalArgumentException("该小组不存在");
        jdbc.update("INSERT INTO lesson_group_review(lesson_id, group_no, reviewer_id, score, comment) VALUES (:l, :g, :r, :s, :c) "
                        + "ON CONFLICT (lesson_id, group_no, reviewer_id) DO UPDATE SET score = EXCLUDED.score, comment = EXCLUDED.comment, created_at = now()",
                p("l", lessonId, "g", groupNo, "r", studentId, "s", score, "c", comment));
        events.toTeacher(lessonId, "GROUPS_CHANGED", null);
        return showcase(studentId, lessonId);
    }

    /** 教师查看各组合作情况：主题、分工、资源、成果、组员互评与组间互评。 */
    @Transactional(readOnly = true)
    public Map<String, Object> teacherWork(Long teacherId, Long lessonId) {
        lessons.requireTeacher(teacherId, lessonId);
        Map<String, Object> o = overview(lessonId, false);
        Map<Long, Map<String, Object>> peers = peerSummary(lessonId);
        Map<Integer, Map<String, Object>> reviews = reviewSummary(lessonId);
        List<Map<String, Object>> groups = new ArrayList<>();
        for (Map<String, Object> g : groupsOf(o)) {
            if (members(g).isEmpty()) continue;
            int no = ((Number) g.get("groupNo")).intValue();
            for (Map<String, Object> m : members(g)) {
                Map<String, Object> ps = peers.get(((Number) m.get("studentId")).longValue());
                m.put("peerAvg", ps == null ? null : ps.get("avg"));
                m.put("peerCount", ps == null ? 0 : ps.get("n"));
            }
            g.put("files", files(lessonId, no));
            g.put("reviewAvg", reviews.containsKey(no) ? reviews.get(no).get("avg") : null);
            g.put("reviewCount", reviews.containsKey(no) ? reviews.get(no).get("n") : 0);
            g.put("reviews", jdbc.queryForList("SELECT u.name AS \"reviewerName\", r.score, r.comment FROM lesson_group_review r "
                    + "JOIN users u ON u.id = r.reviewer_id WHERE r.lesson_id = :l AND r.group_no = :g ORDER BY r.created_at", p("l", lessonId, "g", no)));
            groups.add(g);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groups", groups);
        return out;
    }
}
