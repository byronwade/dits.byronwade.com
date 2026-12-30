/*
 * measure: run one command in its own cgroup and report what it really cost.
 *
 * Every tool in the comparison goes through this one program, so no tool can
 * get a kinder stopwatch than another. It reports:
 *
 *   wall_ns        from just before the process is created until it exits
 *   settle_ns      extra time until helpers it left in the background are gone
 *                  or have nothing left to do
 *   sync_ns        extra time until everything it wrote is on the disk
 *   user/system    CPU time of the whole process tree, from cgroup cpu.stat
 *   anon_peak      most memory the process tree allocated at once (sampled)
 *   cgroup_peak    the kernel's own high-water mark, page cache included
 *   maxrss_kb      largest single process, from wait4
 *   disk_*_bytes   traffic of the benchmark disk, by the disk's own counter
 *   busy_ns        CPU used on these CPUs by anybody, this command included
 *   cpu_wait_us    time the command spent runnable but waiting for a CPU
 *
 * Linux only. Needs cgroup v2 with cpu, memory and io delegated to --cgroup.
 *
 *   measure --out r.json --cgroup /sys/fs/cgroup --cpus 4-11 --disk /bench \
 *           [--flush before|after|both] [--cwd D] [--stdin F] [--stdout F] \
 *           [--stderr F] [--timeout-ms N] [--linger-ms N] [--sample-us N] \
 *           -- command args...
 *
 * --flush before   off the clock, so nobody pays for what others wrote
 * --flush after    on the clock, as sync_ns
 *
 * For the safety test it can also cut the power of the benchmark disk:
 *   --power-cut D --power-cut-when timeout   only if the time limit was hit
 *   --power-cut D --power-cut-when end       the moment the command is over
 * ext4 then drops everything that is not on the disk yet, like a real power
 * cut. The file system must be mounted again before it can be used.
 */
#define _GNU_SOURCE
#include <ctype.h>
#include <errno.h>
#include <fcntl.h>
#include <linux/sched.h>
#include <poll.h>
#include <sched.h>
#include <signal.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/sysmacros.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#define BUF 65536
/* From the kernel's ext4.h. Flag 2: do not even write out the journal. */
#define EXT4_IOC_SHUTDOWN _IOR('X', 125, uint32_t)
#define EXT4_GOING_FLAGS_NOLOGFLUSH 2

static void die(const char *fmt, ...) {
  va_list ap;
  va_start(ap, fmt);
  fprintf(stderr, "measure: ");
  vfprintf(stderr, fmt, ap);
  if (errno) fprintf(stderr, ": %s", strerror(errno));
  fputc('\n', stderr);
  va_end(ap);
  exit(125);
}

static int64_t now_ns(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return (int64_t)t.tv_sec * 1000000000LL + t.tv_nsec;
}

/* Re-read an already open pseudo file from the start. */
static ssize_t reread(int fd, char *buf, size_t cap) {
  ssize_t n = pread(fd, buf, cap - 1, 0);
  if (n < 0) n = 0;
  buf[n] = 0;
  return n;
}

static int open_in(const char *dir, const char *name, int flags) {
  char p[4096];
  snprintf(p, sizeof p, "%s/%s", dir, name);
  return open(p, flags | O_CLOEXEC);
}

static ssize_t slurp(const char *dir, const char *name, char *buf, size_t cap) {
  int fd = open_in(dir, name, O_RDONLY);
  if (fd < 0) {
    buf[0] = 0;
    return -1;
  }
  ssize_t n = reread(fd, buf, cap);
  close(fd);
  return n;
}

/* Value after "key " at the start of a line; -1 when absent. */
static int64_t field(const char *buf, const char *key) {
  size_t k = strlen(key);
  for (const char *p = buf; p && *p;) {
    if (!strncmp(p, key, k) && p[k] == ' ') return strtoll(p + k + 1, NULL, 10);
    p = strchr(p, '\n');
    if (p) p++;
  }
  return -1;
}

/*
 * "name=value" for one device in io.stat. Only the benchmark disk counts: it is
 * a loop device, so its traffic shows up a second time on the disk below it.
 */
static int64_t io_value(const char *buf, dev_t disk, const char *name) {
  char head[32], needle[32];
  int hlen = snprintf(head, sizeof head, "%u:%u ", major(disk), minor(disk));
  int nlen = snprintf(needle, sizeof needle, " %s=", name);
  for (const char *line = buf; line && *line;) {
    const char *end = strchr(line, '\n');
    if (!strncmp(line, head, (size_t)hlen)) {
      const char *p = strstr(line, needle);
      return p && (!end || p < end) ? strtoll(p + nlen, NULL, 10) : 0;
    }
    line = end ? end + 1 : NULL;
  }
  return 0;
}

