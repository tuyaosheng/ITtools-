package com.ittools.platform.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.servlet.config.annotation.AsyncSupportConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 为 Spring MVC 异步流式响应（如课程包、教案打包导出的 {@code StreamingResponseBody}）
 * 配置独立的有界线程池，避免退回到无界的 {@code SimpleAsyncTaskExecutor} 并消除
 * {@code WebAsyncManager.logExecutorWarning} 锁争用。
 */
@Configuration
public class AsyncMvcConfig implements WebMvcConfigurer {
    private final int corePoolSize;
    private final int maxPoolSize;
    private final int queueCapacity;
    private final int keepAliveSeconds;
    private final long defaultTimeoutMs;

    public AsyncMvcConfig(
            @Value("${ittools.async.core-pool-size:8}") int corePoolSize,
            @Value("${ittools.async.max-pool-size:16}") int maxPoolSize,
            @Value("${ittools.async.queue-capacity:32}") int queueCapacity,
            @Value("${ittools.async.keep-alive-seconds:60}") int keepAliveSeconds,
            @Value("${ittools.async.default-timeout-ms:300000}") long defaultTimeoutMs) {
        this.corePoolSize = Math.max(1, corePoolSize);
        this.maxPoolSize = Math.max(this.corePoolSize, maxPoolSize);
        this.queueCapacity = Math.max(0, queueCapacity);
        this.keepAliveSeconds = Math.max(1, keepAliveSeconds);
        this.defaultTimeoutMs = Math.max(1000L, defaultTimeoutMs);
    }

    @Bean(name = "mvcAsyncTaskExecutor")
    public ThreadPoolTaskExecutor mvcAsyncTaskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(corePoolSize);
        executor.setMaxPoolSize(maxPoolSize);
        executor.setQueueCapacity(queueCapacity);
        executor.setKeepAliveSeconds(keepAliveSeconds);
        executor.setAllowCoreThreadTimeOut(true);
        executor.setThreadNamePrefix("ittools-mvc-async-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }

    @Override
    public void configureAsyncSupport(AsyncSupportConfigurer configurer) {
        configurer.setTaskExecutor(mvcAsyncTaskExecutor());
        configurer.setDefaultTimeout(defaultTimeoutMs);
    }
}
