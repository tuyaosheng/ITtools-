package com.ittools.monitor;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockHttpServletResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.GZIPOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;

class PerformanceMonitorExportTest {
    @TempDir
    Path tempDir;

    @Test
    void exportIncludesTodayApplicationLogAndArchive() throws Exception {
        LocalDate today = LocalDate.now();
        Path perfDir = tempDir.resolve("performance");
        Files.createDirectories(perfDir);
        Files.write(perfDir.resolve(today + ".jsonl"), "{\"time\":\"08:30:00\",\"events\":[]}\n".getBytes(StandardCharsets.UTF_8));

        Path logFile = tempDir.resolve("application.log");
        Files.write(logFile, "2026-12-28 ERROR StudentClassroomController.join\n".getBytes(StandardCharsets.UTF_8));
        writeGzip(tempDir.resolve("application.log." + today + ".0.gz"), "archived-part-0\n");

        PerformanceMonitor monitor = new PerformanceMonitor(new ObjectMapper(), null, null, null, perfDir, logFile);
        MockHttpServletResponse response = new MockHttpServletResponse();
        monitor.export("", response);

        Map<String, String> entries = readZip(response.getContentAsByteArray());
        assertThat(entries).containsKeys("performance-" + today + ".jsonl", "threads-now.txt", "application-" + today + ".log");
        assertThat(entries.get("application-" + today + ".log"))
                .contains("archived-part-0")
                .contains("StudentClassroomController.join");
    }

    @Test
    void exportIncludesHistoricalGzipArchiveAndTruncatesOversizedLog() throws Exception {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        Path perfDir = tempDir.resolve("performance");
        Files.createDirectories(perfDir);
        Path logFile = tempDir.resolve("application.log");

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 400; i++) {
            sb.append("line-").append(i).append("-0123456789abcdef\n");
        }
        writeGzip(tempDir.resolve("application.log." + yesterday + ".0.gz"), sb.toString());

        PerformanceMonitor monitor = new PerformanceMonitor(new ObjectMapper(), null, null, null, perfDir, logFile);
        byte[] tail = monitor.collectDayLogTail(yesterday, 1024);
        String text = new String(tail, StandardCharsets.UTF_8);
        assertThat(text).startsWith("[truncated: showing last 1KB of application log]\n");
        assertThat(text).contains("line-399-");
        assertThat(text).doesNotContain("line-0-");
    }

    private static void writeGzip(Path path, String content) throws IOException {
        try (GZIPOutputStream gz = new GZIPOutputStream(Files.newOutputStream(path))) {
            gz.write(content.getBytes(StandardCharsets.UTF_8));
        }
    }

    private static Map<String, String> readZip(byte[] bytes) throws IOException {
        Map<String, String> map = new LinkedHashMap<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            byte[] buf = new byte[4096];
            while ((entry = zis.getNextEntry()) != null) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                int n;
                while ((n = zis.read(buf)) != -1) {
                    out.write(buf, 0, n);
                }
                map.put(entry.getName(), new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
        }
        return map;
    }
}
