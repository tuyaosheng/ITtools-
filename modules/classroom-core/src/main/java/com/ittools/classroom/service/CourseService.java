package com.ittools.classroom.service;

import com.ittools.platform.storage.FileStorageService;
import com.ittools.platform.storage.StoredFile;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static com.ittools.platform.db.Sql.p;

/**
 * 课程与课程页面（原 it_course / it_courselist；teacher/course.aspx、editcourse*.aspx）。
 */
@Service
public class CourseService {
    public static final List<String> PAGE_TYPES = Arrays.asList(
            "TEXT", "FILE", "VIDEO", "LINK", "HOMEWORK", "QUIZ", "DISCUSS", "ANSWER_FIRST", "PYTHON",
            "GROUPING", "GROUP_WORK", "GROUP_SHOW", "SURVEY", "TAKE_QUESTION", "STORYLINE", "SCRATCH", "MPYTHON", "MQTT");

    private final NamedParameterJdbcTemplate jdbc;
    private final FileStorageService storage;
    private final org.springframework.beans.factory.ObjectProvider<PageExtension> extensions;

    public CourseService(NamedParameterJdbcTemplate jdbc, FileStorageService storage,
                         org.springframework.beans.factory.ObjectProvider<PageExtension> extensions) {
        this.jdbc = jdbc;
        this.storage = storage;
        this.extensions = extensions;
    }

    /** 各子项目登记的页面扩展设置 */
    public List<PageExtension> pageExtensions() {
        return extensions.orderedStream().collect(java.util.stream.Collectors.toList());
    }

    private static final String COURSE_COLS =
            "c.id, c.name, c.category, c.description, c.shared, c.term_id AS \"termId\", "
                    + "c.default_group_count AS \"defaultGroupCount\", c.default_group_max_size AS \"defaultGroupMaxSize\", "
                    + "c.default_group_join_open AS \"defaultGroupJoinOpen\", "
                    + "t.year_name || ' ' || t.term_name AS \"termLabel\", c.teacher_id AS \"teacherId\", u.name AS \"teacherName\", "
                    + "c.created_at AS \"createdAt\", c.archived_at IS NOT NULL AS archived, c.archived_at AS \"archivedAt\", (SELECT COUNT(*) FROM course_page p WHERE p.course_id = c.id) AS \"pageCount\", "
                    + "(SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.id) AS \"lessonCount\" "
                    + "FROM course c LEFT JOIN teaching_term t ON t.id = c.term_id JOIN users u ON u.id = c.teacher_id ";

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myCourses(Long teacherId, Long termId) {
        return myCourses(teacherId, termId, false);
    }

    /** includeArchived=false 时不含已归档的课程（“我的课程”默认、开课选课程）。 */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> myCourses(Long teacherId, Long termId, boolean includeArchived) {
        MapSqlParameterSource ps = p("t", teacherId, "term", termId);
        return jdbc.queryForList("SELECT " + COURSE_COLS + "WHERE c.teacher_id = :t "
                + (termId == null ? "" : "AND c.term_id = :term ")
                + (includeArchived ? "" : "AND c.archived_at IS NULL ") + "ORDER BY c.id DESC", ps);
    }

    /** 归档 / 取消归档：只改 archived_at，课程页面、上课记录、学生提交都不动。 */
    @Transactional
    public Map<String, Object> setArchived(Long teacherId, Long id, boolean archived) {
        requireOwner(teacherId, id);
        jdbc.update("UPDATE course SET archived_at = " + (archived ? "COALESCE(archived_at, now())" : "NULL")
                + ", updated_at = now() WHERE id = :id", p("id", id));
        return get(id);
    }

    /** 其他教师共享的课程（原"共享课程"）。 */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> sharedCourses(Long teacherId) {
        return jdbc.queryForList("SELECT " + COURSE_COLS + "WHERE c.shared AND c.archived_at IS NULL AND c.teacher_id <> :t ORDER BY c.id DESC",
                p("t", teacherId));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> get(Long courseId) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT " + COURSE_COLS + "WHERE c.id = :id", p("id", courseId));
        if (l.isEmpty()) throw new IllegalArgumentException("课程不存在");
        return l.get(0);
    }

    /** 教师可读（本人或共享）。 */
    @Transactional(readOnly = true)
    public Map<String, Object> getReadable(Long teacherId, Long courseId) {
        Map<String, Object> c = get(courseId);
        if (!teacherId.equals(((Number) c.get("teacherId")).longValue()) && !Boolean.TRUE.equals(c.get("shared"))) {
            throw new IllegalArgumentException("无权查看该课程");
        }
        return c;
    }

