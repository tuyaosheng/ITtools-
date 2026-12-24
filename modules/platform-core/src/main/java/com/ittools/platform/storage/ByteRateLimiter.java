package com.ittools.platform.storage;

import java.io.IOException;
import java.io.InterruptedIOException;
import java.util.concurrent.locks.LockSupport;

/**
 * 轻量级字节速率限制器（平滑令牌桶，Java 8 零第三方依赖）。
 * 仅在更新令牌状态时短暂加锁，真正等待发生在锁外，支持多线程共享总带宽上限。
 */
public final class ByteRateLimiter {
    private final long bytesPerSecond;
    private final double bytesPerNano;
    private final double maxBurstBytes;
    private double storedBytes;
    private long nextFreeNanos;

    public ByteRateLimiter(long bytesPerSecond) {
        this.bytesPerSecond = bytesPerSecond;
        if (bytesPerSecond <= 0L) {
            this.bytesPerNano = 0.0;
            this.maxBurstBytes = 0.0;
            this.storedBytes = 0.0;
            this.nextFreeNanos = 0L;
        } else {
            this.bytesPerNano = bytesPerSecond / 1_000_000_000.0;
            double burst = bytesPerSecond * 0.1;
            if (burst > 512.0 * 1024.0) {
                burst = 512.0 * 1024.0;
            }
            if (burst < 4096.0) {
                burst = Math.min(4096.0, bytesPerSecond);
            }
            this.maxBurstBytes = burst;
            this.storedBytes = burst;
            this.nextFreeNanos = System.nanoTime();
        }
    }

    public long bytesPerSecond() {
        return bytesPerSecond;
    }

    public void acquire(int bytes) throws IOException {
        if (bytesPerNano <= 0.0 || bytes <= 0) {
            return;
        }
        long waitNanos;
        synchronized (this) {
            long now = System.nanoTime();
            if (now > nextFreeNanos) {
                double refilled = (now - nextFreeNanos) * bytesPerNano;
                storedBytes = Math.min(maxBurstBytes, storedBytes + refilled);
                nextFreeNanos = now;
            }
            waitNanos = Math.max(0L, nextFreeNanos - now);
            double spent = Math.min(bytes, storedBytes);
            double fresh = bytes - spent;
            long freshNanos = fresh > 0.0 ? (long) Math.ceil(fresh / bytesPerNano) : 0L;
            storedBytes -= spent;
            nextFreeNanos += freshNanos;
        }
        if (waitNanos > 0L) {
            sleepNanos(waitNanos);
        }
    }

    private static void sleepNanos(long nanos) throws InterruptedIOException {
        long deadline = System.nanoTime() + nanos;
        long remaining = nanos;
        while (remaining > 0L) {
            LockSupport.parkNanos(remaining);
            if (Thread.interrupted()) {
                Thread.currentThread().interrupt();
                throw new InterruptedIOException("Download rate limiter interrupted");
            }
            remaining = deadline - System.nanoTime();
        }
    }
}
