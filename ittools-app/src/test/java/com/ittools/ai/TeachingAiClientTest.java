package com.ittools.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class TeachingAiClientTest {
    private final ObjectMapper json = new ObjectMapper();
    private final TeachingAiClient client = new TeachingAiClient(json, null);

    @Test
    void extractsJsonFromThinkBlocksProseAndFences() {
        String raw = "<think>\n先分析一下：{不是真正的JSON}\n</think>\n"
                + "以下是给学生的评语：\n"
                + "```json\n"
                + "{\"comment\":\"积木结构完整，可补充边界验证\",\"issues\":[],\"suggestedScore\":90}\n"
                + "```\n希望有帮助！";
        JsonNode parsed = client.extractJsonObject(raw);
        assertThat(parsed).isNotNull();
        assertThat(parsed.path("comment").asText()).contains("积木结构完整");
        assertThat(parsed.path("suggestedScore").asInt()).isEqualTo(90);
    }

    @Test
    void retriesWithoutResponseFormatOnBadRequestAndExpandsTokensOnLengthTruncation() throws Exception {
        List<JsonNode> requests = new ArrayList<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            byte[] body = readAll(exchange.getRequestBody());
            JsonNode req = json.readTree(body);
            requests.add(req);
            int call = requests.size();
            int status;
            String resp;
            if (call == 1) {
                // 第一次模拟第三方接口不支持 response_format 返回 400
                status = 400;
                resp = "{\"error\":{\"message\":\"response_format is not supported by this model\"}}";
            } else if (call == 2) {
                // 第二次模拟思考内容过多导致截断
                status = 200;
                resp = "{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"\",\"reasoning_content\":\"thinking...\"}}]}";
            } else {
                // 第三次扩容后返回带前缀说明的 JSON
                status = 200;
                resp = "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"好的，结果如下：{\\\"summary\\\":\\\"全班完成度良好\\\"}\"}}]}";
            }
            byte[] out = resp.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, out.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(out);
            }
        });
        server.start();
        try {
            URI uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/v1/chat/completions");
            TeacherAiProfiles.Connection route = new TeacherAiProfiles.Connection(uri, "custom-third-party-model", "test-key");
            JsonNode result = client.generate(route, "输出摘要", java.util.Collections.singletonMap("n", 1));
            assertThat(result.path("summary").asText()).isEqualTo("全班完成度良好");
            assertThat(requests).hasSize(3);
            assertThat(requests.get(0).has("response_format")).isTrue();
            assertThat(requests.get(1).has("response_format")).isFalse();
            assertThat(requests.get(2).path("max_tokens").asInt()).isEqualTo(6144);
        } finally {
            server.stop(0);
        }
    }

    @Test
    void validatesGenericThirdPartyHttpsEndpointsAndBlocksPrivateHosts() {
        assertThat(TeachingAiSettings.normalizeBaseUrl("https://proxy.example.com/v1/chat/completions/"))
                .isEqualTo("https://proxy.example.com/v1");
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://proxy.example.com/v1/chat/completions"))
                .isEqualTo(URI.create("https://proxy.example.com/v1/chat/completions"));
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://api.deepseek.com"))
                .isEqualTo(URI.create("https://api.deepseek.com/chat/completions"));
        assertThat(TeachingAiSettings.parsePublicEndpoint("http://proxy.example.com/v1")).isNull();
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://localhost:8080/v1")).isNull();
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://127.0.0.1/v1")).isNull();
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://192.168.1.10/v1")).isNull();
        assertThat(TeachingAiSettings.parsePublicEndpoint("https://10.0.0.1/v1")).isNull();
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[1024];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        return out.toByteArray();
    }
}