/*
 * Bytes read and written by the whole disk, its journal included. Nothing but
 * this test is on it. Linux books writes in io.stat to whoever created a file,
 * which would make tools look good that add to one big file.
 */
static void disk_traffic(dev_t disk, int64_t *in, int64_t *out) {
  char path[64], b[512];
  long long v[7] = {0};
  snprintf(path, sizeof path, "/sys/dev/block/%u:%u/stat", major(disk), minor(disk));
  int fd = open(path, O_RDONLY | O_CLOEXEC);
  if (fd < 0) die("open %s", path);
  reread(fd, b, sizeof b);
  close(fd);
  if (sscanf(b, "%lld %lld %lld %lld %lld %lld %lld", &v[0], &v[1], &v[2], &v[3], &v[4], &v[5], &v[6]) != 7)
    die("read %s", path);
  *in = v[2] * 512;
  *out = v[6] * 512;
}

/* Memory that belongs to the group's processes, not to the file cache. */
static int64_t memory_now(int memstat) {
  static char b[BUF];
  reread(memstat, b, sizeof b);
  int64_t anon = field(b, "anon"), shmem = field(b, "shmem");
  return anon + (shmem > 0 ? shmem : 0);
}

/* "some ... total=N" or "full ... total=N" from a pressure file. */
static int64_t psi_total(const char *buf, const char *kind) {
  const char *p = strstr(buf, kind);
  if (!p) return -1;
  p = strstr(p, "total=");
  return p ? strtoll(p + 6, NULL, 10) : -1;
}

static void parse_cpus(const char *s, cpu_set_t *set) {
  CPU_ZERO(set);
  while (*s) {
    char *e;
    long a = strtol(s, &e, 10), b = a;
    if (e == s) break;
    if (*e == '-') b = strtol(e + 1, &e, 10);
    for (long c = a; c <= b && c < CPU_SETSIZE; c++) CPU_SET(c, set);
    s = *e == ',' ? e + 1 : e;
    if (*s && !isdigit((unsigned char)*s)) break;
  }
}

/* Busy jiffies (user, nice, system, irq, softirq, steal) on the chosen CPUs. */
static int64_t busy_ticks(int fd, const cpu_set_t *set) {
  static char b[BUF];
  int64_t total = 0;
  reread(fd, b, sizeof b);
  for (char *line = b; line && *line;) {
    int cpu, n = 0;
    if (sscanf(line, "cpu%d%n", &cpu, &n) == 1 && n && CPU_ISSET(cpu, set)) {
      long long v[8] = {0};
      sscanf(line + n, "%lld %lld %lld %lld %lld %lld %lld %lld", &v[0], &v[1], &v[2], &v[3], &v[4],
             &v[5], &v[6], &v[7]);
      total += v[0] + v[1] + v[2] + v[5] + v[6] + v[7];
    }
    line = strchr(line, '\n');
    if (line) line++;
  }
  return total;
}

static int populated(int events) {
  char b[256];
  reread(events, b, sizeof b);
  return field(b, "populated") == 1;
}

static void redirect(const char *path, int target, int flags) {
  int fd = open(path ? path : "/dev/null", flags, 0644);
  if (fd < 0 || dup2(fd, target) < 0) _exit(126);
  if (fd != target) close(fd);
}

