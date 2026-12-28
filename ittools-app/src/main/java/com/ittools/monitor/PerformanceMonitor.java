package com.ittools.monitor;

import com.fasterxml.jackson.databind.*;
import com.ittools.homework.service.MpAgentService;
import org.apache.coyote.AbstractProtocol;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.embedded.tomcat.TomcatWebServer;
import org.springframework.boot.web.servlet.context.ServletWebServerInitializedEvent;
import com.zaxxer.hikari.*;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import javax.servlet.http.HttpServletResponse;
import javax.sql.DataSource;
import java.io.*;
import java.lang.management.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import java.util.zip.*;
import static java.nio.charset.StandardCharsets.UTF_8;

@RestController
@RequestMapping("/api/admin/performance")
public class PerformanceMonitor {
    static final int MAX_EXPORT_LOG_BYTES = 5 * 1024 * 1024;
    private final ObjectMapper mapper;
    private final DataSource pool;
    private final SimpUserRegistry users;
    private final Path dir;
    private final Path logFile;
    private volatile boolean failed;
    private long count, duration;
    private int highCpu, highHeap;
    private LocalDate cleaned;
    private final java.util.concurrent.atomic.AtomicInteger disconnects = new java.util.concurrent.atomic.AtomicInteger();

    @org.springframework.context.event.EventListener
    public void disconnected(org.springframework.web.socket.messaging.SessionDisconnectEvent event) {
        disconnects.incrementAndGet();
    }

    private final MpAgentService agents;
    private volatile AbstractProtocol<?> protocol;

    @org.springframework.context.event.EventListener
    public void started(ServletWebServerInitializedEvent event) {
        if (event.getWebServer() instanceof TomcatWebServer) {
            Object handler = ((TomcatWebServer)event.getWebServer()).getTomcat().getConnector().getProtocolHandler();
            if (handler instanceof AbstractProtocol) protocol = (AbstractProtocol<?>)handler;
        }
    }

    @Autowired
    public PerformanceMonitor(ObjectMapper mapper, DataSource pool, SimpUserRegistry users, MpAgentService agents,
                              @Value("${logging.file.name:logs/application.log}") String logFilePath) {
        this(mapper, pool, users, agents, Paths.get("logs", "performance"), Paths.get(logFilePath));
    }

    PerformanceMonitor(ObjectMapper mapper, DataSource pool, SimpUserRegistry users, MpAgentService agents,
                       Path dir, Path logFile) {
        this.agents = agents;
        this.mapper = mapper;
        this.pool = pool;
        this.users = users;
        this.dir = dir;
        this.logFile = logFile;
    }

