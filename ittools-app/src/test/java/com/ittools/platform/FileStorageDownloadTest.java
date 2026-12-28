package com.ittools.platform;

import com.ittools.platform.settings.SystemSettingService;
import com.ittools.platform.storage.FileStorageService;
import com.ittools.platform.storage.LargeFileDownloadLimiter;
import com.ittools.platform.storage.StoredFile;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class FileStorageDownloadTest {
    @TempDir
    Path tempDir;

    @AfterEach
    void clearRequestContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    private FileStorageService newStorage(LargeFileDownloadLimiter limiter) {
        SystemSettingService settings = mock(SystemSettingService.class);
        when(settings.isBlockedExtension(anyString())).thenReturn(false);
        return new FileStorageService(tempDir.toString(), settings, limiter);
    }

    private static byte[] patternBytes(int size) {
        byte[] data = new byte[size];
        for (int i = 0; i < size; i++) {
            data[i] = (byte) ((i * 31 + 7) & 0xFF);
        }
        return data;
    }

    private static byte[] readAll(Resource resource) throws IOException {
        try (InputStream in = resource.getInputStream();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    @Test
    void smallFilesBypassLargeFileConcurrencyAndRateLimits() throws Exception {
        LargeFileDownloadLimiter limiter = new LargeFileDownloadLimiter(
                64 * 1024L, // threshold 64 KB
                1,          // only 1 large permit
                50L,
                10 * 1024L, // very slow 10 KB/s for large files
                10 * 1024L);
        FileStorageService storage = newStorage(limiter);

        byte[] small = patternBytes(16 * 1024);
        StoredFile stored = storage.storeBytes(small, "test", "small.bin");

        // Exhaust the only large-file permit
        LargeFileDownloadLimiter.Permit held = limiter.tryAcquire();
        assertThat(held).isNotNull();
        assertThat(limiter.availablePermits()).isEqualTo(0);
        try {
            long t0 = System.nanoTime();
            ResponseEntity<Resource> resp = storage.download(stored.getRelPath(), "small.bin", false, null, false);
            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(resp.getHeaders().getFirst(HttpHeaders.ACCEPT_RANGES)).isEqualTo("bytes");
            assertThat(resp.getHeaders().getContentLength()).isEqualTo(small.length);
            byte[] downloaded = readAll(resp.getBody());
            long elapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - t0);

            assertThat(downloaded).isEqualTo(small);
            assertThat(elapsedMs).isLessThan(500L);
        } finally {
            held.release();
        }
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
        assertThat(limiter.availablePermits()).isEqualTo(1);
    }

    @Test
    void largeFileEnforcesConcurrencyLimitReturns429AndNeverLeaksPermits() throws Exception {
        LargeFileDownloadLimiter limiter = new LargeFileDownloadLimiter(
                64 * 1024L,
                2,
                80L,
                0L,
                0L);
        FileStorageService storage = newStorage(limiter);

        byte[] large = patternBytes(128 * 1024);
        StoredFile stored = storage.storeBytes(large, "test", "big.zip");

        ResponseEntity<Resource> r1 = storage.download(stored.getRelPath(), "big.zip", false, null, false);
        ResponseEntity<Resource> r2 = storage.download(stored.getRelPath(), "big.zip", false, null, false);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r2.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(2);
        assertThat(limiter.availablePermits()).isEqualTo(0);

        InputStream s1 = r1.getBody().getInputStream();
        InputStream s2 = r2.getBody().getInputStream();
        try {
            // 3rd concurrent large download should be rejected with 429
            ResponseEntity<Resource> r3 = storage.download(stored.getRelPath(), "big.zip", false, null, false);
            assertThat(r3.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
            assertThat(r3.getHeaders().getFirst(HttpHeaders.RETRY_AFTER)).isEqualTo("5");
            String body = new String(readAll(r3.getBody()), StandardCharsets.UTF_8);
            assertThat(body).contains("\"code\":429").contains("稍后再试");

            // Close first stream -> frees one permit immediately
            s1.close();
            assertThat(limiter.activeLargeDownloads()).isEqualTo(1);
            assertThat(limiter.availablePermits()).isEqualTo(1);

            // Retry succeeds and returns exact content
            ResponseEntity<Resource> r4 = storage.download(stored.getRelPath(), "big.zip", false, null, false);
            assertThat(r4.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(readAll(r4.getBody())).isEqualTo(large);
        } finally {
            s1.close();
            s2.close();
        }

        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
        assertThat(limiter.availablePermits()).isEqualTo(2);
    }

    @Test
    void headRequestDoesNotAcquirePermitAndRequestDestructionReleasesUnconsumedPermit() {
        LargeFileDownloadLimiter limiter = new LargeFileDownloadLimiter(64 * 1024L, 1, 50L, 0L, 0L);
        FileStorageService storage = newStorage(limiter);
        byte[] large = patternBytes(96 * 1024);
        StoredFile stored = storage.storeBytes(large, "test", "video.mp4");

        // HEAD request via RequestContextHolder
        MockHttpServletRequest headReq = new MockHttpServletRequest("HEAD", "/api/classroom/pages/1/file");
        ServletRequestAttributes headAttrs = new ServletRequestAttributes(headReq);
        RequestContextHolder.setRequestAttributes(headAttrs);
        ResponseEntity<Resource> headResp = storage.download(stored.getRelPath(), "video.mp4", true);
        assertThat(headResp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(headResp.getHeaders().getContentLength()).isEqualTo(large.length);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
        assertThat(limiter.availablePermits()).isEqualTo(1);
        headAttrs.requestCompleted();
        RequestContextHolder.resetRequestAttributes();

        // GET request where getInputStream() is never called -> requestCompleted() must release permit
        MockHttpServletRequest getReq = new MockHttpServletRequest("GET", "/api/classroom/pages/1/file");
        ServletRequestAttributes getAttrs = new ServletRequestAttributes(getReq);
        RequestContextHolder.setRequestAttributes(getAttrs);
        ResponseEntity<Resource> getResp = storage.download(stored.getRelPath(), "video.mp4", true);
        assertThat(getResp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(1);
        assertThat(limiter.availablePermits()).isEqualTo(0);

        getAttrs.requestCompleted();
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
        assertThat(limiter.availablePermits()).isEqualTo(1);
    }

    @Test
    void supportsHttpRangePartialContentResumeAndInvalidRange416() throws Exception {
        LargeFileDownloadLimiter limiter = new LargeFileDownloadLimiter(64 * 1024L, 1, 50L, 0L, 0L);
        FileStorageService storage = newStorage(limiter);
        byte[] large = patternBytes(128 * 1024);
        StoredFile stored = storage.storeBytes(large, "test", "lesson.mp4");

        // 1) Tiny range probe (e.g. video metadata) bypasses concurrency limit
        LargeFileDownloadLimiter.Permit held = limiter.tryAcquire();
        assertThat(held).isNotNull();
        try {
            ResponseEntity<Resource> probe = storage.download(stored.getRelPath(), "lesson.mp4", true, "bytes=100-199", false);
            assertThat(probe.getStatusCode()).isEqualTo(HttpStatus.PARTIAL_CONTENT);
            assertThat(probe.getHeaders().getFirst(HttpHeaders.CONTENT_RANGE)).isEqualTo("bytes 100-199/" + large.length);
            assertThat(probe.getHeaders().getContentLength()).isEqualTo(100L);
            assertThat(readAll(probe.getBody())).isEqualTo(Arrays.copyOfRange(large, 100, 200));
        } finally {
            held.release();
        }

        // 2) Open-ended resume range (>= threshold) uses permit and returns exact trailing bytes
        ResponseEntity<Resource> resume = storage.download(stored.getRelPath(), "lesson.mp4", false, "bytes=65536-", false);
        assertThat(resume.getStatusCode()).isEqualTo(HttpStatus.PARTIAL_CONTENT);
        assertThat(resume.getHeaders().getFirst(HttpHeaders.CONTENT_RANGE)).isEqualTo("bytes 65536-131071/" + large.length);
        assertThat(resume.getHeaders().getContentLength()).isEqualTo(65536L);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(1);
        assertThat(readAll(resume.getBody())).isEqualTo(Arrays.copyOfRange(large, 65536, large.length));
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);

        // 3) Out-of-bounds range returns 416
        ResponseEntity<Resource> invalid = storage.download(stored.getRelPath(), "lesson.mp4", false, "bytes=999999-", false);
        assertThat(invalid.getStatusCode()).isEqualTo(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE);
        assertThat(invalid.getHeaders().getFirst(HttpHeaders.CONTENT_RANGE)).isEqualTo("bytes */" + large.length);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
    }

    @Test
    void enforcesPerStreamAndGlobalBandwidthThrottle() throws Exception {
        // Per-stream limit: 200 KB/s (~20 KB burst), file = 160 KB -> ~140 KB throttled => >= 500 ms
        LargeFileDownloadLimiter perStreamLimiter = new LargeFileDownloadLimiter(
                64 * 1024L, 4, 1000L, 200 * 1024L, 0L);
        FileStorageService s1 = newStorage(perStreamLimiter);
        byte[] data160k = patternBytes(160 * 1024);
        StoredFile f1 = s1.storeBytes(data160k, "test", "stream1.bin");

        long t0 = System.nanoTime();
        ResponseEntity<Resource> r1 = s1.download(f1.getRelPath(), "stream1.bin", false, null, false);
        byte[] out1 = readAll(r1.getBody());
        long singleElapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - t0);
        assertThat(out1).isEqualTo(data160k);
        assertThat(singleElapsedMs).isGreaterThanOrEqualTo(450L);
        assertThat(perStreamLimiter.activeLargeDownloads()).isEqualTo(0);

        // Global total limit: 250 KB/s across 2 concurrent streams (each allowed 1 MB/s individually)
        // 2 * 128 KB = 256 KB total, ~25 KB burst -> ~230 KB throttled at 250 KB/s => >= 650 ms
        LargeFileDownloadLimiter globalLimiter = new LargeFileDownloadLimiter(
                64 * 1024L, 4, 1000L, 1024 * 1024L, 250 * 1024L);
        FileStorageService s2 = newStorage(globalLimiter);
        byte[] data128k = patternBytes(128 * 1024);
        StoredFile f2 = s2.storeBytes(data128k, "test", "stream2.bin");

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            long gt0 = System.nanoTime();
            Callable<byte[]> task = () -> {
                ResponseEntity<Resource> resp = s2.download(f2.getRelPath(), "stream2.bin", false, null, false);
                assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
                return readAll(resp.getBody());
            };
            Future<byte[]> fut1 = pool.submit(task);
            Future<byte[]> fut2 = pool.submit(task);
            assertThat(fut1.get(10, TimeUnit.SECONDS)).isEqualTo(data128k);
            assertThat(fut2.get(10, TimeUnit.SECONDS)).isEqualTo(data128k);
            long globalElapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - gt0);
            assertThat(globalElapsedMs).isGreaterThanOrEqualTo(600L);
            assertThat(globalLimiter.activeLargeDownloads()).isEqualTo(0);
            assertThat(globalLimiter.availablePermits()).isEqualTo(4);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void mockMvcEndToEndRangeDownloadAnd429Release() throws Exception {
        LargeFileDownloadLimiter limiter = new LargeFileDownloadLimiter(64 * 1024L, 1, 50L, 0L, 0L);
        FileStorageService storage = newStorage(limiter);
        byte[] large = patternBytes(96 * 1024);
        StoredFile stored = storage.storeBytes(large, "test", "pack.bin");

        MockMvc mvc = MockMvcBuilders.standaloneSetup(new DownloadController(storage)).build();

        // Full GET through ResourceHttpMessageConverter
        MvcResult full = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/test/download").param("rel", stored.getRelPath()))
                .andReturn();
        assertThat(full.getResponse().getStatus()).isEqualTo(200);
        assertThat(full.getResponse().getHeader(HttpHeaders.ACCEPT_RANGES)).isEqualTo("bytes");
        assertThat(full.getResponse().getContentAsByteArray()).isEqualTo(large);
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);

        // Partial Range GET through ResourceHttpMessageConverter
        MvcResult partial = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/test/download").param("rel", stored.getRelPath())
                        .header(HttpHeaders.RANGE, "bytes=1024-70000"))
                .andReturn();
        assertThat(partial.getResponse().getStatus()).isEqualTo(206);
        assertThat(partial.getResponse().getHeader(HttpHeaders.CONTENT_RANGE)).isEqualTo("bytes 1024-70000/" + large.length);
        assertThat(partial.getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(large, 1024, 70001));
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);

        // Saturated concurrency -> HTTP 429 JSON with Retry-After
        LargeFileDownloadLimiter.Permit held = limiter.tryAcquire();
        assertThat(held).isNotNull();
        try {
            MvcResult busy = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .get("/test/download").param("rel", stored.getRelPath()))
                    .andReturn();
            assertThat(busy.getResponse().getStatus()).isEqualTo(429);
            assertThat(busy.getResponse().getHeader(HttpHeaders.RETRY_AFTER)).isEqualTo("5");
            assertThat(busy.getResponse().getContentAsString(StandardCharsets.UTF_8)).contains("稍后再试");
        } finally {
            held.release();
        }
        assertThat(limiter.activeLargeDownloads()).isEqualTo(0);
    }

    @RestController
    static class DownloadController {
        private final FileStorageService storage;

        DownloadController(FileStorageService storage) {
            this.storage = storage;
        }

        @GetMapping("/test/download")
        public ResponseEntity<Resource> download(@RequestParam String rel) {
            return storage.download(rel, "pack.bin", false);
        }
    }
}
