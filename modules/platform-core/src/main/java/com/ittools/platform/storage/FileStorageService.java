package com.ittools.platform.storage;

import com.ittools.platform.settings.SystemSettingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.AbstractResource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.multipart.MultipartFile;

import javax.servlet.http.HttpServletRequest;
import java.io.ByteArrayInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.channels.Channels;
import java.nio.channels.SeekableByteChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.YearMonth;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 本地磁盘文件存储（单校机房 LAN 部署）。所有上传文件保存在 ittools.storage.root 下，
 * 数据库只保存相对路径；下载统一经由后端鉴权接口，不直接暴露目录。
 */
@Service
public class FileStorageService {
    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);
    private static final MediaType JSON_UTF8 = MediaType.parseMediaType("application/json;charset=UTF-8");
    private static final byte[] BUSY_JSON =
            "{\"code\":429,\"message\":\"当前大文件下载人数较多，请稍后再试\",\"data\":null}".getBytes(StandardCharsets.UTF_8);

    private final Path root;
    private final SystemSettingService settings;
    private final LargeFileDownloadLimiter downloadLimiter;

    public FileStorageService(String root, SystemSettingService settings) {
        this(root, settings, new LargeFileDownloadLimiter());
    }

    @Autowired
    public FileStorageService(@Value("${ittools.storage.root:data/storage}") String root,
                              SystemSettingService settings,
                              LargeFileDownloadLimiter downloadLimiter) {
        this.root = Paths.get(root).toAbsolutePath().normalize();
        this.settings = settings;
        this.downloadLimiter = downloadLimiter == null ? new LargeFileDownloadLimiter() : downloadLimiter;
    }

    public Path root() {
        return root;
    }

    public LargeFileDownloadLimiter downloadLimiter() {
        return downloadLimiter;
    }

    public StoredFile store(MultipartFile file, String category) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("请选择要上传的文件");
        }
        long maxBytes = settings.getInt(SystemSettingService.UPLOAD_MAX_MB) * 1024L * 1024L;
        if (file.getSize() > maxBytes) {
            throw new IllegalArgumentException("文件超过上传大小限制（" + settings.getInt(SystemSettingService.UPLOAD_MAX_MB) + "MB）");
        }
        try (InputStream in = file.getInputStream()) {
            return store(in, file.getSize(), category, file.getOriginalFilename());
        } catch (IOException e) {
            throw new IllegalStateException("文件保存失败：" + e.getMessage());
        }
    }

    public StoredFile store(InputStream in, long size, String category, String originalName) {
        String name = cleanName(originalName);
        String ext = extensionOf(name);
        if (settings.isBlockedExtension(ext)) {
            throw new IllegalArgumentException("不允许上传该类型的文件：." + ext);
        }
        String rel = category + "/" + YearMonth.now() + "/" + UUID.randomUUID().toString().replace("-", "")
                + (ext.isEmpty() ? "" : "." + ext);
        Path target = resolve(rel);
        try {
            Files.createDirectories(target.getParent());
            long written = Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            return new StoredFile(rel, name, size > 0 ? size : written, ext);
        } catch (IOException e) {
            throw new IllegalStateException("文件保存失败：" + e.getMessage());
        }
    }

    public StoredFile storeBytes(byte[] data, String category, String originalName) {
        return store(new ByteArrayInputStream(data), data.length, category, originalName);
    }

    public Path resolve(String relPath) {
        Path p = root.resolve(relPath).normalize();
        if (!p.startsWith(root)) {
            throw new IllegalArgumentException("非法文件路径");
        }
        return p;
    }

    public void delete(String relPath) {
        if (relPath == null || relPath.isEmpty()) return;
        try {
            Files.deleteIfExists(resolve(relPath));
        } catch (IOException ignored) {
            // 删除失败不影响业务数据
        }
    }

    public ResponseEntity<Resource> download(String relPath, String downloadName, boolean inline) {
        String rangeHeader = null;
        boolean headOnly = false;
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes) {
            HttpServletRequest req = ((ServletRequestAttributes) attrs).getRequest();
            if (req != null) {
                rangeHeader = req.getHeader(HttpHeaders.RANGE);
                headOnly = "HEAD".equalsIgnoreCase(req.getMethod());
            }
        }
        return download(relPath, downloadName, inline, rangeHeader, headOnly);
    }

    public ResponseEntity<Resource> download(String relPath, String downloadName, boolean inline,
                                             String rangeHeader, boolean headOnly) {
        Path p = resolve(relPath);
        if (!Files.exists(p) || !Files.isRegularFile(p)) {
            throw new IllegalArgumentException("文件不存在");
        }
        long fileLength;
        try {
            fileLength = Files.size(p);
        } catch (IOException e) {
            throw new IllegalStateException("无法读取文件大小：" + e.getMessage());
        }

        String name = downloadName == null ? p.getFileName().toString() : downloadName;
        MediaType type = MediaTypeFactory.getMediaType(name).orElse(MediaType.APPLICATION_OCTET_STREAM);
        ContentDisposition cd = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(name, StandardCharsets.UTF_8).build();

        boolean hasRange = rangeHeader != null && !rangeHeader.trim().isEmpty();
        if (fileLength == 0L) {
            if (hasRange) {
                return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                        .header(HttpHeaders.CONTENT_RANGE, "bytes */0")
                        .build();
            }
            return ResponseEntity.ok()
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                    .contentType(type)
                    .contentLength(0L)
                    .body(new FileSystemResource(p));
        }

        long start = 0L;
        long end = fileLength - 1L;
        boolean partial = false;
        if (hasRange) {
            List<HttpRange> ranges;
            try {
                ranges = HttpRange.parseRanges(rangeHeader);
            } catch (IllegalArgumentException ex) {
                return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                        .header(HttpHeaders.CONTENT_RANGE, "bytes */" + fileLength)
                        .build();
            }
            if (ranges.size() == 1) {
                HttpRange range = ranges.get(0);
                start = range.getRangeStart(fileLength);
                end = range.getRangeEnd(fileLength);
                if (start < 0L || start >= fileLength || end < start) {
                    return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                            .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                            .header(HttpHeaders.CONTENT_RANGE, "bytes */" + fileLength)
                            .build();
                }
                partial = true;
            }
        }

        long transferLength = end - start + 1L;
        boolean throttleLarge = !headOnly && downloadLimiter.isLargeTransfer(fileLength, transferLength);
        LargeFileDownloadLimiter.Permit permit = null;
        if (throttleLarge) {
            permit = downloadLimiter.tryAcquire();
            if (permit == null) {
                log.warn("Large file download rejected (429): name={}, fileBytes={}, transferBytes={}, active={}/{}",
                        name, fileLength, transferLength,
                        downloadLimiter.activeLargeDownloads(), downloadLimiter.maxConcurrentLarge());
                return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                        .header(HttpHeaders.RETRY_AFTER, "5")
                        .contentType(JSON_UTF8)
                        .contentLength(BUSY_JSON.length)
                        .body(new ByteArrayResource(BUSY_JSON));
            }
            registerPermitCleanup(permit);
        }

        Resource body;
        if (throttleLarge) {
            body = new RangedFileResource(p, name, start, transferLength,
                    permit, permit.newPerStreamLimiter(), permit.globalLimiter());
        } else if (partial) {
            body = new RangedFileResource(p, name, start, transferLength, null, null, null);
        } else {
            body = new FileSystemResource(p);
        }

        ResponseEntity.BodyBuilder builder = (partial
                ? ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                        .header(HttpHeaders.CONTENT_RANGE, "bytes " + start + "-" + end + "/" + fileLength)
                : ResponseEntity.ok())
                .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .contentType(type)
                .contentLength(transferLength);
        return builder.body(body);
    }

    private static void registerPermitCleanup(LargeFileDownloadLimiter.Permit permit) {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes) {
            attrs.registerDestructionCallback(
                    "ittools.largeDownloadPermit." + System.identityHashCode(permit),
                    permit::release,
                    RequestAttributes.SCOPE_REQUEST);
        }
    }

    public static String extensionOf(String name) {
        if (name == null) return "";
        int i = name.lastIndexOf('.');
        return i < 0 ? "" : name.substring(i + 1).toLowerCase(Locale.ROOT);
    }

    private static String cleanName(String n) {
        if (n == null || n.trim().isEmpty()) return "file";
        String s = n.replace('\\', '/');
        return s.substring(s.lastIndexOf('/') + 1);
    }

    static final class RangedFileResource extends AbstractResource {
        private final Path path;
        private final String filename;
        private final long start;
        private final long length;
        private final LargeFileDownloadLimiter.Permit permit;
        private final ByteRateLimiter perStreamLimiter;
        private final ByteRateLimiter globalLimiter;

        RangedFileResource(Path path, String filename, long start, long length,
                           LargeFileDownloadLimiter.Permit permit,
                           ByteRateLimiter perStreamLimiter,
                           ByteRateLimiter globalLimiter) {
            this.path = path;
            this.filename = filename;
            this.start = start;
            this.length = length;
            this.permit = permit;
            this.perStreamLimiter = perStreamLimiter;
            this.globalLimiter = globalLimiter;
        }

        @Override
        public String getDescription() {
            return "file [" + path + "] range [" + start + ", +" + length + "]";
        }

        @Override
        public boolean exists() {
            return Files.exists(path);
        }

        @Override
        public boolean isReadable() {
            return Files.isReadable(path);
        }

        @Override
        public long contentLength() {
            return length;
        }

        @Override
        public long lastModified() throws IOException {
            return Files.getLastModifiedTime(path).toMillis();
        }

        @Override
        public String getFilename() {
            return filename;
        }

        @Override
        public InputStream getInputStream() throws IOException {
            SeekableByteChannel channel = null;
            try {
                channel = Files.newByteChannel(path, StandardOpenOption.READ);
                if (start > 0L) {
                    channel.position(start);
                }
                return new BoundedThrottledInputStream(
                        Channels.newInputStream(channel),
                        length,
                        perStreamLimiter,
                        globalLimiter,
                        permit);
            } catch (IOException | RuntimeException ex) {
                if (channel != null) {
                    try {
                        channel.close();
                    } catch (IOException ignored) {
                        // ignore close failure on error path
                    }
                }
                if (permit != null) {
                    permit.release();
                }
                throw ex;
            }
        }
    }

    static final class BoundedThrottledInputStream extends FilterInputStream {
        private long remaining;
        private final ByteRateLimiter perStreamLimiter;
        private final ByteRateLimiter globalLimiter;
        private final LargeFileDownloadLimiter.Permit permit;
        private final AtomicBoolean closed = new AtomicBoolean(false);

        BoundedThrottledInputStream(InputStream in, long length,
                                    ByteRateLimiter perStreamLimiter,
                                    ByteRateLimiter globalLimiter,
                                    LargeFileDownloadLimiter.Permit permit) {
            super(in);
            this.remaining = length;
            this.perStreamLimiter = perStreamLimiter;
            this.globalLimiter = globalLimiter;
            this.permit = permit;
        }

        @Override
        public int read() throws IOException {
            if (remaining <= 0L) {
                return -1;
            }
            int b = super.read();
            if (b != -1) {
                remaining--;
                throttle(1);
            }
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (len == 0) {
                return 0;
            }
            if (remaining <= 0L) {
                return -1;
            }
            int toRead = (int) Math.min(len, remaining);
            int n = super.read(b, off, toRead);
            if (n > 0) {
                remaining -= n;
                throttle(n);
            }
            return n;
        }

        private void throttle(int bytes) throws IOException {
            if (perStreamLimiter != null) {
                perStreamLimiter.acquire(bytes);
            }
            if (globalLimiter != null) {
                globalLimiter.acquire(bytes);
            }
        }

        @Override
        public void close() throws IOException {
            if (closed.compareAndSet(false, true)) {
                try {
                    super.close();
                } finally {
                    if (permit != null) {
                        permit.release();
                    }
                }
            }
        }
    }
}