    @Scheduled(initialDelay=5000, fixedDelay=30000)
    public void sample() {
        try {
            LocalDate today = LocalDate.now();
            Files.createDirectories(dir);
            if (!today.equals(cleaned)) {
                try (DirectoryStream<Path> files = Files.newDirectoryStream(dir, "????-??-??.jsonl")) {
                    for (Path file : files) {
                        String name = file.getFileName().toString();
                        if (name.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\.jsonl")
                                && name.compareTo(today.minusDays(29).toString()) < 0) Files.deleteIfExists(file);
                    }
                }
                cleaned = today;
            }
            Map<String,Object> point = collect();
            Path file = file(today);
            if (Files.exists(file) && Files.size(file) >= 15L*1024*1024) throw new IOException("daily limit");
            byte[] bytes = (mapper.writeValueAsString(point)+"\n").getBytes(UTF_8);
            Files.write(file, bytes, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
            failed = false;
        } catch (Exception ex) {
            if (!failed) org.slf4j.LoggerFactory.getLogger(getClass()).warn("Performance sampling failed", ex);
            failed = true;
        }
    }

    private Map<String,Object> collect() throws Exception {
        PerformanceRecorder.Window w = PerformanceRecorder.rotate();
        Map<String,Object> p = new LinkedHashMap<>();
        p.put("time", LocalTime.now().withNano(0).toString());
        p.put("uptime", ManagementFactory.getRuntimeMXBean().getUptime()/60000);
        p.putAll(agents.metrics());
        if (protocol != null && protocol.getExecutor() instanceof org.apache.tomcat.util.threads.ThreadPoolExecutor) {
            org.apache.tomcat.util.threads.ThreadPoolExecutor pool = (org.apache.tomcat.util.threads.ThreadPoolExecutor)protocol.getExecutor();
            int max = pool.getMaximumPoolSize();
            int busy = pool.getActiveCount();
            p.put("httpLimit",max);
            p.put("httpBusy",busy);
            p.put("httpFree",Math.max(0,max-busy));
            p.put("httpQueue",pool.getQueue().size());
            if (busy >= max*0.9) w.event("HTTP 线程紧张",busy+"/"+max,null);
        }
        p.put("threads", ManagementFactory.getThreadMXBean().getThreadCount());
        long cpu = -1, ram = -1;
        OperatingSystemMXBean os = ManagementFactory.getOperatingSystemMXBean();
        if (os instanceof com.sun.management.OperatingSystemMXBean) {
            com.sun.management.OperatingSystemMXBean system = (com.sun.management.OperatingSystemMXBean)os;
            double load = system.getSystemCpuLoad();
            if (load >= 0) cpu = Math.round(load * 100);
            long total = system.getTotalPhysicalMemorySize();
            if (total > 0) ram = 100 - system.getFreePhysicalMemorySize()*100/total;
        }
        p.put("cpu", cpu);
        p.put("ram", ram);
        File disk = dir.toFile();
        long free = disk.getUsableSpace()*100 / Math.max(1,disk.getTotalSpace());
        p.put("disk",free);
        MemoryUsage heap = ManagementFactory.getMemoryMXBean().getHeapMemoryUsage();
        long percent = heap.getMax()>0 ? heap.getUsed()*100/heap.getMax() : -1;
        p.put("heap",percent);
        p.put("used",heap.getUsed()/1048576);
        p.put("capacity",heap.getMax()/1048576);
        long n=0, ms=0;
        for (GarbageCollectorMXBean g : ManagementFactory.getGarbageCollectorMXBeans()) {
            n += Math.max(0,g.getCollectionCount());
            ms += Math.max(0,g.getCollectionTime());
        }
        p.put("gc",n-count);
        p.put("gcMs",ms-duration);
        count=n;
        duration=ms;
        int closed = disconnects.getAndSet(0);
        p.put("disconnects",closed);
        if (closed >= 20) w.event("集中断开",closed+" 次，可能为集体下课",null);
        p.put("users",users.getUserCount());
        p.put("ws",users.getUsers().stream().mapToInt(u->u.getSessions().size()).sum());
        if (pool.isWrapperFor(HikariDataSource.class)) {
            HikariDataSource ds = pool.unwrap(HikariDataSource.class);
            HikariPoolMXBean metrics = ds.getHikariPoolMXBean();
            if (metrics != null) {
                p.put("active",metrics.getActiveConnections());
                p.put("idle",metrics.getIdleConnections());
                p.put("limit",ds.getMaximumPoolSize());
                int waiting=metrics.getThreadsAwaitingConnection();
                p.put("waiters",waiting);
                if (waiting>0) w.event("数据库等待",waiting+" 个线程",null);
            }
        }
        highHeap = percent>=85 ? highHeap+1 : 0;
        highCpu = cpu>=85 ? highCpu+1 : 0;
        if (highHeap>=10) w.event("堆占用高",percent+"%",null);
        if (highCpu>=10) w.event("CPU 持续偏高",cpu+"%",null);
        if (free<10) w.event("磁盘剩余不足",free+"%",null);
        p.put("requests",w.requests);
        p.put("avgMs",w.total/Math.max(w.requests,1));
        p.put("maxMs",w.max);
        p.put("errors",w.errors);
        p.put("slowSql",w.slowSql);
        p.put("dropped",w.dropped);
        p.put("events",w.events);
        p.put("flow",w.flow);
        return p;
    }

    private Path file(LocalDate day) { return dir.resolve(day+".jsonl"); }

    private LocalDate date(String value) {
        LocalDate now = LocalDate.now();
        if (value.isEmpty()) return now;
        for (int i=0;i<30;i++) if (now.minusDays(i).toString().equals(value)) return now.minusDays(i);
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    private List<JsonNode> read(LocalDate date) throws IOException {
        List<JsonNode> points = new ArrayList<>();
        Path path = file(date);
        if (!Files.isRegularFile(path,LinkOption.NOFOLLOW_LINKS)) return points;
        try (BufferedReader reader = Files.newBufferedReader(path,UTF_8)) {
            String line;
            while ((line=reader.readLine()) != null) {
                try {
                    JsonNode row = mapper.readTree(line);
                    if (row != null && row.has("events")) points.add(row);
                } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) { /* interrupted last write */ }
            }
        }
        return points;
    }

    @GetMapping
    public Map<String,Object> history(@RequestParam(defaultValue="") String day) throws IOException {
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("points",read(date(day)));
        result.put("days",IntStream.range(0,30).mapToObj(i->LocalDate.now().minusDays(i))
                .filter(d->Files.isRegularFile(file(d))).collect(Collectors.toList()));
        result.put("failed",failed);
        return result;
    }

    @GetMapping("/export")
    public void export(@RequestParam(defaultValue="") String day, HttpServletResponse response) throws IOException {
        LocalDate selected = date(day);
        List<JsonNode> points = read(selected);
        response.setContentType("application/zip");
        response.setHeader("Cache-Control","no-store");
        response.setHeader("Content-Disposition","attachment; filename=ITtools-"+selected+".zip");
        try (ZipOutputStream zip = new ZipOutputStream(response.getOutputStream())) {
            zip.putNextEntry(new ZipEntry("performance-"+selected+".jsonl"));
            for (JsonNode point : points) zip.write((point.toString()+"\n").getBytes(UTF_8));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("threads-now.txt"));
            zip.write((LocalDateTime.now()+"\n").getBytes(UTF_8));
            for (ThreadInfo info : ManagementFactory.getThreadMXBean().dumpAllThreads(false,false)) {
                zip.write(("\n#"+info.getThreadId()+" "+info.getThreadState()+"\n").getBytes(UTF_8));
                for (StackTraceElement frame : info.getStackTrace()) zip.write(("  "+frame+"\n").getBytes(UTF_8));
            }
            zip.closeEntry();
            writeApplicationLog(zip, selected);
        }
    }

