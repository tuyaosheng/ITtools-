package com.ittools.classroom.web;

import com.ittools.classroom.service.ClassBindingService;
import com.ittools.classroom.service.CourseService;
import com.ittools.classroom.service.LessonService;
import com.ittools.classroom.service.TeacherToolsService;
import com.ittools.classroom.service.TermService;
import com.ittools.platform.security.CurrentUser;
import com.ittools.platform.web.ApiResponse;
import com.ittools.platform.web.Body;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** 教师端：课程、页面、开课、课堂控制台、我的班级、课表。 */
@RestController
@RequestMapping("/api/teacher")
public class TeacherClassroomController {
    private final CourseService courses;
    private final LessonService lessons;
    private final TermService terms;
    private final ClassBindingService bindings;
    private final TeacherToolsService tools;
    private final com.ittools.platform.service.LoginLogService loginLogService;
    private final com.ittools.classroom.service.EmergencyToolsService emergency;
    private final com.ittools.platform.service.ProfileService profiles;
    private final com.ittools.classroom.service.LessonNetworkService lessonNet;
    private final com.ittools.platform.security.SessionTracker sessions;

    public TeacherClassroomController(CourseService courses, LessonService lessons, TermService terms,
                                      ClassBindingService bindings, TeacherToolsService tools,
                                      com.ittools.platform.service.LoginLogService loginLogService,
                                      com.ittools.classroom.service.EmergencyToolsService emergency,
                                      com.ittools.platform.service.ProfileService profiles,
                                      com.ittools.classroom.service.LessonNetworkService lessonNet,
                                      com.ittools.platform.security.SessionTracker sessions) {
        this.sessions = sessions;
        this.profiles = profiles;
        this.lessonNet = lessonNet;
        this.loginLogService = loginLogService;
        this.emergency = emergency;
        this.courses = courses;
        this.lessons = lessons;
        this.terms = terms;
        this.bindings = bindings;
        this.tools = tools;
    }

    @GetMapping("/terms")
    public ApiResponse<List<Map<String, Object>>> terms() {
        return ApiResponse.ok(terms.list());
    }

    @GetMapping("/courses/{id}/videos")
    public ApiResponse<List<Map<String, Object>>> courseVideos(@PathVariable Long id) {
        return ApiResponse.ok(courses.courseVideos(CurrentUser.id(), id));
    }

    @PostMapping("/courses/{id}/videos/replace")
    public ApiResponse<Void> replaceCourseVideo(@PathVariable Long id, @RequestParam String name,
                                               @RequestParam MultipartFile file) {
        courses.replaceCourseVideo(CurrentUser.id(), id, name, file);
        return ApiResponse.ok(null);
    }

    /** 学生登入记录（原 stulog）：from/to 为 yyyy-MM-dd，含首尾两天。 */
    @GetMapping("/login-logs")
    public ApiResponse<java.util.List<Map<String, Object>>> loginLogs(@RequestParam Long classId, @RequestParam String from, @RequestParam String to) {
        if (!bindings.teacherCanUseClass(CurrentUser.id(), classId)) throw new IllegalArgumentException("无权查看该班级");
        java.time.ZoneId zone = java.time.ZoneId.systemDefault();
        java.time.OffsetDateTime f = java.time.LocalDate.parse(from).atStartOfDay(zone).toOffsetDateTime();
        java.time.OffsetDateTime t = java.time.LocalDate.parse(to).plusDays(1).atStartOfDay(zone).toOffsetDateTime();
        if (t.isBefore(f)) throw new IllegalArgumentException("结束日期不能早于开始日期");
        return ApiResponse.ok(loginLogService.classLogs(classId, f, t));
    }

    @GetMapping("/classes")
    public ApiResponse<List<Map<String, Object>>> classes() {
        return ApiResponse.ok(bindings.classesForTeacher(CurrentUser.id()));
    }

    // ---- 课程 ----
    @GetMapping("/courses")
    public ApiResponse<List<Map<String, Object>>> courses(@RequestParam(required = false) Long termId,
                                                          @RequestParam(defaultValue = "false") boolean includeArchived) {
        return ApiResponse.ok(courses.myCourses(CurrentUser.id(), termId, includeArchived));
    }

    /** 归档 / 取消归档课程：body {archived: true|false}。 */
    @PostMapping("/courses/{id}/archive")
    public ApiResponse<Map<String, Object>> archiveCourse(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(courses.setArchived(CurrentUser.id(), id, Body.of(body).bool("archived", true)));
    }

    @GetMapping("/courses/shared")
    public ApiResponse<List<Map<String, Object>>> shared() {
        return ApiResponse.ok(courses.sharedCourses(CurrentUser.id()));
    }

