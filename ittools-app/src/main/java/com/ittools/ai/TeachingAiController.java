package com.ittools.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.ittools.platform.security.CurrentUser;
import com.ittools.platform.web.ApiResponse;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
class TeachingAiController {
    private final TeachingAiService service;
    private final TeacherAiProfiles profiles;
    private final TeachingAiSettings settings;
    private final TeachingAiClient client;
    private final LessonAiOptions lessons;
    private final ClassroomAiQueue queue;
    private final PageAiChatService pageChat;

    TeachingAiController(TeachingAiService service, TeacherAiProfiles profiles, TeachingAiSettings settings, TeachingAiClient client,
                         LessonAiOptions lessons, ClassroomAiQueue queue, PageAiChatService pageChat) {
        this.service = service;
        this.profiles = profiles;
        this.settings = settings;
        this.client = client;
        this.lessons = lessons;
        this.queue = queue;
        this.pageChat = pageChat;
    }

    @GetMapping("/api/admin/ai/status")
    public ApiResponse<Map<String, Object>> status() {
        return ApiResponse.ok(settings.status());
    }

    @GetMapping("/api/teacher/ai/available")
    public ApiResponse<Boolean> available() {
        return ApiResponse.ok(profiles.available(CurrentUser.id()));
    }

    @GetMapping("/api/teacher/ai/settings")
    public ApiResponse<Map<String, Object>> ownSettings() {
        return ApiResponse.ok(profiles.status(CurrentUser.id()));
    }

    @PutMapping("/api/teacher/ai/settings")
    public ApiResponse<Map<String, Object>> saveOwnSettings(@RequestBody JsonNode body) {
        if (!body.path("usePersonal").isBoolean()) throw new IllegalArgumentException("请选择 AI 配置来源");
        return ApiResponse.ok(profiles.save(CurrentUser.id(), body.path("usePersonal").asBoolean(),
                body.path("baseUrl").asText(""), body.path("model").asText(""), body.path("apiKey").asText("")));
    }

    @DeleteMapping("/api/teacher/ai/settings")
    public ApiResponse<Void> clearOwnSettings() {
        profiles.clear(CurrentUser.id());
        return ApiResponse.ok(null);
    }

    @PostMapping("/api/teacher/ai/test")
    public ApiResponse<Map<String, Object>> testConnection() {
        settings.requireEnabled();
        return ApiResponse.ok(client.testConnection(CurrentUser.id()));
    }

    @GetMapping("/api/teacher/ai/lessons/{id}/options")
    public ApiResponse<Map<String, Object>> lessonOptions(@PathVariable Long id) {
        return ApiResponse.ok(lessons.teacher(CurrentUser.id(), id));
    }

    @PutMapping("/api/teacher/ai/lessons/{id}/options")
    public ApiResponse<Map<String, Object>> saveLessonOptions(@PathVariable Long id, @RequestBody JsonNode body) {
        return ApiResponse.ok(lessons.save(CurrentUser.id(), id, body));
    }

    @GetMapping("/api/student/ai/lessons/{id}/question")
    public ApiResponse<Map<String, Object>> studentQuestionAvailability(@PathVariable Long id) {
        return ApiResponse.ok(lessons.student(CurrentUser.id(), id));
    }

    @PostMapping("/api/student/ai/lessons/{id}/question")
    public ApiResponse<Map<String, Object>> ask(@PathVariable Long id, @RequestBody JsonNode body) {
        return ApiResponse.ok(lessons.ask(CurrentUser.id(), id, body.path("question").asText("")));
    }

    @GetMapping("/api/student/ai/lessons/{lessonId}/pages/{pageId}/chat")
    public ApiResponse<Map<String, Object>> pageChatState(@PathVariable Long lessonId, @PathVariable Long pageId) {
        return ApiResponse.ok(pageChat.state(CurrentUser.id(), lessonId, pageId));
    }

    @PostMapping("/api/student/ai/lessons/{lessonId}/pages/{pageId}/chat")
    public ApiResponse<Map<String, Object>> pageChatSend(@PathVariable Long lessonId, @PathVariable Long pageId,
                                                         @RequestBody JsonNode body) {
        return ApiResponse.ok(pageChat.send(CurrentUser.id(), lessonId, pageId, body.path("message").asText("")));
    }

    @GetMapping("/api/student/ai/reviews/mindplus/{id}/state")
    public ApiResponse<Map<String, Object>> automaticState(@PathVariable Long id) {
        return ApiResponse.ok(queue.studentReview(CurrentUser.id(), id));
    }

    @PostMapping("/api/teacher/ai/lessons/{id}/analysis")
    public ApiResponse<Map<String, Object>> classroom(@PathVariable Long id, @RequestParam(defaultValue = "5") int history) {
        settings.requireEnabled();
        Map<String, Object> result = service.classroom(CurrentUser.id(), id, history);
        settings.requireEnabled();
        return ApiResponse.ok(result);
    }

    @GetMapping("/api/teacher/ai/lessons/{id}/report")
    public ApiResponse<JsonNode> savedReport(@PathVariable Long id) {
        return ApiResponse.ok(service.savedReport(CurrentUser.id(), id));
    }

    @PutMapping("/api/teacher/ai/lessons/{id}/report")
    public ApiResponse<Void> saveReport(@PathVariable Long id, @RequestBody JsonNode report) {
        service.saveReport(CurrentUser.id(), id, report);
        return ApiResponse.ok(null);
    }

    @PostMapping("/api/teacher/ai/reviews/{kind}/{id}")
    public ApiResponse<Map<String, Object>> review(@PathVariable String kind, @PathVariable Long id) {
        settings.requireEnabled();
        Map<String, Object> result = service.review(CurrentUser.id(), kind, id);
        settings.requireEnabled();
        return ApiResponse.ok(result);
    }

    @PutMapping("/api/teacher/ai/reviews/{kind}/{id}")
    public ApiResponse<Void> publish(@PathVariable String kind, @PathVariable Long id, @RequestBody Map<String, String> body) {
        settings.requireEnabled();
        service.publish(CurrentUser.id(), kind, id, body.get("revision"), body.get("comment"));
        return ApiResponse.ok(null);
    }

    @GetMapping("/api/student/ai/reviews/{kind}/{id}")
    public ApiResponse<String> studentFeedback(@PathVariable String kind, @PathVariable Long id) {
        return ApiResponse.ok(settings.enabled() ? service.studentFeedback(CurrentUser.id(), kind, id) : null);
    }
}
