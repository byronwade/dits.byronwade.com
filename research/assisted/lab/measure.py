"""Exact two-version retention and boundary measurements. No product object writes."""
from __future__ import annotations

from fractions import Fraction
import os
import struct
import subprocess
import sys

from publication.records import Invalid, require
from .corpus import MAX_BYTES, overlap

WIDTHS = (4, 8, 16, 64, 256, 1024)
ARMS = tuple(f"{kind}{width}" for width in WIDTHS for kind in "CF")
PREFERENCE = ("C64", "F64") + tuple(a for a in ARMS if a[1:] != "64")


class IncompleteTrace(Invalid):
    """Keep the bounded binary reply for private quarantine, never in an error string."""
    def __init__(self, message, header, records=b""):
        super().__init__(message)
        self.raw = header+records


class Probe:
    def __init__(self, path):
        self.path = path

    def __enter__(self):
        self.child = subprocess.Popen([self.path], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                      stderr=subprocess.DEVNULL,
                                      env={k: os.environ[k] for k in ("SystemRoot", "WINDIR") if k in os.environ})
        return self

    def __exit__(self, *exc):
        try:
            self.child.stdin.close()
            if self.child.wait(4) and not exc[0]:
                raise ValueError("numerical probe failed")
        finally:
            if self.child.poll() is None:
                self.child.kill()
                self.child.wait()
            self.child.stdout.close()

    def cut(self, arm, data, alternate=False):
        require(arm in ARMS and len(data) <= MAX_BYTES, "probe limits")
        kind = b"F" if arm.startswith("F") else b"M" if alternate else b"S"
        index = WIDTHS.index(int(arm[1:]))
        self.child.stdin.write(struct.pack("<cBI", kind, index, len(data)))
        self.child.stdin.write(data)
        self.child.stdin.flush()
        header = self.child.stdout.read(36)
        if len(header) != 36:
            raise IncompleteTrace("incomplete numerical response", header)
        full, n = struct.unpack("<32sI", header)
        if n > len(data)//1024+1:
            raise IncompleteTrace("unexpected cut count", header)
        raw = self.child.stdout.read(40*n)
        if len(raw) != n*40:
            raise IncompleteTrace("missing cut record", header, raw)
        cuts = [[a, w, h.hex()] for a, w, h in struct.iter_unpack("<II32s", raw)]
        return {"blake3": full.hex(), "cuts": cuts}


def ratio(a, b):
    return str(Fraction(a, b)) if b else None