    @GetMapping("/courses/{id}")
    public ApiResponse<Map<String, Object>> course(@PathVariable Long id) {
        Map<String, Object> c = new HashMap<>(courses.getReadable(CurrentUser.id(), id));
        c.put("pages", courses.pages(id));
        return ApiResponse.ok(c);
    }

    @PostMapping("/courses")
    public ApiResponse<Map<String, Object>> createCourse(@RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(courses.create(CurrentUser.id(), b.reqStr("name", "课程名称"), b.str("category"),
                b.str("description"), b.lng("termId"), b.bool("shared", false)));
    }

    @PutMapping("/courses/{id}")
    public ApiResponse<Map<String, Object>> updateCourse(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(courses.update(CurrentUser.id(), id, b.reqStr("name", "课程名称"), b.str("category"),
                b.str("description"), b.lng("termId"), b.bool("shared", false)));
    }

    @DeleteMapping("/courses/{id}")
    public ApiResponse<Void> deleteCourse(@PathVariable Long id) {
        courses.delete(CurrentUser.id(), id);
        return ApiResponse.ok(null);
    }

    @PutMapping("/courses/{id}/group-defaults")
    public ApiResponse<Map<String, Object>> updateGroupDefaults(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(courses.updateGroupDefaults(CurrentUser.id(), id,
                b.intv("groupCount", 0), b.intv("maxSize", 0), b.bool("joinOpen", false)));
    }

    @PostMapping("/courses/{id}/copy")
    public ApiResponse<Map<String, Object>> copyCourse(@PathVariable Long id, @RequestParam(required = false) Long termId) {
        return ApiResponse.ok(courses.copy(CurrentUser.id(), id, termId));
    }

    @PostMapping("/courses/{id}/pages")
    public ApiResponse<Map<String, Object>> createPage(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(courses.createPage(CurrentUser.id(), id, body));
    }

    @PutMapping("/courses/{id}/pages/order")
    public ApiResponse<List<Map<String, Object>>> reorder(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(courses.reorder(CurrentUser.id(), id, Body.of(body).longs("ids")));
    }

    @PutMapping("/pages/{pageId}")
    public ApiResponse<Map<String, Object>> updatePage(@PathVariable Long pageId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(courses.updatePage(CurrentUser.id(), pageId, body));
    }

    @DeleteMapping("/pages/{pageId}")
    public ApiResponse<Void> deletePage(@PathVariable Long pageId) {
        courses.deletePage(CurrentUser.id(), pageId);
        return ApiResponse.ok(null);
    }

    @PostMapping("/pages/{pageId}/file")
    public ApiResponse<Map<String, Object>> attach(@PathVariable Long pageId, @RequestParam("file") MultipartFile file) {
        return ApiResponse.ok(courses.attachFile(CurrentUser.id(), pageId, file));
    }

    // ---- 开课与课堂控制台 ----
    @PostMapping("/lessons")
    public ApiResponse<Map<String, Object>> start(@RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(lessons.start(CurrentUser.id(), b.reqLng("courseId", "课程"), b.reqLng("classId", "班级"),
                b.lng("groupModelId"), b.intv("groupCount"), b.intv("maxSize"),
                b.has("joinOpen") ? b.bool("joinOpen", false) : null,
                b.str("mpLayout"), b.str("coursewareLayout"), b.str("mpExtensions"),
                b.bool("mpDictionaryKeysText", true), b.bool("mpDictionaryValuesText", true)));
    }

    @GetMapping("/lessons")
    public ApiResponse<List<Map<String, Object>>> lessons(@RequestParam(required = false) String status,
                                                          @RequestParam(required = false) Long courseId) {
        return ApiResponse.ok(lessons.teacherLessons(CurrentUser.id(), status, courseId));
    }

    @GetMapping("/lessons/{id}")
    public ApiResponse<Map<String, Object>> lesson(@PathVariable Long id) {
        Map<String, Object> l = new HashMap<>(lessons.requireTeacher(CurrentUser.id(), id));
        l.put("pages", lessons.lessonPages(id));
        return ApiResponse.ok(l);
    }

    @PostMapping("/lessons/{id}/end")
    public ApiResponse<Map<String, Object>> end(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(lessons.end(CurrentUser.id(), id, b.str("summary"), b.bool("disconnectRoom", true)));
    }

    /** 重新开课：已下课的课堂还原到上课中。 */
    @PostMapping("/lessons/{id}/reopen")
    public ApiResponse<Map<String, Object>> reopen(@PathVariable Long id) {
        return ApiResponse.ok(lessons.reopen(CurrentUser.id(), id));
    }