    private void writeApplicationLog(ZipOutputStream zip, LocalDate selected) {
        try {
            byte[] content = collectDayLogTail(selected, MAX_EXPORT_LOG_BYTES);
            if (content == null || content.length == 0) return;
            zip.putNextEntry(new ZipEntry("application-" + selected + ".log"));
            zip.write(content);
            zip.closeEntry();
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("Failed to include application log in export", ex);
        }
    }

    byte[] collectDayLogTail(LocalDate selected, int maxBytes) throws IOException {
        if (logFile == null || maxBytes <= 0) return null;
        Path parent = logFile.toAbsolutePath().getParent();
        String baseName = logFile.getFileName().toString();
        List<Path> sources = new ArrayList<>();
        if (parent != null && Files.isDirectory(parent)) {
            String prefix = baseName + "." + selected + ".";
            List<Path> archived = new ArrayList<>();
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(parent)) {
                for (Path p : stream) {
                    String name = p.getFileName().toString();
                    if (name.startsWith(prefix) && name.endsWith(".gz") && Files.isRegularFile(p, LinkOption.NOFOLLOW_LINKS)) {
                        archived.add(p);
                    }
                }
            }
            archived.sort(Comparator.comparingInt(p -> archiveIndex(p.getFileName().toString(), prefix)));
            sources.addAll(archived);
        }
        if (selected.equals(LocalDate.now()) && Files.isRegularFile(logFile, LinkOption.NOFOLLOW_LINKS)) {
            sources.add(logFile);
        }
        if (sources.isEmpty()) return null;

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        boolean truncated = false;
        byte[] buf = new byte[8192];
        for (Path src : sources) {
            boolean gzip = src.getFileName().toString().endsWith(".gz");
            if (!gzip) {
                long size = Files.size(src);
                long skip = Math.max(0L, size - maxBytes);
                if (skip > 0) {
                    out.reset();
                    truncated = true;
                }
                try (InputStream in = Files.newInputStream(src)) {
                    if (skip > 0) skipFully(in, skip);
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        if (out.size() > maxBytes * 2) {
                            byte[] cur = out.toByteArray();
                            out.reset();
                            out.write(cur, cur.length - maxBytes, maxBytes);
                            truncated = true;
                        }
                    }
                }
            } else {
                try (InputStream in = new GZIPInputStream(Files.newInputStream(src))) {
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        if (out.size() > maxBytes * 2) {
                            byte[] cur = out.toByteArray();
                            out.reset();
                            out.write(cur, cur.length - maxBytes, maxBytes);
                            truncated = true;
                        }
                    }
                }
            }
        }
        byte[] data = out.toByteArray();
        if (data.length > maxBytes) {
            data = Arrays.copyOfRange(data, data.length - maxBytes, data.length);
            truncated = true;
        }
        if (!truncated) return data;
        byte[] header = ("[truncated: showing last " + (maxBytes / 1024) + "KB of application log]\n").getBytes(UTF_8);
        byte[] combined = new byte[header.length + data.length];
        System.arraycopy(header, 0, combined, 0, header.length);
        System.arraycopy(data, 0, combined, header.length, data.length);
        return combined;
    }

    private static int archiveIndex(String name, String prefix) {
        String mid = name.substring(prefix.length(), name.length() - 3);
        try {
            return Integer.parseInt(mid);
        } catch (NumberFormatException ignored) {
            return Integer.MAX_VALUE;
        }
    }

    private static void skipFully(InputStream in, long bytes) throws IOException {
        long remaining = bytes;
        while (remaining > 0) {
            long skipped = in.skip(remaining);
            if (skipped <= 0) {
                if (in.read() == -1) break;
                remaining--;
            } else {
                remaining -= skipped;
            }
        }
    }
}
