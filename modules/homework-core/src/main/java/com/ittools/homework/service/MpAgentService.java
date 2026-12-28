package com.ittools.homework.service;

import com.ittools.platform.storage.FileStorageService;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import com.ittools.platform.web.ApiResponse;
import org.springframework.web.context.request.async.DeferredResult;
import org.springframework.scheduling.annotation.Scheduled;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;


/**
 * 掌控板助手（学生机上的小程序）：像 Mind+ 上传模式一样，在学生机本机编译 C++ 并写进掌控板。
 * <ul>
 *   <li>助手按 IP 认人：它从哪台电脑连上来，就只领那台电脑上登录的学生（或老师）发的任务；</li>
 *   <li>助手长轮询领任务、回报进度；状态只放内存（重启平台后助手会自动重新连上）；</li>
 *   <li>Mind+ 自己的掌控板 / Wi-Fi / MQTT 积木代码生成文件（main.js）由助手从学生机的 Mind+ 里读来交给平台，
 *       平台只收下面登记过 SHA-256 的版本（这些文件会在学生浏览器里运行，不能让人随便换），也会先找教师机本机的 Mind+。</li>
 *   <li>行空板：助手用网线（USB 虚拟网卡，板子地址 10.1.2.3）SSH 连上板子，把 Python 程序传上去运行，输出送回平台；
 *       程序一直跑到学生点“停止”、发了新程序或关掉网页（20 秒没来看进度）为止。</li>
 * </ul>
 */
@Service
public class MpAgentService {
    /** Mind+ 2.0.7 的掌控板设备和网络扩展（名字 → main.js 的 SHA-256）。 */
    public static final Map<String, String> MINDPLUS_FILES;
    static {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("dev-DFRobot-handpyEsp32@0.0.6", "a92df8b0c7ce9ffedd0bc53a11d3c2e3e019956df4c1ae28340030e7b92ffed6");
        m.put("ext-DFRobot-MQTT@0.0.4", "ab958031d086538fe480b33d05f78bb982cea963fb55ac75bb11a6e980f904a8");
        m.put("ext-DFRobot-WIFI@0.0.5", "59db3d5a86a0a891eb2bafccbd6386bcdddfe31f6b09e90b510659dbce367c28");
        MINDPLUS_FILES = Collections.unmodifiableMap(m);
    }
    static final long ONLINE_MS = 45_000;
    static final int MAX_CODE = 200_000;
    static final int MAX_LOG = 60_000;
    static final long CLIENT_GONE_MS = 20_000;

    private final FileStorageService storage;
    private final Map<String, Agent> agents = new ConcurrentHashMap<>();
    // One deliverable request per IP. Replaced requests wait out their own timeout
    // instead of forcing two old clients into an immediate reconnect loop.
    private final Map<String, Pending> waiting = new HashMap<>();
    private final Map<String, Job> queued = new HashMap<>();
    private final Map<String, Integer> connections = new HashMap<>();
    private volatile List<String> missing;
    private volatile long refreshAt;

    private static class Pending {
        final DeferredResult<ApiResponse<Map<String,Object>>> result;
        final List<String> need;
        Pending(long ms, List<String> need) {
            this.need = need;
            result = new DeferredResult<>(ms, ApiResponse.ok(Collections.singletonMap("need",need)));
        }
    }
    private final Map<String, Job> jobs = new ConcurrentHashMap<>();

    public MpAgentService(FileStorageService storage) {
        this.storage = storage;
    }

    static final class Agent {
        String ip;
        String version;
        boolean mindplus;
        String port;
        String note;
        String unihiker;   // 连得上的行空板地址（连不上为 null）
        volatile long lastSeen;
    }

    static final class Job {
        String id;
        String ip;
        Long userId;
        String code;
        String kind = "handpy";   // handpy：编译写进掌控板；unihiker：传到行空板运行
        volatile boolean stop;    // 学生点了停止（或发了新程序）
        volatile long clientSeen = System.currentTimeMillis();
        volatile String status = "QUEUED";   // QUEUED / TAKEN / COMPILING / UPLOADING / RUNNING / DONE / STOPPED / FAILED
        volatile String message = "排队中";
        final StringBuilder log = new StringBuilder();
        long created = System.currentTimeMillis();
        volatile long updated = created;
    }

    // ---------------- 助手 ----------------

