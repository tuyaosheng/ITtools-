package com.ittools.platform;

import ch.qos.logback.classic.AsyncAppender;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.Appender;
import ch.qos.logback.core.ConsoleAppender;
import ch.qos.logback.core.rolling.RollingFileAppender;
import ch.qos.logback.core.rolling.SizeAndTimeBasedRollingPolicy;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.slf4j.LoggerFactory;
import org.springframework.boot.logging.LoggingInitializationContext;
import org.springframework.boot.logging.logback.LogbackLoggingSystem;
import org.springframework.mock.env.MockEnvironment;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class LogbackConfigTest {
    @TempDir
    Path tempDir;

    @Test
    void defaultProfileUsesAsyncNonBlockingFileOnly() {
        Path logFile = tempDir.resolve("prod.log");
        MockEnvironment env = new MockEnvironment()
                .withProperty("logging.file.name", logFile.toString())
                .withProperty("logging.logback.rollingpolicy.max-file-size", "50MB")
                .withProperty("logging.logback.rollingpolicy.max-history", "14")
                .withProperty("logging.logback.rollingpolicy.total-size-cap", "450MB")
                .withProperty("logging.logback.rollingpolicy.clean-history-on-start", "true");

        LogbackLoggingSystem system = new LogbackLoggingSystem(getClass().getClassLoader());
        try {
            system.beforeInitialize();
            system.initialize(new LoggingInitializationContext(env), "classpath:logback-spring.xml", null);

            LoggerContext ctx = (LoggerContext) LoggerFactory.getILoggerFactory();
            Logger root = ctx.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
            List<Appender<ILoggingEvent>> rootAppenders = listAppenders(root);

            assertThat(rootAppenders).extracting(Appender::getName).containsExactly("ASYNC_FILE");

            AsyncAppender asyncFile = (AsyncAppender) root.getAppender("ASYNC_FILE");
            assertThat(asyncFile.isNeverBlock()).isTrue();
            assertThat(asyncFile.getQueueSize()).isEqualTo(2048);
            assertThat(asyncFile.getDiscardingThreshold()).isEqualTo(256);
            assertThat(asyncFile.isIncludeCallerData()).isFalse();

            Appender<ILoggingEvent> target = asyncFile.getAppender("FILE");
            assertThat(target).isInstanceOf(RollingFileAppender.class);
            RollingFileAppender<ILoggingEvent> rfa = (RollingFileAppender<ILoggingEvent>) target;
            assertThat(rfa.getRollingPolicy()).isInstanceOf(SizeAndTimeBasedRollingPolicy.class);
            SizeAndTimeBasedRollingPolicy<?> policy = (SizeAndTimeBasedRollingPolicy<?>) rfa.getRollingPolicy();
            assertThat(policy.getMaxHistory()).isEqualTo(14);
            assertThat(policy.isCleanHistoryOnStart()).isTrue();

            LoggerFactory.getLogger(LogbackConfigTest.class).info("async-file-smoke-check");
            assertThat(Files.exists(logFile)).isTrue();
        } finally {
            system.cleanUp();
            ((LoggerContext) LoggerFactory.getILoggerFactory()).stop();
        }
    }

    @Test
    void devAndConsoleLogProfilesAttachAsyncNonBlockingConsole() {
        for (String profile : new String[]{"dev", "console-log"}) {
            Path logFile = tempDir.resolve(profile + ".log");
            MockEnvironment env = new MockEnvironment()
                    .withProperty("logging.file.name", logFile.toString());
            env.setActiveProfiles(profile);

            LogbackLoggingSystem system = new LogbackLoggingSystem(getClass().getClassLoader());
            try {
                system.beforeInitialize();
                system.initialize(new LoggingInitializationContext(env), "classpath:logback-spring.xml", null);

                LoggerContext ctx = (LoggerContext) LoggerFactory.getILoggerFactory();
                Logger root = ctx.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
                List<Appender<ILoggingEvent>> rootAppenders = listAppenders(root);

                assertThat(rootAppenders).extracting(Appender::getName)
                        .containsExactlyInAnyOrder("ASYNC_FILE", "ASYNC_CONSOLE");

                AsyncAppender asyncConsole = (AsyncAppender) root.getAppender("ASYNC_CONSOLE");
                assertThat(asyncConsole.isNeverBlock()).isTrue();
                assertThat(asyncConsole.getAppender("CONSOLE")).isInstanceOf(ConsoleAppender.class);
            } finally {
                system.cleanUp();
                ((LoggerContext) LoggerFactory.getILoggerFactory()).stop();
            }
        }
    }

    private static List<Appender<ILoggingEvent>> listAppenders(Logger logger) {
        List<Appender<ILoggingEvent>> list = new ArrayList<>();
        Iterator<Appender<ILoggingEvent>> it = logger.iteratorForAppenders();
        while (it.hasNext()) {
            list.add(it.next());
        }
        return list;
    }
}