    public void requireOwner(Long teacherId, Long courseId) {
        List<Long> l = jdbc.queryForList("SELECT teacher_id FROM course WHERE id = :id", p("id", courseId), Long.class);
        if (l.isEmpty()) throw new IllegalArgumentException("课程不存在");
        if (!l.get(0).equals(teacherId)) throw new IllegalArgumentException("只能修改自己的课程");
    }

    @Transactional
    public Map<String, Object> create(Long teacherId, String name, String category, String description, Long termId, boolean shared) {
        requireName(name);
        Long id = jdbc.queryForObject(
                "INSERT INTO course(teacher_id, term_id, name, category, description, shared) VALUES (:t, :term, :n, :cat, :d, :s) RETURNING id",
                p("t", teacherId, "term", termId, "n", name, "cat", category, "d", description, "s", shared), Long.class);
        return get(id);
    }

    @Transactional
    public Map<String, Object> update(Long teacherId, Long id, String name, String category, String description, Long termId, boolean shared) {
        requireOwner(teacherId, id);
        requireName(name);
        jdbc.update("UPDATE course SET name = :n, category = :cat, description = :d, term_id = :term, shared = :s, updated_at = now() WHERE id = :id",
                p("n", name, "cat", category, "d", description, "term", termId, "s", shared, "id", id));
        return get(id);
    }

    @Transactional
    public Map<String, Object> updateGroupDefaults(Long teacherId, Long id, int count, int maxSize, boolean joinOpen) {
        requireOwner(teacherId, id);
        validateGroupSettings(count, maxSize, joinOpen);
        jdbc.update("UPDATE course SET default_group_count = :count, default_group_max_size = :maxSize, "
                        + "default_group_join_open = :joinOpen, updated_at = now() WHERE id = :id",
                p("count", count, "maxSize", maxSize, "joinOpen", joinOpen, "id", id));
        return get(id);
    }

    static void validateGroupSettings(int count, int maxSize, boolean joinOpen) {
        if (count < 0 || count > 30) throw new IllegalArgumentException("组数须在 0~30 之间");
        if (maxSize < 0 || maxSize > 100) throw new IllegalArgumentException("每组上限须在 0~100 之间（0 表示不限）");
        if (joinOpen && count == 0) throw new IllegalArgumentException("请先设置组数，再开放选组");
    }

    @Transactional
    public void delete(Long teacherId, Long id) {
        requireOwner(teacherId, id);
        Long lessons = jdbc.queryForObject("SELECT COUNT(*) FROM lesson WHERE course_id = :id", p("id", id), Long.class);
        if (lessons != null && lessons > 0) {
            throw new IllegalArgumentException("该课程已有开课记录，不能删除（可取消共享或改名归档）");
        }
        jdbc.update("DELETE FROM course WHERE id = :id", p("id", id));
    }

    /** 复制课程（自己的或共享的）为自己的新课程，连同页面与附件引用。 */
    @Transactional
    public Map<String, Object> copy(Long teacherId, Long sourceId, Long termId) {
        Map<String, Object> src = getReadable(teacherId, sourceId);
        Long id = jdbc.queryForObject(
                "INSERT INTO course(teacher_id, term_id, name, category, description, shared, "
                        + "default_group_count, default_group_max_size, default_group_join_open) "
                        + "SELECT :t, :term, name || '（副本）', category, description, FALSE, "
                        + "default_group_count, default_group_max_size, default_group_join_open FROM course WHERE id = :src RETURNING id",
                p("t", teacherId, "term", termId != null ? termId : src.get("termId"), "src", sourceId), Long.class);
        // 逐页复制，并让各子项目复制页面的扩展设置（作品评分规则、测验方式等）
        for (Long from : jdbc.queryForList("SELECT id FROM course_page WHERE course_id = :src ORDER BY seq, id", p("src", sourceId), Long.class)) {
            Long to = jdbc.queryForObject("INSERT INTO course_page(course_id, seq, title, page_type, content, link_url, file_path, file_name, student_visible, score, ref_id, config, visible_roles) "
                            + "SELECT :id, seq, title, page_type, content, link_url, file_path, file_name, student_visible, score, "
                            + "CASE WHEN page_type IN ('QUIZ', 'PYTHON') THEN ref_id ELSE NULL END, config, visible_roles FROM course_page WHERE id = :from RETURNING id",
                    p("id", id, "from", from), Long.class);
            for (PageExtension ext : pageExtensions()) ext.copy(from, to);
        }
        // 媒体登记（任务单 {{媒体:文件名}} 引用的图片/视频）随课程一起复制；
        // 物理文件仍指向原路径共用一份，平台不会因课程删除而清理媒体文件，所以无需复制文件本体。
        jdbc.update("INSERT INTO course_media(course_id, name, file_path, size) "
                + "SELECT :id, name, file_path, size FROM course_media WHERE course_id = :src", p("id", id, "src", sourceId));
        return get(id);
    }

