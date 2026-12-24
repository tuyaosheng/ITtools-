package com.ittools.platform;

import com.ittools.platform.web.ApiResponse;
import com.ittools.platform.web.AsyncMvcConfig;
import com.ittools.platform.web.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockServletContext;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AsyncMvcConfigTest {

    @Test
    void streamingResponseUsesBoundedConfiguredThreadPool() throws Exception {
        AnnotationConfigWebApplicationContext ctx = new AnnotationConfigWebApplicationContext();
        ctx.setServletContext(new MockServletContext());
        ctx.register(TestMvcConfig.class, AsyncMvcConfig.class);
        ctx.refresh();
        try {
            ThreadPoolTaskExecutor executor = ctx.getBean("mvcAsyncTaskExecutor", ThreadPoolTaskExecutor.class);
            assertThat(executor.getCorePoolSize()).isEqualTo(8);
            assertThat(executor.getMaxPoolSize()).isEqualTo(16);
            assertThat(executor.getQueueCapacity()).isEqualTo(32);
            assertThat(executor.getThreadNamePrefix()).isEqualTo("ittools-mvc-async-");

            MockMvc mvc = MockMvcBuilders.webAppContextSetup(ctx).build();
            MvcResult started = mvc.perform(get("/test/stream"))
                    .andExpect(request().asyncStarted())
                    .andReturn();

            MvcResult done = mvc.perform(asyncDispatch(started))
                    .andExpect(status().isOk())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_PLAIN))
                    .andReturn();

            assertThat(done.getResponse().getContentAsString()).startsWith("ittools-mvc-async-");
        } finally {
            ctx.close();
        }
    }

    @Test
    void taskRejectedReturnsFriendly429() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        ResponseEntity<ApiResponse<Void>> resp = handler.busy(new TaskRejectedException("queue full"));
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(resp.getHeaders().getFirst(HttpHeaders.RETRY_AFTER)).isEqualTo("5");
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getCode()).isEqualTo(429);
        assertThat(resp.getBody().getMessage()).contains("稍后再试");
    }

    @Configuration
    @EnableWebMvc
    static class TestMvcConfig {
        @Bean
        StreamController streamController() {
            return new StreamController();
        }
    }

    @RestController
    static class StreamController {
        @GetMapping("/test/stream")
        public ResponseEntity<StreamingResponseBody> stream() {
            StreamingResponseBody body = out ->
                    out.write(Thread.currentThread().getName().getBytes(StandardCharsets.UTF_8));
            return ResponseEntity.ok().contentType(MediaType.TEXT_PLAIN).body(body);
        }
    }
}