    @PutMapping("/lessons/{id}/pages/{pageId}")
    public ApiResponse<Void> setPageOpen(@PathVariable Long id, @PathVariable Long pageId, @RequestBody Map<String, Object> body) {
        lessons.setPageOpen(CurrentUser.id(), id, pageId, Body.of(body).bool("open", true));
        return ApiResponse.ok(null);
    }

    /** 开关本堂课的互动功能：body 如 {"HELP": false, "FORUM": true}。 */
    @PutMapping("/lessons/{id}/features")
    public ApiResponse<Map<String, Object>> setFeatures(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Map<String, Boolean> enabled = new HashMap<>();
        for (Map.Entry<String, Object> e : body.entrySet()) enabled.put(e.getKey(), Boolean.valueOf(String.valueOf(e.getValue())));
        return ApiResponse.ok(lessons.setFeatures(CurrentUser.id(), id, enabled));
    }

    /** 这堂课图形化编程默认运行方式：body {"mode": "HARDWARE" | "SIM" | ""}，空 = 跟系统设置。 */
    @PutMapping("/lessons/{id}/mp-run-mode")
    public ApiResponse<Map<String, Object>> setMpRunMode(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Object m = body.get("mode");
        return ApiResponse.ok(lessons.setMpRunMode(CurrentUser.id(), id, m == null ? null : String.valueOf(m)));
    }

    @PutMapping("/lessons/{id}/mp-dictionary-input")
    public ApiResponse<Map<String, Object>> setDictionaryInput(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(lessons.setDictionaryInput(CurrentUser.id(), id,
                b.bool("mpDictionaryKeysText", true), b.bool("mpDictionaryValuesText", true)));
    }