int main(int argc, char **argv) {
  const char *out = NULL, *root = "/sys/fs/cgroup", *cpus = NULL, *cwd = NULL, *disk_at = NULL;
  const char *flush = "none", *in = NULL, *so = NULL, *se = NULL, *cut_at = NULL, *cut_when = "end";
  int64_t timeout_ns = 0, sample_ns = 2000000, linger_ns = 300000000000LL, quiet_ns = 500000000LL;
  int i = 1;
  for (; i < argc; i++) {
    if (!strcmp(argv[i], "--")) {
      i++;
      break;
    }
    if (i + 1 >= argc) die("missing value for %s", argv[i]);
    const char *k = argv[i], *v = argv[++i];
    if (!strcmp(k, "--out")) out = v;
    else if (!strcmp(k, "--cgroup")) root = v;
    else if (!strcmp(k, "--cpus")) cpus = v;
    else if (!strcmp(k, "--cwd")) cwd = v;
    else if (!strcmp(k, "--disk")) disk_at = v;
    else if (!strcmp(k, "--flush")) flush = v;
    else if (!strcmp(k, "--stdin")) in = v;
    else if (!strcmp(k, "--stdout")) so = v;
    else if (!strcmp(k, "--stderr")) se = v;
    else if (!strcmp(k, "--timeout-ms")) timeout_ns = strtoll(v, NULL, 10) * 1000000LL;
    else if (!strcmp(k, "--linger-ms")) linger_ns = strtoll(v, NULL, 10) * 1000000LL;
    else if (!strcmp(k, "--sample-us")) sample_ns = strtoll(v, NULL, 10) * 1000LL;
    else if (!strcmp(k, "--power-cut")) cut_at = v;
    else if (!strcmp(k, "--power-cut-when")) cut_when = v;
    else die("unknown option %s", k);
  }
  errno = 0;
  if (i >= argc) die("no command given");
  if (!out || !disk_at) die("--out and --disk are required");
  int flush_before = !strcmp(flush, "before") || !strcmp(flush, "both");
  int flush_after = !strcmp(flush, "after") || !strcmp(flush, "both");

  cpu_set_t set;
  if (cpus) parse_cpus(cpus, &set);
  else if (sched_getaffinity(0, sizeof set, &set)) die("sched_getaffinity");

  char cg[4096];
  snprintf(cg, sizeof cg, "%s/op-%d-%lld", root, getpid(), (long long)now_ns());
  if (mkdir(cg, 0755)) die("mkdir %s", cg);
  int cgfd = open(cg, O_RDONLY | O_DIRECTORY | O_CLOEXEC);
  int events = open_in(cg, "cgroup.events", O_RDONLY);
  int memstat = open_in(cg, "memory.stat", O_RDONLY);
  int procstat = open("/proc/stat", O_RDONLY | O_CLOEXEC);
  int diskfd = open(disk_at, O_RDONLY | O_DIRECTORY | O_CLOEXEC);
  if (cgfd < 0 || events < 0 || memstat < 0 || procstat < 0) die("open cgroup files");
  int cutfd = cut_at ? open(cut_at, O_RDONLY | O_DIRECTORY | O_CLOEXEC) : -1;
  if (cut_at && cutfd < 0) die("open %s", cut_at);
  struct stat disk = {0};
  if (diskfd < 0 || fstat(diskfd, &disk)) die("open %s", disk_at);

  /* Whatever ran before must not be paid for by this command. */
  if (flush_before && syncfs(diskfd)) die("syncfs");

  static char b[BUF];
  int64_t read0, written0, read1, written1;
  disk_traffic(disk.st_dev, &read0, &written0);
  int64_t tick = sysconf(_SC_CLK_TCK);
  int64_t busy0 = busy_ticks(procstat, &set);
  int64_t t0 = now_ns();

  int pidfd = -1;
  struct clone_args ca = {0};
  ca.flags = CLONE_PIDFD | CLONE_INTO_CGROUP;
  ca.pidfd = (uint64_t)(uintptr_t)&pidfd;
  ca.exit_signal = SIGCHLD;
  ca.cgroup = (uint64_t)cgfd;
  pid_t pid = (pid_t)syscall(SYS_clone3, &ca, sizeof ca);
  if (pid < 0) die("clone3");
  if (pid == 0) {
    if (cwd && chdir(cwd)) _exit(126);
    if (sched_setaffinity(0, sizeof set, &set)) _exit(126);
    redirect(in, 0, O_RDONLY);
    redirect(so, 1, O_WRONLY | O_CREAT | O_TRUNC);
    redirect(se, 2, O_WRONLY | O_CREAT | O_TRUNC);
    setsid();
    execvp(argv[i], argv + i);
    dprintf(2, "exec %s: %s\n", argv[i], strerror(errno));
    _exit(127);
  }

  int64_t anon_peak = 0, samples = 0, wall = 0;
  int timed_out = 0;
  struct pollfd pfd = {.fd = pidfd, .events = POLLIN};
  for (;;) {
    struct timespec ts = {.tv_sec = sample_ns / 1000000000LL, .tv_nsec = sample_ns % 1000000000LL};
    int r = ppoll(&pfd, 1, &ts, NULL);
    int64_t t = now_ns();
    if (r > 0) {
      wall = t - t0;
      break;
    }
    if (r < 0 && errno != EINTR) die("ppoll");
    int64_t anon = memory_now(memstat);
    if (anon > anon_peak) anon_peak = anon;
    samples++;
    if (timeout_ns && t - t0 > timeout_ns) {
      timed_out = 1;
      int kill = open_in(cg, "cgroup.kill", O_WRONLY);
      if (kill >= 0) {
        if (write(kill, "1", 1) < 0) perror("cgroup.kill");
        close(kill);
      }
    }
  }
  int status = 0;
  struct rusage ru;
  if (wait4(pid, &status, 0, &ru) < 0) die("wait4");

  int cut = cutfd >= 0 && (timed_out || !strcmp(cut_when, "end"));
  if (cut) {
    uint32_t how = EXT4_GOING_FLAGS_NOLOGFLUSH;
    if (ioctl(cutfd, EXT4_IOC_SHUTDOWN, &how)) die("power cut");
    linger_ns = 0;
  }

  /* Work a tool pushes into the background still belongs to that tool. A helper
   * that only waits for the next command does not. So the time counts up to the
   * last sign of life (more than 1 ms of CPU time, or anything read or written).
   * After half a second of silence the helper is stopped. */
  int64_t s0 = now_ns(), active = s0, seen_cpu = -1, seen_io = -1;
  int lingered = populated(events), killed = 0, idle = 0;
  while (populated(events)) {
    int64_t t = now_ns();
    int64_t anon = memory_now(memstat);
    if (anon > anon_peak) anon_peak = anon;
    if (!killed) {
      slurp(cg, "cpu.stat", b, sizeof b);
      int64_t cpu_now = field(b, "usage_usec");
      slurp(cg, "io.stat", b, sizeof b);
      int64_t io_now = io_value(b, disk.st_dev, "rbytes") + io_value(b, disk.st_dev, "wbytes");
      if (seen_cpu < 0 || cpu_now - seen_cpu > 1000 || io_now != seen_io) {
        if (seen_cpu >= 0) active = t;
        seen_cpu = cpu_now;
        seen_io = io_now;
      }
      idle = t - active > quiet_ns;
      if (idle || t - s0 > linger_ns) {
        int kill = open_in(cg, "cgroup.kill", O_WRONLY);
        if (kill >= 0) {
          if (write(kill, "1", 1) < 0) perror("cgroup.kill");
          close(kill);
        }
        killed = 1;
      }
    }
    struct timespec ts = {.tv_nsec = 2000000};
    nanosleep(&ts, NULL);
  }
  int64_t settle = !lingered ? 0 : (idle ? active : now_ns()) - s0;

  int64_t y0 = now_ns();
  if (flush_after && syncfs(diskfd)) die("syncfs");
  int64_t sync_ns = flush_after ? now_ns() - y0 : 0;
  int64_t t1 = now_ns();
  int64_t busy1 = busy_ticks(procstat, &set);
  disk_traffic(disk.st_dev, &read1, &written1);

  slurp(cg, "cpu.stat", b, sizeof b);
  int64_t usage = field(b, "usage_usec"), user = field(b, "user_usec"), sys = field(b, "system_usec");
  slurp(cg, "memory.peak", b, sizeof b);
  int64_t cg_peak = strtoll(b, NULL, 10);
  slurp(cg, "memory.events", b, sizeof b);
  int64_t oom = field(b, "oom_kill"), limit_hits = field(b, "max");
  slurp(cg, "cpu.pressure", b, sizeof b);
  int64_t cpu_wait = psi_total(b, "some");
  slurp(cg, "io.pressure", b, sizeof b);
  int64_t io_wait = psi_total(b, "full");
  slurp(cg, "memory.pressure", b, sizeof b);
  int64_t mem_wait = psi_total(b, "full");

  FILE *f = fopen(out, "we");
  if (!f) die("open %s", out);
  fprintf(f,
          "{\"exit\":%d,\"signal\":%d,\"timed_out\":%s,\"wall_ns\":%lld,\"settle_ns\":%lld,"
          "\"lingered\":%s,\"idle_helpers\":%s,\"linger_killed\":%s,\"sync_ns\":%lld,\"cpu_usage_us\":%lld,"
          "\"cpu_user_us\":%lld,\"cpu_system_us\":%lld,\"anon_peak\":%lld,\"samples\":%lld,"
          "\"cgroup_peak\":%lld,\"maxrss_kb\":%ld,\"oom_kills\":%lld,\"mem_limit_hits\":%lld,"
          "\"disk_read_bytes\":%lld,\"disk_written_bytes\":%lld,"
          "\"cpu_wait_us\":%lld,\"io_wait_us\":%lld,\"mem_wait_us\":%lld,"
          "\"window_ns\":%lld,\"busy_ns\":%lld,\"cpus\":%d,\"power_cut\":%s}\n",
          WIFEXITED(status) ? WEXITSTATUS(status) : -1, WIFSIGNALED(status) ? WTERMSIG(status) : 0,
          timed_out ? "true" : "false", (long long)wall, (long long)settle, lingered ? "true" : "false",
          idle ? "true" : "false", killed && !idle ? "true" : "false", (long long)sync_ns, (long long)usage, (long long)user, (long long)sys,
          (long long)anon_peak, (long long)samples, (long long)cg_peak, ru.ru_maxrss, (long long)oom,
          (long long)limit_hits, (long long)(read1 - read0), (long long)(written1 - written0),
          (long long)cpu_wait, (long long)io_wait, (long long)mem_wait, (long long)(t1 - t0),
          (long long)((busy1 - busy0) * (1000000000LL / tick)), CPU_COUNT(&set),
          cut ? "true" : "false");
  fclose(f);
  close(cgfd);
  close(events);
  close(memstat);
  for (int tries = 0; rmdir(cg) && tries < 200; tries++) {
    struct timespec ts = {.tv_nsec = 5000000};
    nanosleep(&ts, NULL);
  }
  return 0;
}
