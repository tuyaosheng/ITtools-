package com.ittools.platform.storage;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 大文件下载并发隔离与出口限速器：
 * <ul>
 *   <li>小于阈值的文件完全不限制，保证课件图片、作业、小附件及普通课堂接口零影响；</li>
 *   <li>超过阈值的大文件（且非极小 Range 探测）进入全局并发信号量与单路/总出口限速，
 *       避免全班并发拉取百兆文件打满网卡出口、连带拖慢其他机房普通接口与 WebSocket。</li>
 * </ul>
 */
@Component
public class LargeFileDownloadLimiter {
    public static final long DEFAULT_THRESHOLD_MB = 10L;
    public static final int DEFAULT_MAX_CONCURRENT = 8;
    public static final long DEFAULT_ACQUIRE_TIMEOUT_MS = 3000L;
    public static final double DEFAULT_PER_STREAM_MB_PER_SEC = 5.0;
    public static final double DEFAULT_TOTAL_MB_PER_SEC = 40.0;
    private static final long BYTES_PER_MB = 1024L * 1024L;
    /** 极小 Range 探测上限（如视频播放器读取元数据头部），放行以免拖动进度或起播卡顿。 */
    private static final long TINY_RANGE_PROBE_MAX_BYTES = 256L * 1024L;

    private final long largeFileThresholdBytes;
    private final int maxConcurrentLarge;
    private final long acquireTimeoutMs;
    private final long perStreamBytesPerSec;
    private final long totalBytesPerSec;
    private final Semaphore semaphore;
    private final ByteRateLimiter globalLimiter;
    private final AtomicInteger activeCount = new AtomicInteger(0);

    public LargeFileDownloadLimiter() {
        this(DEFAULT_THRESHOLD_MB * BYTES_PER_MB,
                DEFAULT_MAX_CONCURRENT,
                DEFAULT_ACQUIRE_TIMEOUT_MS,
                Math.round(DEFAULT_PER_STREAM_MB_PER_SEC * BYTES_PER_MB),
                Math.round(DEFAULT_TOTAL_MB_PER_SEC * BYTES_PER_MB));
    }

    @Autowired
    public LargeFileDownloadLimiter(
            @Value("${ittools.download.large-file-threshold-mb:10}") long largeFileThresholdMb,
            @Value("${ittools.download.max-concurrent-large:8}") int maxConcurrentLarge,
            @Value("${ittools.download.acquire-timeout-ms:3000}") long acquireTimeoutMs,
            @Value("${ittools.download.per-stream-mb-per-sec:5}") double perStreamMbPerSec,
            @Value("${ittools.download.total-mb-per-sec:40}") double totalMbPerSec) {
        this(largeFileThresholdMb <= 0 ? 0L : largeFileThresholdMb * BYTES_PER_MB,
                maxConcurrentLarge,
                Math.max(0L, acquireTimeoutMs),
                perStreamMbPerSec <= 0 ? 0L : Math.round(perStreamMbPerSec * BYTES_PER_MB),
                totalMbPerSec <= 0 ? 0L : Math.round(totalMbPerSec * BYTES_PER_MB));
    }

    public LargeFileDownloadLimiter(long largeFileThresholdBytes,
                                    int maxConcurrentLarge,
                                    long acquireTimeoutMs,
                                    long perStreamBytesPerSec,
                                    long totalBytesPerSec) {
        this.largeFileThresholdBytes = Math.max(0L, largeFileThresholdBytes);
        this.maxConcurrentLarge = Math.max(0, maxConcurrentLarge);
        this.acquireTimeoutMs = Math.max(0L, acquireTimeoutMs);
        this.perStreamBytesPerSec = Math.max(0L, perStreamBytesPerSec);
        this.totalBytesPerSec = Math.max(0L, totalBytesPerSec);
        this.semaphore = this.maxConcurrentLarge > 0 ? new Semaphore(this.maxConcurrentLarge, true) : null;
        this.globalLimiter = this.totalBytesPerSec > 0L ? new ByteRateLimiter(this.totalBytesPerSec) : null;
    }

    public boolean isLargeTransfer(long fileLength, long transferLength) {
        if (largeFileThresholdBytes <= 0L) {
            return false;
        }
        long minRangeForLimit = Math.min(TINY_RANGE_PROBE_MAX_BYTES, largeFileThresholdBytes);
        return fileLength >= largeFileThresholdBytes && transferLength >= minRangeForLimit;
    }

    public Permit tryAcquire() {
        if (semaphore == null) {
            activeCount.incrementAndGet();
            return new Permit(false);
        }
        try {
            boolean acquired = acquireTimeoutMs > 0L
                    ? semaphore.tryAcquire(acquireTimeoutMs, TimeUnit.MILLISECONDS)
                    : semaphore.tryAcquire();
            if (!acquired) {
                return null;
            }
            activeCount.incrementAndGet();
            return new Permit(true);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
    }

    public long largeFileThresholdBytes() {
        return largeFileThresholdBytes;
    }

    public int maxConcurrentLarge() {
        return maxConcurrentLarge;
    }

    public int activeLargeDownloads() {
        return activeCount.get();
    }

    public int availablePermits() {
        return semaphore == null ? Integer.MAX_VALUE : semaphore.availablePermits();
    }

    public long perStreamBytesPerSec() {
        return perStreamBytesPerSec;
    }

    public long totalBytesPerSec() {
        return totalBytesPerSec;
    }

    public final class Permit {
        private final boolean usesSemaphore;
        private final AtomicBoolean released = new AtomicBoolean(false);

        private Permit(boolean usesSemaphore) {
            this.usesSemaphore = usesSemaphore;
        }

        public ByteRateLimiter newPerStreamLimiter() {
            return perStreamBytesPerSec > 0L ? new ByteRateLimiter(perStreamBytesPerSec) : null;
        }

        public ByteRateLimiter globalLimiter() {
            return globalLimiter;
        }

        public void release() {
            if (released.compareAndSet(false, true)) {
                activeCount.decrementAndGet();
                if (usesSemaphore && semaphore != null) {
                    semaphore.release();
                }
            }
        }

        public boolean isReleased() {
            return released.get();
        }
    }
}