    /** 撤销课堂（原 coursemanage“撤销”）：清除本堂课全部学习记录。 */
    @DeleteMapping("/lessons/{id}")
    public ApiResponse<Void> revokeLesson(@PathVariable Long id) {
        emergency.revokeLesson(CurrentUser.id(), id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/lessons/{id}/attendance")
    public ApiResponse<List<Map<String, Object>>> attendance(@PathVariable Long id) {
        lessons.requireTeacher(CurrentUser.id(), id);
        return ApiResponse.ok(lessons.attendance(id));
    }

    @PutMapping("/lessons/{id}/attendance/{studentId}")
    public ApiResponse<Void> updateAttendance(@PathVariable Long id, @PathVariable Long studentId,
                                              @RequestBody Map<String, Object> body) {
        lessons.updateAttendance(CurrentUser.id(), id, studentId, body);
        return ApiResponse.ok(null);
    }

    @PutMapping("/lessons/{id}/attendance/{studentId}/participation/{requestId}")
    public ApiResponse<Map<String, Object>> recordParticipation(@PathVariable Long id, @PathVariable Long studentId,
                                                               @PathVariable UUID requestId, @RequestBody Map<String, Object> body) {
        return ApiResponse.ok(lessons.recordParticipation(CurrentUser.id(), id, studentId, Body.of(body).str("kind"), requestId));
    }

    @DeleteMapping("/lessons/{id}/attendance/{studentId}/participation/{recordId}")
    public ApiResponse<Map<String, Object>> undoParticipation(@PathVariable Long id, @PathVariable Long studentId,
                                                             @PathVariable Long recordId) {
        return ApiResponse.ok(lessons.undoParticipation(CurrentUser.id(), id, studentId, recordId));
    }

    @PostMapping("/lessons/{id}/load-groups")
    public ApiResponse<List<Map<String, Object>>> loadGroups(@PathVariable Long id, @RequestParam(required = false) Long groupModelId) {
        return ApiResponse.ok(lessons.loadGroups(CurrentUser.id(), id, groupModelId));
    }

    @GetMapping("/lessons/{id}/seat-map")
    public ApiResponse<Map<String, Object>> seatMap(@PathVariable Long id) {
        lessons.requireTeacher(CurrentUser.id(), id);
        return ApiResponse.ok(lessons.seatMap(id));
    }

    /** 座位图上本课堂机房各电脑的网络状态（未启用网络控制器时 enabled=false）。 */
    @GetMapping("/lessons/{id}/network/status")
    public ApiResponse<Map<String, Object>> lessonNetworkStatus(@PathVariable Long id) {
        return ApiResponse.ok(lessonNet.status(CurrentUser.id(), id));
    }

    /** 座位图批量操作：action = open（恢复网络）| cut（暂停网络）| auto（恢复按成绩开网），只能操作本课堂机房的电脑。 */
    @PostMapping("/lessons/{id}/network/batch")
    public ApiResponse<Map<String, Object>> lessonNetworkBatch(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        String action = b.str("action");
        if ("auto".equals(action)) {
            return ApiResponse.ok(lessonNet.resetToGate(CurrentUser.id(), id, b.strs("ips")));
        }
        if (!"open".equals(action) && !"cut".equals(action)) throw new IllegalArgumentException("操作无效");
        return ApiResponse.ok(lessonNet.batch(CurrentUser.id(), id, b.strs("ips"), "open".equals(action)));
    }

    // ---- 我的班级 ----
    /** 教师为本班学生上传/删除头像（原 teacher/stuphoto）。 */
    @PostMapping("/classes/{classId}/students/{studentId}/avatar")
    public ApiResponse<Void> studentAvatar(@PathVariable Long classId, @PathVariable Long studentId,
                                           @RequestParam("file") org.springframework.web.multipart.MultipartFile file) throws java.io.IOException {
        requireStudentOfClass(classId, studentId);
        profiles.setAvatar(studentId, file.getBytes());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/classes/{classId}/students/{studentId}/avatar")
    public ApiResponse<Void> removeStudentAvatar(@PathVariable Long classId, @PathVariable Long studentId) {
        requireStudentOfClass(classId, studentId);
        profiles.removeAvatar(studentId);
        return ApiResponse.ok(null);
    }

    private void requireStudentOfClass(Long classId, Long studentId) {
        boolean found = tools.students(CurrentUser.id(), classId).stream().anyMatch(s -> ((Number) s.get("id")).longValue() == studentId);
        if (!found) throw new IllegalArgumentException("该学生不在本班");
    }

    @GetMapping("/classes/{classId}/students")
    public ApiResponse<List<Map<String, Object>>> students(@PathVariable Long classId) {
        List<Map<String, Object>> list = tools.students(CurrentUser.id(), classId);
        for (Map<String, Object> m : list) {   // 在线状态：当前登录的电脑 IP，不在线为 null
            m.put("onlineIp", sessions.onlineIp(((Number) m.get("id")).longValue()));
        }
        return ApiResponse.ok(list);
    }

    @PostMapping("/classes/{classId}/students")
    public ApiResponse<Long> addStudent(@PathVariable Long classId, @RequestBody Map<String, Object> body) {
        Body b = Body.of(body);
        return ApiResponse.ok(tools.addStudent(CurrentUser.id(), classId, b.reqStr("name", "姓名"), b.str("xjh"), b.str("studentNo"), b.str("password")));
    }

    @PostMapping("/students/{studentId}/reset-password")
    public ApiResponse<Void> resetPassword(@PathVariable Long studentId, @RequestBody Map<String, Object> body) {
        tools.resetStudentPassword(CurrentUser.id(), studentId, Body.of(body).str("password"));
        return ApiResponse.ok(null);
    }

    /** 课堂控制台看页面：正文里的 {{MQTT项目}} 等占位符替换成本节课的值，和学生看到的一样。 */
    @GetMapping("/lessons/{lessonId}/pages/{pageId}")
    public ApiResponse<Map<String, Object>> lessonPage(@PathVariable Long lessonId, @PathVariable Long pageId,
                                                       javax.servlet.http.HttpServletRequest req) {
        return ApiResponse.ok(lessons.teacherPage(CurrentUser.id(), lessonId, pageId, com.ittools.classroom.util.ServerAddress.forBoards(req.getServerName())));
    }

    /** 强制下线：学生换电脑、或“先登录的占用”模式下账号被占住时，老师让该学生的所有登录下线。返回下线的会话数。 */
    @PostMapping("/students/{studentId}/kick")
    public ApiResponse<Integer> kick(@PathVariable Long studentId) {
        tools.requireStudent(CurrentUser.id(), studentId);
        return ApiResponse.ok(sessions.kickUser(studentId, com.ittools.platform.security.SessionTracker.MSG_TEACHER));
    }

    @GetMapping("/students/{studentId}/records")
    public ApiResponse<List<Map<String, Object>>> studentRecords(@PathVariable Long studentId) {
        return ApiResponse.ok(tools.studentRecords(CurrentUser.id(), studentId));
    }

    // ---- 课表 ----
    @GetMapping("/timetable")
    public ApiResponse<List<Map<String, Object>>> timetable() {
        return ApiResponse.ok(tools.timetable(CurrentUser.id()));
    }

    @PutMapping("/timetable")
    public ApiResponse<List<Map<String, Object>>> saveTimetable(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(tools.saveTimetable(CurrentUser.id(), Body.of(body).maps("cells")));
    }
}
