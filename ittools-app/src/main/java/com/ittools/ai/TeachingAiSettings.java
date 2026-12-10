package com.ittools.ai;

import com.ittools.platform.settings.SystemSettingService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
class TeachingAiSettings {
    private final SystemSettingService settings;
    private final boolean defaultEnabled;
    private final String defaultModel;
    private final String baseUrl;
    private final URI endpoint;
    private final String key;

    TeachingAiSettings(SystemSettingService settings, @Value("${ITTOOLS_AI_ENABLED:false}") boolean defaultEnabled,
                       @Value("${ITTOOLS_AI_BASE_URL:}") String baseUrl,
                       @Value("${ITTOOLS_AI_MODEL:}") String defaultModel,
                       @Value("${ITTOOLS_AI_API_KEY:}") String key) {
        this.settings = settings;
        this.defaultEnabled = defaultEnabled;
        this.defaultModel = defaultModel.trim();
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.endpoint = parseEndpoint(this.baseUrl);
        this.key = key.trim();
    }

    boolean enabled() {
        String stored = settings.get(SystemSettingService.AI_ENABLED);
        return stored.isEmpty() ? defaultEnabled : Boolean.parseBoolean(stored);
    }

    String model() {
        String stored = settings.get(SystemSettingService.AI_MODEL);
        return stored.isEmpty() ? defaultModel : stored;
    }

    Map<String, Object> status() {
        String activeModel = model();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", enabled());
        out.put("model", activeModel);
        out.put("defaultModel", defaultModel);
        out.put("baseUrl", endpoint == null ? "" : baseUrl);
        out.put("hasApiKey", !key.isEmpty());
        out.put("configured", endpoint != null && !activeModel.isEmpty() && !key.isEmpty());
        return out;
    }

    boolean configured() { return endpoint != null && !model().isEmpty() && !key.isEmpty(); }

    void requireEnabled() {
        if (!enabled()) throw new IllegalStateException("AI 教学已关闭");
    }

    URI endpoint() { return endpoint; }
    String key() { return key; }
    String baseUrl() { return endpoint == null ? "" : baseUrl; }

    static String normalizeBaseUrl(String raw) {
        String s = raw == null ? "" : raw.trim().replaceAll("/+$", "");
        if (s.toLowerCase().endsWith("/chat/completions")) {
            s = s.substring(0, s.length() - "/chat/completions".length()).replaceAll("/+$", "");
        }
        return s;
    }

    static URI parseEndpoint(String baseUrl) {
        return parseEndpoint(baseUrl, false);
    }

    static URI parsePublicEndpoint(String baseUrl) {
        return parseEndpoint(baseUrl, true);
    }

    private static URI parseEndpoint(String raw, boolean requirePublicHost) {
        String baseUrl = normalizeBaseUrl(raw);
        if (baseUrl.isEmpty() || baseUrl.length() > 300) return null;
        try {
            URI base = URI.create(baseUrl);
            String host = base.getHost();
            if ("https".equalsIgnoreCase(base.getScheme()) && host != null && !host.isEmpty()
                    && base.getUserInfo() == null && base.getQuery() == null && base.getFragment() == null) {
                if (requirePublicHost && !isSafePublicHost(host)) return null;
                return URI.create(baseUrl + "/chat/completions");
            }
        } catch (IllegalArgumentException ignored) {
            // 缺少有效地址时由管理后台提示配置状态。
        }
        return null;
    }

    static boolean isSafePublicHost(String host) {
        String h = host.toLowerCase();
        if (h.startsWith("[") && h.endsWith("]")) h = h.substring(1, h.length() - 1);
        if (h.equals("localhost") || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")
                || h.equals("::1") || h.equals("::") || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) {
            return false;
        }
        if (h.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) {
            String[] parts = h.split("\\.");
            int a = Integer.parseInt(parts[0]);
            int b = Integer.parseInt(parts[1]);
            if (a == 0 || a == 10 || a == 127 || (a == 169 && b == 254)
                    || (a == 172 && b >= 16 && b <= 31) || (a == 192 && b == 168)
                    || (a == 100 && b >= 64 && b <= 127)) {
                return false;
            }
        }
        return h.contains(".");
    }
}