    /** 助手长轮询：报到（版本、有没有 Mind+、板子在哪个串口），等最多 waitSeconds 秒领一个任务。 */
    public DeferredResult<ApiResponse<Map<String,Object>>> poll(String ip, String version, boolean mindplus,
            String port, String note, String unihiker, int waitSeconds) {
        Pending request = new Pending(1000L * Math.max(1, Math.min(waitSeconds,25)), missingFiles());
        synchronized (this) {
            register(ip, version, mindplus, port, note, unihiker, waitSeconds, request);
        }
        return request.result;
    }

    private void register(String ip, String version, boolean mindplus, String port, String note,
                          String unihiker, int waitSeconds, Pending request) {
        Agent a = agents.computeIfAbsent(ip, k -> new Agent());
        a.ip = ip;
        a.version = cut(version, 40);
        a.mindplus = mindplus;
        a.port = cut(port, 40);
        a.note = cut(note, 200);
        a.unihiker = unihiker == null || unihiker.trim().isEmpty() ? null : cut(unihiker.trim(), 60);
        a.lastSeen = System.currentTimeMillis();
        if (waitSeconds <= 0) {
            if (!deliver(ip, request)) request.result.setResult(ApiResponse.ok(Collections.singletonMap("need",request.need)));
            return;
        }
        if (connections.getOrDefault(ip,0) >= 2) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS);
        }
        connections.merge(ip,1,Integer::sum);
        request.result.onCompletion(() -> finished(ip, request));
        waiting.put(ip, request);
        if (deliver(ip,request)) waiting.remove(ip,request);
    }

    private synchronized void finished(String ip, Pending request) {
        waiting.remove(ip,request);
        connections.computeIfPresent(ip,(key,n)->n<=1 ? null : n-1);
    }

    // Called under the same lock as registration, cancellation and submission.
    private boolean deliver(String ip, Pending request) {
        Job j = queued.get(ip);
        if (j == null || !"QUEUED".equals(j.status)) return false;
        Map<String,Object> job = new LinkedHashMap<>();
        job.put("id",j.id);
        job.put("code",j.code);
        job.put("kind",j.kind);
        Map<String,Object> response = new LinkedHashMap<>();
        response.put("need",request.need);
        response.put("job",job);
        // A timeout may win this race. Keep the job for the next request in that case.
        if (!request.result.setResult(ApiResponse.ok(response))) return false;
        queued.remove(ip);
        j.status = "TAKEN";
        j.message = "助手已收到";
        j.updated = System.currentTimeMillis();
        return true;
    }

    public synchronized Set<String> onlineIps() {
        Set<String> ips = new HashSet<>();
        long now = System.currentTimeMillis();
        agents.forEach((ip,a)->{ if (now-a.lastSeen < ONLINE_MS) ips.add(ip); });
        return ips;
    }

    public synchronized Map<String,Integer> metrics() {
        Map<String,Integer> m = new LinkedHashMap<>();
        m.put("agentOnline",onlineIps().size());
        m.put("agentWaiting",waiting.size());
        m.put("agentDuplicates",(int)connections.values().stream().filter(n->n>1).count());
        m.put("agentBusy",(int)jobs.values().stream().filter(j->"COMPILING".equals(j.status)
                || "UPLOADING".equals(j.status)).filter(j->System.currentTimeMillis()-j.updated<180000).count());
        return m;
    }

    public synchronized void cancelQueued(String ip) {
        Job j = queued.remove(ip);
        if (j != null) {
            j.status = "STOPPED";
            j.message = "机房已禁用助手";
        }
    }

    /** 助手回报进度：status、要追加的日志、给学生看的一句话。返回 stop=true 表示要停下（行空板程序）。 */
    public synchronized Map<String, Object> progress(String ip, String jobId, String status, String log, String message) {
        Job j = jobs.get(jobId);
        if (j == null || !j.ip.equals(ip)) throw new IllegalArgumentException("没有这个任务");
        if (status != null && status.matches("COMPILING|UPLOADING|RUNNING|DONE|STOPPED|FAILED")) j.status = status;
        if (message != null) j.message = cut(message, 300);
        if (log != null && !log.isEmpty()) {
            synchronized (j.log) {
                j.log.append(log);
                if (j.log.length() > MAX_LOG) j.log.delete(0, j.log.length() - MAX_LOG);
            }
        }
        j.updated = System.currentTimeMillis();
        Agent a = agents.get(ip);
        if (a != null) a.lastSeen = System.currentTimeMillis();
        // 学生关掉网页（20 秒没来看进度）也停下，免得板子上的程序没人管
        boolean stop = j.stop || System.currentTimeMillis() - j.clientSeen > CLIENT_GONE_MS;
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("stop", stop);
        return r;
    }

    /** 助手交来 Mind+ 的 main.js：只收登记过的版本。 */
    public void putMindplusFile(String name, byte[] data) {
        String want = MINDPLUS_FILES.get(name);
        if (want == null) throw new IllegalArgumentException("不认识的文件：" + name);
        if (data == null || data.length > 2_000_000 || !want.equals(sha256(data))) throw new IllegalArgumentException("文件内容和 Mind+ 2.0.7 的不一样，没有收下");
        try {
            Path p = mindplusDir().resolve(name + ".js");
            Files.createDirectories(p.getParent());
            Path tmp = p.resolveSibling(name + ".js.tmp");
            Files.write(tmp, data);
            Files.move(tmp, p, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            refreshAt = 0;
        } catch (IOException e) {
            throw new IllegalStateException("保存失败：" + e.getMessage());
        }
    }

    /** 编辑器取 Mind+ 的 main.js（没有返回 null）。 */
    public byte[] getMindplusFile(String name) {
        String want = MINDPLUS_FILES.get(name);
        if (want == null) return null;
        for (Path p : candidates(name)) {
            try {
                if (Files.isRegularFile(p)) {
                    byte[] d = Files.readAllBytes(p);
                    if (want.equals(sha256(d))) return d;
                }
            } catch (IOException ignored) {
                // 下一个
            }
        }
        return null;
    }

    private final Object fileLock = new Object();
    public List<String> missingFiles() {
        if (System.currentTimeMillis() < refreshAt) return missing;
        synchronized (fileLock) {
            if (System.currentTimeMillis() >= refreshAt) {
                missing = Collections.unmodifiableList(scanFiles());
                refreshAt = System.currentTimeMillis() + 15000;
            }
            return missing;
        }
    }

    private List<String> scanFiles() {
        List<String> r = new ArrayList<>();
        for (String n : MINDPLUS_FILES.keySet()) if (getMindplusFile(n) == null) r.add(n);
        return r;
    }

    private List<Path> candidates(String name) {
        List<Path> r = new ArrayList<>();
        r.add(mindplusDir().resolve(name + ".js"));
        // 教师机本机装了 Mind+（下载过掌控板和网络扩展）也可以直接用
        String la = System.getenv("LOCALAPPDATA");
        if (la != null) {
            Path up = Paths.get(la, "mind+", "download", "upload");
            r.add(up.resolve(name.startsWith("dev-") ? "devices" : "extensions").resolve(name).resolve("main.js"));
        }
        return r;
    }

    private Path mindplusDir() {
        return storage.root().resolve("mindplus").toAbsolutePath().normalize();
    }

    // ---------------- 学生 / 老师（浏览器）----------------

    /** 这台电脑上的助手在不在。 */
    public Map<String, Object> status(String ip) {
        Map<String, Object> r = new LinkedHashMap<>();
        Agent a = agents.get(ip);
        boolean online = a != null && System.currentTimeMillis() - a.lastSeen < ONLINE_MS;
        r.put("online", online);
        r.put("mindplus", online && a.mindplus);
        r.put("port", online ? a.port : null);
        r.put("version", online ? a.version : null);
        r.put("note", online ? a.note : null);
        r.put("unihiker", online ? a.unihiker : null);
        List<String> files = new ArrayList<>();
        for (String n : MINDPLUS_FILES.keySet()) if (!missingFiles().contains(n)) files.add(n);
        r.put("files", files);
        r.put("ip", ip);
        return r;
    }

    public Map<String, Object> submit(String ip, Long userId, String code) {
        return submit(ip, userId, code, null);
    }

    public synchronized Map<String, Object> submit(String ip, Long userId, String code, String kind) {
        if (code == null || code.trim().isEmpty()) throw new IllegalArgumentException("没有代码");
        if (code.length() > MAX_CODE) throw new IllegalArgumentException("代码太长了");
        boolean uh = "unihiker".equals(kind);
        Agent a = agents.get(ip);
        if (a == null || System.currentTimeMillis() - a.lastSeen >= ONLINE_MS) throw new IllegalStateException("这台电脑上的掌控板助手没有打开");
        if (uh && a.unihiker == null) throw new IllegalStateException("助手没连上行空板：请用数据线插好行空板，等板子开机（屏幕亮）后再试");
        if (!uh && !a.mindplus) throw new IllegalStateException("这台电脑上没找到 Mind+ 的编译工具");
        // 板子上还在跑的程序停掉（助手停好后才会领新任务）
        for (Job old : jobs.values()) {
            if (old.ip.equals(ip) && ("TAKEN".equals(old.status) || "RUNNING".equals(old.status) || "UPLOADING".equals(old.status))) old.stop = true;
        }
        // 同一台电脑只留最新的一个：之前还在排队的作废
        Job previous = queued.remove(ip);
        if (previous != null && "QUEUED".equals(previous.status)) {
            previous.status = "FAILED";
            previous.message = "已被新的上传代替";
        }
        Job j = new Job();
        j.id = UUID.randomUUID().toString().replace("-", "");
        j.ip = ip;
        j.userId = userId;
        j.code = code;
        j.kind = uh ? "unihiker" : "handpy";
        jobs.put(j.id, j);
        queued.put(ip,j);
        Map<String,Object> submitted = view(j,0);
        Pending request = waiting.remove(ip);
        if (request != null) deliver(ip,request);
        return submitted;
    }

    public synchronized Map<String, Object> job(String ip, Long userId, String id, int logFrom) {
        Job j = jobs.get(id);
        if (j == null || !j.ip.equals(ip) || (j.userId != null && !j.userId.equals(userId))) throw new IllegalArgumentException("没有这个任务");
        // 助手长时间没回音
        long now = System.currentTimeMillis();
        j.clientSeen = now;
        if (("QUEUED".equals(j.status) || "TAKEN".equals(j.status)) && now - j.updated > 60_000) {
            j.status = "FAILED";
            j.message = "掌控板助手没有回应，请看看学生机上的助手窗口";
        } else if (("COMPILING".equals(j.status) || "UPLOADING".equals(j.status)) && now - j.updated > 180_000) {
            j.status = "FAILED";
            j.message = "编译或上传超时";
        } else if ("RUNNING".equals(j.status) && now - j.updated > 30_000) {
            j.status = "FAILED";
            j.message = "助手没有回应（行空板拔掉了？）";
        }
        return view(j, logFrom);
    }

    /** 学生点“停止”：排队中的直接作废，板子上在跑的让助手停下。 */
    public synchronized Map<String, Object> stop(String ip, Long userId, String id) {
        Job j = jobs.get(id);
        if (j == null || !j.ip.equals(ip) || (j.userId != null && !j.userId.equals(userId))) throw new IllegalArgumentException("没有这个任务");
        queued.remove(ip,j);
        j.stop = true;
        if ("QUEUED".equals(j.status)) {
            j.status = "STOPPED";
            j.message = "已停止";
            j.updated = System.currentTimeMillis();
        }
        return view(j, Integer.MAX_VALUE);
    }

    private Map<String, Object> view(Job j, int logFrom) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", j.id);
        r.put("status", j.status);
        r.put("message", j.message);
        r.put("kind", j.kind);
        String log;
        synchronized (j.log) {
            log = j.log.toString();
        }
        int from = Math.max(0, Math.min(logFrom, log.length()));
        r.put("log", log.substring(from));
        r.put("logEnd", log.length());
        r.put("updatedAt", Instant.ofEpochMilli(j.updated).toString());
        return r;
    }

    @Scheduled(fixedDelay=60000)
    public synchronized void cleanup() {
        long now = System.currentTimeMillis();
        queued.values().removeIf(j -> now - j.created > 60000 || !"QUEUED".equals(j.status));
        jobs.values().removeIf(j -> now - j.created > 3_600_000);
        agents.values().removeIf(a -> now - a.lastSeen > 86_400_000);
    }

    // ---------------- 工具 ----------------
    static String cut(String s, int n) {
        if (s == null) return null;
        return s.length() > n ? s.substring(0, n) : s;
    }

    static String sha256(byte[] d) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(d);
            StringBuilder sb = new StringBuilder();
            for (byte b : h) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static byte[] utf8(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }
}
