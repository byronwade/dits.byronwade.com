#!/bin/bash
# Prepares the inside of the container, then runs the given command.
#
#  1. Hands the cgroup controllers to child groups, so `measure` can put every
#     single command into a group of its own.
#  2. Makes a fresh ext4 disk for the run. Its own disk means its own journal:
#     nothing else on the computer can slow a flush down or hide in one.
set -euo pipefail

# The kernel only allows this once no process is left in the top group. The list
# changes while it is being emptied, so go over it until nothing is left.
cg=/sys/fs/cgroup
mkdir -p "$cg/init"
for _ in {1..200}; do
  mapfile -t pids <"$cg/cgroup.procs"
  for pid in "${pids[@]}"; do echo "$pid" 2>/dev/null >"$cg/init/cgroup.procs" || true; done
  if echo "+cpu +memory +io +pids" 2>/dev/null >"$cg/cgroup.subtree_control"; then break; fi
  sleep 0.05
done
if ! grep -q io "$cg/cgroup.subtree_control"; then
  echo "cannot measure: the cgroup controllers are not available (left: $(tr '\n' ' ' <"$cg/cgroup.procs"))" >&2
  exit 1
fi

image=/disk/bench.img
loop=
cleanup() {
  cd /
  mountpoint -q /bench && umount /bench || true
  [ -n "$loop" ] && losetup -d "$loop" || true
  rm -f "$image"
}
trap cleanup EXIT

rm -f "$image"
truncate -s "${BENCH_DISK:-14G}" "$image"
mkfs.ext4 -q -F -E lazy_itable_init=0,lazy_journal_init=0 "$image"
# Several containers may ask for a free device at the same moment. The kernel gives
# each its own, but which one is only known afterwards. So all of them have a name.
for number in {0..63}; do [ -b "/dev/loop$number" ] || mknod "/dev/loop$number" b 7 "$number"; done
loop=$(losetup --direct-io=on --show -f "$image")
mkdir -p /bench
mount "$loop" /bench

# The harness itself stays off the CPUs that are being measured. It runs in the
# background, because bash only reacts to `docker stop` while it waits.
taskset -c "${BENCH_HARNESS_CPUS:-0-3}" "$@" &
harness=$!
trap 'kill "$harness" 2>/dev/null || true' TERM INT
code=0
wait "$harness" || code=$?
exit "$code"