    // ---- 页面 ----

    private static final String PAGE_COLS =
            "id, course_id AS \"courseId\", seq, title, page_type AS \"pageType\", content, link_url AS \"linkUrl\", "
                    + "file_path AS \"filePath\", file_name AS \"fileName\", student_visible AS \"studentVisible\", score, ref_id AS \"refId\", "
                    + "visible_roles AS \"visibleRoles\" ";

    @Transactional(readOnly = true)
    public List<Map<String, Object>> pages(Long courseId) {
        return jdbc.queryForList("SELECT " + PAGE_COLS + "FROM course_page WHERE course_id = :c ORDER BY seq, id", p("c", courseId));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> page(Long pageId) {
        List<Map<String, Object>> l = jdbc.queryForList("SELECT " + PAGE_COLS + "FROM course_page WHERE id = :id", p("id", pageId));
        if (l.isEmpty()) throw new IllegalArgumentException("页面不存在");
        return l.get(0);
    }

    @Transactional
    public Map<String, Object> createPage(Long teacherId, Long courseId, Map<String, Object> f) {
        requireOwner(teacherId, courseId);
        String type = validType((String) f.get("pageType"));
        Integer seq = jdbc.queryForObject("SELECT COALESCE(MAX(seq), 0) + 1 FROM course_page WHERE course_id = :c", p("c", courseId), Integer.class);
        String config = null;
        Object preset = f.get("surveyWallPreset");
        if ("SURVEY".equals(type) && ("DANMAKU".equals(preset) || "RANK".equals(preset))) {
            config = "{\"nameMode\":\"NONE\",\"showResult\":false,\"showAnswer\":false,\"studentWall\":true,\"wallRank\":"
                    + "RANK".equals(preset) + ",\"items\":[{\"id\":\"comment\",\"qtype\":\"FILL\",\"stem\":\"写下你的一句话看法。\"}]}";
        }
        Long id = jdbc.queryForObject(
                "INSERT INTO course_page(course_id, seq, title, page_type, content, link_url, student_visible, score, ref_id, visible_roles, config) "
                        + "VALUES (:c, :seq, :title, :type, :content, :link, :vis, :score, :ref, :roles, :cfg) RETURNING id",
                pageParams(f).addValue("c", courseId).addValue("seq", seq).addValue("type", type).addValue("cfg", config), Long.class);
        return page(id);
    }

    @Transactional
    public Map<String, Object> updatePage(Long teacherId, Long pageId, Map<String, Object> f) {
        Map<String, Object> pg = page(pageId);
        requireOwner(teacherId, ((Number) pg.get("courseId")).longValue());
        String type = validType((String) f.get("pageType"));
        jdbc.update("UPDATE course_page SET title = :title, page_type = :type, content = :content, link_url = :link, "
                        + "student_visible = :vis, score = :score, ref_id = :ref, visible_roles = :roles WHERE id = :id",
                pageParams(f).addValue("type", type).addValue("id", pageId));
        return page(pageId);
    }

    @Transactional
    public void deletePage(Long teacherId, Long pageId) {
        Map<String, Object> pg = page(pageId);
        requireOwner(teacherId, ((Number) pg.get("courseId")).longValue());
        jdbc.update("DELETE FROM course_page WHERE id = :id", p("id", pageId));
    }

    /** 重排：orderedIds 为该课程全部页面 id 的新顺序。 */
    @Transactional
    public List<Map<String, Object>> reorder(Long teacherId, Long courseId, List<Long> orderedIds) {
        requireOwner(teacherId, courseId);
        int seq = 1;
        for (Long id : orderedIds) {
            jdbc.update("UPDATE course_page SET seq = :s WHERE id = :id AND course_id = :c", p("s", seq++, "id", id, "c", courseId));
        }
        return pages(courseId);
    }

    @Transactional
    public Map<String, Object> attachFile(Long teacherId, Long pageId, MultipartFile file) {
        Map<String, Object> pg = page(pageId);
        requireOwner(teacherId, ((Number) pg.get("courseId")).longValue());
        StoredFile sf = storage.store(file, "course");
        jdbc.update("UPDATE course_page SET file_path = :fp, file_name = :fn WHERE id = :id",
                p("fp", sf.getRelPath(), "fn", sf.getOriginalName(), "id", pageId));
        return page(pageId);
    }

    private MapSqlParameterSource pageParams(Map<String, Object> f) {
        String title = (String) f.get("title");
        requireName(title);
        Object vis = f.get("studentVisible");
        Object score = f.get("score");
        Object ref = f.get("refId");
        return p("title", title.trim(), "content", f.get("content"), "link", f.get("linkUrl"),
                "vis", vis == null || Boolean.TRUE.equals(vis),
                "score", score == null || "".equals(score) ? 0 : ((Number) score).intValue(),
                "ref", ref == null || "".equals(ref) ? null : ((Number) ref).longValue(),
                "roles", normalizeRoles(f.get("visibleRoles")));
    }

    /**
     * 页面可见角色：接受 "门铃,显示" 或 ["门铃","显示"]，去空白、去重；空 → null（全班都看）。
     */
    public static String normalizeRoles(Object v) {
        if (v == null) return null;
        List<String> parts = new java.util.ArrayList<>();
        if (v instanceof java.util.Collection) {
            for (Object o : (java.util.Collection<?>) v) if (o != null) parts.add(String.valueOf(o));
        } else {
            parts.addAll(Arrays.asList(String.valueOf(v).split("[,，、]")));
        }
        java.util.LinkedHashSet<String> out = new java.util.LinkedHashSet<>();
        for (String s : parts) {
            String t = s.trim();
            if (t.isEmpty()) continue;
            if (t.length() > 20) throw new IllegalArgumentException("角色名不超过 20 字：" + t);
            out.add(t);
        }
        if (out.isEmpty()) return null;
        String joined = String.join(",", out);
        if (joined.length() > 100) throw new IllegalArgumentException("可见角色太多");
        return joined;
    }

    private static String validType(String t) {
        if (t == null || !PAGE_TYPES.contains(t)) throw new IllegalArgumentException("无效的页面类型");
        return t;
    }

    private static void requireName(String n) {
        if (n == null || n.trim().isEmpty()) throw new IllegalArgumentException("名称不能为空");
    }

    // ---- 课程媒体（课程包 media/） ----

    @Transactional(readOnly = true)
    public List<Map<String, Object>> courseVideos(Long teacherId, Long courseId) {
        requireOwner(teacherId, courseId);
        return jdbc.queryForList("SELECT name, size FROM course_media WHERE course_id = :c "
                        + "AND LOWER(name) ~ '[.](mp4|webm|ogv)$' ORDER BY name", p("c", courseId));
    }

    @Transactional
    public void replaceCourseVideo(Long teacherId, Long courseId, String name, MultipartFile file) {
        requireOwner(teacherId, courseId);
        String ext = FileStorageService.extensionOf(name);
        if (!Arrays.asList("mp4", "webm", "ogv").contains(ext)) {
            throw new IllegalArgumentException("这个课程媒体不是支持替换的视频");
        }
        if (file.isEmpty() || !ext.equals(FileStorageService.extensionOf(file.getOriginalFilename()))) {
            throw new IllegalArgumentException("请选择非空的 ." + ext + " 视频");
        }
        if (mediaPath(courseId, name) == null) throw new IllegalArgumentException("课程视频不存在");
        StoredFile replacement = storage.store(file, "course");
        putMedia(courseId, name, replacement.getRelPath(), file.getSize());
    }

    @Transactional(readOnly = true)
    public String mediaPath(Long courseId, String name) {
        List<String> l = jdbc.queryForList("SELECT file_path FROM course_media WHERE course_id = :c AND name = :n",
                p("c", courseId, "n", name), String.class);
        return l.isEmpty() ? null : l.get(0);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> media(Long courseId) {
        return jdbc.queryForList("SELECT name, file_path AS \"filePath\", size FROM course_media WHERE course_id = :c ORDER BY name",
                p("c", courseId));
    }

    @Transactional
    public void putMedia(Long courseId, String name, String filePath, long size) {
        jdbc.update("INSERT INTO course_media(course_id, name, file_path, size) VALUES (:c, :n, :f, :s) "
                + "ON CONFLICT (course_id, name) DO UPDATE SET file_path = EXCLUDED.file_path, size = EXCLUDED.size",
                p("c", courseId, "n", name, "f", filePath, "s", size));
    }
}