def distribution(lengths):
    v = sorted(lengths)
    n = len(v)
    if not v:
        return {"count": 0, "min": None, "median": None, "p95": None, "max": None, "mean": None}
    return dict(count=n, min=v[0], median=v[(n-1)//2], p95=v[(95*n-1)//100],
                max=v[-1], mean=ratio(sum(v), n))


def boundaries(first, second, n, m, edit):
    if edit.op == "R":
        return {"correspondence": "unmappable"}
    x = {a for a, _, _ in first if a}
    y = {a for a, _, _ in second if a}
    distance = suffix = common = None
    if edit.op != "U":
        a, remove, add = edit.seam
        x = {c if c < a else c-remove+add for c in x if c < a or c > a+remove}
        y = {c for c in y if c < a or c > a+add}
        suffix = n-a-remove
        require(suffix == m-a-add and suffix >= 0, "invalid seam")
        if suffix:
            common = min((c for c in x & y if c > a+add), default=None)
            distance = suffix if common is None else common-a-add
    hit = len(x & y)
    return dict(hits=hit, mapped=len(x), eligible=len(y), precision=ratio(hit, len(y)),
                recall=ratio(hit, len(x)), f1=ratio(2*hit, len(x)+len(y)),
                jaccard=ratio(hit, len(x | y)), first_difference=min(x ^ y, default=None),
                suffix_first=common, lag=distance, censored=(common is None) if suffix else None)


def reconstruct(x, y, arm, left, right, footprint=None):
    """Fresh two-version store and exact reconstruction. No diagnostics in the timed section."""
    width = int(arm[1:])*1024
    store = {}
    refs, matches, payloads, counts, distinct = [], [], [], [], []
    originals = set()
    reused = 0
    for version, (source, trace) in enumerate(((x, left), (y, right))):
        offset = 0
        ordered = []
        for pos, size, key in trace["cuts"]:
            end = pos+size
            require(pos == offset and 0 < size <= len(source)-pos and len(key) == 64, "cut coverage")
            if arm.startswith("F"):
                require(size == min(width, len(source)-pos), "fixed grid mismatch")
            else:
                require(size <= width*4 and (end == len(source) or size >= width//4), "CDC bounds")
            block = source[pos:end]
            if key not in store:
                store[key] = len(store)
                payloads.append((version, pos, block))
            idx = store[key]
            require(payloads[idx][2] == block, "ambiguous chunk identity")
            ordered.append(idx)
            if version and key in originals:
                reused += size
                matches.append(len(ordered)-1)
            offset = end
        require(offset == len(source) and b"".join(payloads[i][2] for i in ordered) == source,
                "byte reconstruction")
        refs.append(ordered)
        counts.append(len(ordered))
        distinct.append(len(store))
        if not version:
            originals = set(store)
    if footprint is not None:
        # Direct CPython sizes of live containers and owned payloads.
        # Input aliases are excluded. This is distinct from OS process peaks.
        footprint.update(
            index_bytes=sys.getsizeof(store)+sys.getsizeof(originals),
            reference_bytes=sys.getsizeof(refs)+sum(map(sys.getsizeof, refs))+sys.getsizeof(matches),
            payload_map_bytes=sys.getsizeof(payloads)+sum(map(sys.getsizeof, payloads)),
            owned_payload_bytes=sum(sys.getsizeof(data) for _, _, data in payloads if data is not x and data is not y))
    return refs, matches, payloads, counts, distinct, reused


def measure(x, y, arm, edit, left, right, footprint=None):
    refs, matches, payloads, counts, distinct, reused = reconstruct(x, y, arm, left, right, footprint)
    n, m = len(x), len(y)
    p = sum(len(entry[2]) for entry in payloads)
    q = sum(len(entry[2]) for entry in payloads[distinct[0]:])
    h = 40*distinct[1] + 48*sum(counts) + 128
    base = p-q + 40*distinct[0] + 48*counts[0] + 64
    increment = q + 40*(distinct[1]-distinct[0]) + 48*counts[1] + 64
    require(0 <= q <= m-reused <= m and p <= n+m and base+increment == p+h, "byte accounting")
    if edit.op == "U":
        require(x == y and reused == m and not q, "unchanged control")
    raw = {"x": left, "y": right, "references": refs,
           "payload_map": [[v, start, len(data)] for v, start, data in payloads],
           "matched_occurrences": matches}
    stats = dict(n=n, m=m, R=reused, Q=q, P=p, H=h, A=p+h, U=distinct[1], N=sum(counts),
                 new_occurrences=m-reused, new_duplicates=m-reused-q, first=base, increment=increment,
                 reuse=ratio(reused, m), match=ratio(len(matches), counts[1]),
                 payload_efficiency=ratio(n+m-p, n+m), compression=ratio(n+m, p),
                 overhead=ratio(h, n+m), net_efficiency=ratio(n+m-p-h, n+m),
                 lengths=[distribution([part[1] for part in t["cuts"]]) for t in (left, right)],
                 boundary=boundaries(left["cuts"], right["cuts"], n, m, edit))
    if edit.op == "R":
        stats["common_prefix_suffix"] = list(overlap(x, y))
    return raw, stats


def sign(value):
    return (value > 0) - (value < 0)


def tail(cdc, grid, append):
    c_raw, c = cdc
    f_raw, f = grid
    last = c_raw["x"]["cuts"][-1][1] if c["n"] else 0
    rem = c["n"] % 65536
    before = c_raw["x"]["cuts"][:-1]
    updated = c_raw["y"]["cuts"]
    grid_count = c["n"]//65536
    flags = dict(earlier=before == updated[:len(before)],
                 replaced=c_raw["x"]["cuts"][-1:] != updated[len(before):len(before)+1],
                 grid=f_raw["x"]["cuts"][:grid_count] == f_raw["y"]["cuts"][:grid_count],
                 novel_cdc=not any(i >= len(before) for i in c_raw["matched_occurrences"]),
                 novel_fixed=not any(i >= grid_count for i in f_raw["matched_occurrences"]))
    applicable = append and all(flags.values())
    delta = c["R"] - f["R"]
    return dict(append=append, f=rem, c=last, predicted=sign(rem-last), observed=sign(delta),
                applicable=applicable, conditions=flags, forced=last == 262144,
                identity=(delta == rem-last) if applicable else None, delta=ratio(delta, c["m"]))
