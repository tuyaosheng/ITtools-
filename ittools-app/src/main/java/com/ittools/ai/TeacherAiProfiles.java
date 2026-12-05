package com.ittools.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
class TeacherAiProfiles {
    private final TeachingAiSettings global;
    private final TeacherAiKeyStore keys;
    private final JdbcTemplate jdbc;
    private final Map<String, URI> providers = new LinkedHashMap<>();

    TeacherAiProfiles(TeachingAiSettings global, TeacherAiKeyStore keys, JdbcTemplate jdbc,
                      @Value("${ITTOOLS_AI_TEACHER_BASE_URLS:https://api.deepseek.com,https://api.siliconflow.cn/v1,https://dashscope.aliyuncs.com/compatible-mode/v1,https://open.bigmodel.cn/api/paas/v4,https://api.openai.com/v1}") String allowedUrls) {
        this.global = global;
        this.keys = keys;
        this.jdbc = jdbc;
        addProvider(global.baseUrl());
        Arrays.stream(allowedUrls.split(",")).forEach(this::addProvider);
    }

    private void addProvider(String value) {
        String baseUrl = normalize(value);
        URI endpoint = TeachingAiSettings.parsePublicEndpoint(baseUrl);
        if (endpoint != null) providers.put(baseUrl, endpoint);
    }

    boolean available(long teacher) {
        if (!global.enabled()) return false;
        Map<String, Object> saved = profile(teacher);
        return personal(saved) ? personalConfigured(saved) : global.configured();
    }

    Map<String, Object> status(long teacher) {
        Map<String, Object> saved = profile(teacher);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", global.enabled());
        out.put("globalConfigured", global.configured());
        out.put("usePersonal", personal(saved));
        out.put("baseUrl", saved.get("base_url"));
        out.put("model", saved.get("model"));
        out.put("hasApiKey", saved.get("encrypted_key") != null);
        out.put("personalConfigured", personalConfigured(saved));
        out.put("providers", new ArrayList<>(providers.keySet()));
        return out;
    }

    Map<String, Object> save(long teacher, boolean personal, String url, String model, String newKey) {
        if (!personal) {
            jdbc.update("UPDATE teacher_ai_settings SET use_personal = FALSE WHERE teacher_id = ?", teacher);
            return status(teacher);
        }
        String baseUrl = normalize(url);
        model = model == null ? "" : model.trim();
        newKey = newKey == null ? "" : newKey.trim();
        if (resolveEndpoint(baseUrl) == null) throw new IllegalArgumentException("请填写有效的 HTTPS 模型服务地址（如 https://api.deepseek.com 或第三方兼容接口地址）");
        if (model.isEmpty() || model.length() > 200 || model.chars().anyMatch(Character::isISOControl)) {
            throw new IllegalArgumentException("请填写有效的模型 ID");
        }
        if (newKey.length() > 512 || newKey.chars().anyMatch(c -> c < 33 || c > 126)) {
            throw new IllegalArgumentException("API Key 格式无效");
        }
        if (newKey.isEmpty()) {
            int updated = jdbc.update("UPDATE teacher_ai_settings SET use_personal = TRUE, model = ? "
                    + "WHERE teacher_id = ? AND base_url = ? AND encrypted_key IS NOT NULL", model, teacher, baseUrl);
            if (updated == 0) throw new IllegalArgumentException("首次保存或更换服务地址时，请填写对应的个人 API Key");
        } else {
            String encrypted = keys.encrypt(teacher, baseUrl, newKey);
            jdbc.update("INSERT INTO teacher_ai_settings(teacher_id, use_personal, base_url, model, encrypted_key) "
                    + "VALUES (?, TRUE, ?, ?, ?) ON CONFLICT (teacher_id) DO UPDATE SET use_personal = TRUE, "
                    + "base_url = EXCLUDED.base_url, model = EXCLUDED.model, encrypted_key = EXCLUDED.encrypted_key",
                    teacher, baseUrl, model, encrypted);
        }
        return status(teacher);
    }

    void clear(long teacher) { jdbc.update("DELETE FROM teacher_ai_settings WHERE teacher_id = ?", teacher); }

    Connection connection(long teacher) {
        global.requireEnabled();
        Map<String, Object> saved = profile(teacher);
        if (personal(saved)) {
            if (!personalConfigured(saved)) throw new IllegalStateException("个人 AI 配置不可用，请检查「我的 AI 设置」");
            String url = normalize((String) saved.get("base_url"));
            return new Connection(resolveEndpoint(url), (String) saved.get("model"),
                    keys.decrypt(teacher, (String) saved.get("base_url"), (String) saved.get("encrypted_key")));
        }
        if (!global.configured()) throw new IllegalStateException("全局 AI 尚未配置，请在「我的 AI 设置」填写个人配置或联系管理员");
        return new Connection(global.endpoint(), global.model(), global.key());
    }

    private URI resolveEndpoint(String baseUrl) {
        URI preset = providers.get(baseUrl);
        return preset != null ? preset : TeachingAiSettings.parsePublicEndpoint(baseUrl);
    }

    private Map<String, Object> profile(long teacher) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT use_personal, base_url, model, encrypted_key FROM teacher_ai_settings WHERE teacher_id = ?", teacher);
        return rows.isEmpty() ? Collections.emptyMap() : rows.get(0);
    }

    private static boolean personal(Map<String, Object> saved) { return Boolean.TRUE.equals(saved.get("use_personal")); }

    private boolean personalConfigured(Map<String, Object> saved) {
        String url = saved.get("base_url") == null ? "" : normalize(String.valueOf(saved.get("base_url")));
        return resolveEndpoint(url) != null && saved.get("model") != null && saved.get("encrypted_key") != null;
    }

    private static String normalize(String url) { return TeachingAiSettings.normalizeBaseUrl(url); }

    static final class Connection {
        final URI endpoint;
        final String model;
        final String key;

        Connection(URI endpoint, String model, String key) {
            this.endpoint = endpoint;
            this.model = model;
            this.key = key;
        }
    }
}
