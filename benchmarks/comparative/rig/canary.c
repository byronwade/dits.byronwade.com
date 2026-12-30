/*
 * canary: a fixed little job that no compared tool has anything to do with.
 *
 * It runs before and after every cell on the same CPUs and the same disk. When
 * it suddenly takes longer, something else is using the computer, and the cell
 * is repeated. The decision never looks at how a tool did.
 *
 * The disk is asked five times and the middle answer counts, because single
 * flushes differ a lot even on a quiet computer.
 *
 *   canary /bench/canary.tmp   ->   {"cpu_ns":...,"disk_ns":...}
 */
#define _GNU_SOURCE
#include <fcntl.h>
#include <pthread.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define ROUNDS 24000000ULL
#define DISK_BYTES (4 << 20)
#define FLUSHES 5

static int64_t now_ns(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return (int64_t)t.tv_sec * 1000000000LL + t.tv_nsec;
}

static void *spin(void *seed) {
  uint64_t x = (uint64_t)(uintptr_t)seed + 0x9e3779b97f4a7c15ULL;
  for (uint64_t i = 0; i < ROUNDS; i++) {
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
  }
  return (void *)(uintptr_t)x;
}

static int by_size(const void *a, const void *b) {
  int64_t x = *(const int64_t *)a, y = *(const int64_t *)b;
  return (x > y) - (x < y);
}

int main(int argc, char **argv) {
  if (argc != 2) return 2;
  cpu_set_t set;
  if (sched_getaffinity(0, sizeof set, &set)) return 1;
  int n = CPU_COUNT(&set);
  pthread_t threads[CPU_SETSIZE];
  uintptr_t mix = 0;

  int64_t t0 = now_ns();
  for (int i = 0; i < n; i++)
    if (pthread_create(&threads[i], NULL, spin, (void *)(uintptr_t)(i + 1))) return 1;
  for (int i = 0; i < n; i++) {
    void *out;
    pthread_join(threads[i], &out);
    mix ^= (uintptr_t)out;
  }
  int64_t cpu = now_ns() - t0;

  char *data = malloc(DISK_BYTES);
  if (!data) return 1;
  for (size_t i = 0; i < DISK_BYTES; i += 8) {
    mix = mix * 6364136223846793005ULL + 1442695040888963407ULL;
    memcpy(data + i, &mix, 8);
  }
  int fd = open(argv[1], O_WRONLY | O_CREAT | O_TRUNC, 0600);
  if (fd < 0) return 1;
  int64_t disk[FLUSHES];
  for (int i = 0; i < FLUSHES; i++) {
    int64_t t1 = now_ns();
    if (write(fd, data, DISK_BYTES) != DISK_BYTES || fsync(fd)) return 1;
    disk[i] = now_ns() - t1;
  }
  qsort(disk, FLUSHES, sizeof disk[0], by_size);
  close(fd);
  unlink(argv[1]);

  printf("{\"cpu_ns\":%lld,\"disk_ns\":%lld}\n", (long long)cpu, (long long)disk[FLUSHES / 2]);
  return 0;
}
