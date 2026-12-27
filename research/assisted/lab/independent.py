"""Second reader. No imports of primary corpus generation, measurement or regression."""
from __future__ import annotations

from collections import Counter
from fractions import Fraction
import hashlib
import io
import itertools
import json
import math
import random
import zlib

from publication.records import require

NAMESPACE = "DITS-INV-0004-R01"

WIDTHS = (4096, 8192, 16384, 65536, 262144, 1048576)


def source_bytes(f, media, catalog):
    """Replay the public byte recipe using a separately written constructor."""
    n = f.size
    if f.group == "media":
        expect = catalog[f.root]
        require((media/f.root).resolve() == media/f.root and (media/f.root).stat().st_size == n,
                "independent media location")
        data = (media/f.root).read_bytes()
        require(hashlib.sha256(data).hexdigest() == expect["sha256"] and n == expect["size"],
                "independent media bytes")
        return data

    def draw(tag, count, length=n):
        seed = "|".join([NAMESPACE, f.group, f.root, str(length), tag])
        return random.Random(int(hashlib.sha256(seed.encode()).hexdigest(), 16)).randbytes(count)

    if f.group == "tail":
        return (bytes(n) if f.root == "32" else (b"DITS" * (1+n//4))[:n] if f.root == "33" else
                draw("tail", 524289, 524289)[:n])
    if f.group == "periodic":
        k = (31, 257, 4096, 16381)[int(f.root) % 4]
        data = (draw("motif", k) * math.ceil(n/k))[:n]
    elif f.group == "noise":
        data = draw("noise", n)
    elif f.group == "records":
        keys = draw("keys", 256)
        cnt = math.ceil(n/64)
        values = draw("values", cnt*8)
        data = b"".join(i.to_bytes(8, "little") + (i % 16).to_bytes(4, "little") + b"DITS" +
                        keys[(i % 16)*16:((i % 16)+1)*16] + values[8*i:8*i+8] + bytes(24)
                        for i in range(cnt))[:n]
    elif f.group == "lines":
        words = draw("lines", math.ceil(n/16)*4)
        out = io.BytesIO()
        for i in itertools.count():
            out.write(json.dumps(dict(id=i, group=i % 32, data=words[i*4:i*4+4].hex()),
                                 separators=(",", ":")).encode()+b"\n")
            if out.tell() >= n:
                break
        data = out.getvalue()[:n]
    elif f.group == "raster":
        data = bytes(((i//4 % 128) + (i >> 9) + (v & 7)) & 255
                     for i, v in enumerate(draw("grain", n)))
    else:
        require(f.group == "mixed", "unexpected group")
        original, repeated = draw("tiles", n), draw("tile", 64)*64
        data = b"".join((bytes(4096), repeated, original[j:j+4096])[(j//4096) % 3]
                        for j in range(0, n, 4096))[:n]
    require(len(data) == n, "independent latent length")
    return zlib.compress(data, 6) if f.rep == "wrapped" else data


def edit_bytes(f, x, edit):
    op, n, k, a = edit.op, len(x), edit.k, edit.a
    if f.group == "tail":
        require(a in (0, n//2, n-1, n) and k in (0, 1), "tail coordinates")
        return x if op == "U" else x[:a] + bytes([255]) + x[a:]
    if op == "U":
        return x
    if op == "R":
        if f.rep == "wrapped":
            return zlib.compress(zlib.decompress(x), edit.level)
        from PIL import Image
        # Parse chunk framing anew. Preserve all bytes outside the IDAT run.
        parts = []
        pos = 8
        while pos < len(x):
            width = int.from_bytes(x[pos:pos+4], "big")
            chunk = x[pos+4:pos+8+width]
            end = pos+12+width
            require(end <= len(x) and zlib.crc32(chunk) == int.from_bytes(x[end-4:end], "big"),
                    "independent PNG framing")
            if chunk[:4] == b"IDAT":
                parts.append((pos, chunk[4:], end))
            pos = end
        stream = zlib.decompress(b"".join(v for _, v, _ in parts))
        new = b"IDAT"+zlib.compress(stream, edit.level)
        y = (x[:parts[0][0]]+(len(new)-4).to_bytes(4, "big")+new+
             zlib.crc32(new).to_bytes(4, "big")+x[parts[-1][2]:])
        with Image.open(io.BytesIO(x)) as left, Image.open(io.BytesIO(y)) as right:
            require(left.convert("RGBA").tobytes() == right.convert("RGBA").tobytes(),
                    "independent PNG equality")
        return y
    require(k in (1, max(2, math.ceil(n/1024)), max(3, math.ceil(n/8))), "invalid magnitude")
    extent = n-k if op in ("O", "D") else n
    require(a in ((n,) if op == "A" else (0, extent//2, n-1 if op == "I" else extent)), "edit offset")
    output = bytearray(x)
    if op == "D":
        del output[a:a+k]
    else:
        text = f"{NAMESPACE}|{f.group}|{f.root}|{f.size}|edit/{f.rep}/{op}/{k}"
        payload = random.Random(int(hashlib.sha256(text.encode()).hexdigest(), 16)).randbytes(k)
        if op == "O":
            for i, b in enumerate(payload):
                output[a+i] ^= b % 255 + 1
        else:
            require(op in ("A", "I"), "unknown edit type")
            output[a:a] = payload
    return bytes(output)


def fraction(a, b):
    return str(Fraction(a, b)) if b else None


def verify(probe, arm, x, y, edit, raw, stats=None):
    # Independent arithmetic and reconstruction use bytes as keys, not the
    # primary store's IDs. The second CDC reader shares the Rust core hash.
    w = int(arm[1:])*1024
    require(w in WIDTHS and arm[0] in "CF", "unknown profile")
    blocks, expected, lens = [], {}, []
    for ix, (data, tag) in enumerate(((x, "x"), (y, "y"))):
        trace = raw[tag]
        require(trace == probe.cut(arm, data, alternate=True), "trace disagreement")
        starts = []
        pieces = []
        for pos, length, _ in trace["cuts"]:
            starts.append(pos)
            pieces.append(data[pos:pos+length])
        if arm[0] == "F":
            require(starts == list(range(0, len(data), w)) and
                    pieces == [data[i:i+w] for i in starts], "fixed partition disagreement")
        else:
            require(starts == list(itertools.accumulate([0]+list(map(len, pieces[:-1]))))[:len(pieces)]
                    and all(0 < len(v) <= 4*w for v in pieces) and
                    all(len(v) >= w//4 for v in pieces[:-1]), "boundary limits")
        require(b"".join(pieces) == data, "independent partition")
        for i, piece in enumerate(pieces):
            expected.setdefault(piece, [ix, starts[i], len(piece)])
        blocks.append(pieces)
        v = sorted(map(len, pieces))
        n = len(v)
        lens.append(dict(count=n, min=min(v, default=None), max=max(v, default=None),
                         mean=fraction(sum(v), n), median=v[math.ceil(n/2)-1] if n else None,
                         p95=v[math.ceil(n*95/100)-1] if n else None))
    require(list(expected.values()) == raw["payload_map"] and len(raw["references"]) == 2,
            "corrupt payload map")
    store = [(x, y)[v][a:a+l] for v, a, l in raw["payload_map"]]
    for i, refs in enumerate(raw["references"]):
        require(all(type(v) is int and 0 <= v < len(store) for v in refs)
                and [store[idx] for idx in refs] == blocks[i], "reference disagreement")
    first, second = map(set, blocks)
    hits = [i for i, v in enumerate(blocks[1]) if v in first]
    require(raw["matched_occurrences"] == hits, "mismatched occurrence index")
    reused = sum(len(blocks[1][i]) for i in hits)
    n, m = len(x), len(y)
    u = len(first | second)
    refcount = sum(map(len, blocks))
    fresh = sum(map(len, second-first))
    all_bytes = sum(map(len, first | second))
    header = (32+8)*u + (32+8+8)*refcount+2*64
    initial = sum(len(v)+40 for v in first)+48*len(blocks[0])+64
    extra = sum(len(v)+40 for v in second-first)+48*len(blocks[1])+64
    observed = dict(n=n, m=m, R=reused, Q=fresh, P=all_bytes, N=refcount, U=u, H=header, A=initial+extra,
                    first=initial, increment=extra, new_occurrences=m-reused, new_duplicates=m-fresh-reused,
                    lengths=lens, reuse=fraction(reused, m), match=fraction(len(hits), len(blocks[1])),
                    compression=fraction(n+m, all_bytes), overhead=fraction(header, n+m),
                    payload_efficiency=fraction(n+m-all_bytes, n+m),
                    net_efficiency=fraction(n+m-initial-extra, n+m))
    if edit.op == "R":
        start = 0
        while start < min(n, m) and x[start] == y[start]:
            start += 1
        end = 0
        while end < min(n, m)-start and x[n-end-1] == y[m-end-1]:
            end += 1
        observed["common_prefix_suffix"] = [start, end]
        observed["boundary"] = {"correspondence": "unmappable"}
    else:
        cuts = [set(itertools.accumulate(map(len, items[:-1]))) for items in blocks]
        a = edit.a
        removed, added = (edit.k if edit.op in kinds else 0 for kinds in ("OD", "OIA"))
        if edit.op != "U":
            cuts[0] = {z if z < a else z+m-n for z in cuts[0] if z < a or z-a > removed}
            cuts[1] = {z for z in cuts[1] if z < a or z-a > added}
        common = cuts[0].intersection(cuts[1])
        suffix = edit.op != "U" and a+added < m
        first_common = min((z for z in common if z > a+added), default=None) if suffix else None
        count = len(common)
        left, right = map(len, cuts)
        observed["boundary"] = dict(hits=count, mapped=left, eligible=right,
            precision=fraction(count, right), recall=fraction(count, left),
            f1=fraction(2*count, left+right), jaccard=fraction(count, left+right-count),
            first_difference=min(cuts[0].symmetric_difference(cuts[1]), default=None),
            suffix_first=first_common, lag=(first_common or m)-a-added if suffix else None,
            censored=first_common is None if suffix else None)
    if stats is not None:
        require(observed == stats, "independent metric disagreement")
    return observed


def features(data):
    n = len(data)
    values = [math.log2(n)]
    for width in WIDTHS:
        values += [(n % width)/width, int(n <= width)]
    chunks = [data] if n <= 65536 else [data[k:k+4096] for k in
                                       (int(Fraction(n-4096, 15)*i) for i in range(16))]
    whole = b"".join(chunks)
    counts = Counter(whole)
    def h(b):
        return -math.fsum(t/len(b)*math.log2(t/len(b)) for t in Counter(b).values()) / 8
    tokens = [b[i:i+16] for b in chunks for i in range(0, len(b)-15, 16)]
    values += [h(whole), counts[0]/len(whole), max(counts.values())/len(whole),
               len(counts)/256, 1-len(set(tokens))/len(tokens) if tokens else 0.]
    for distance in (1, 4, 16, 64, 256):
        equal = total = 0
        for b in chunks:
            equal += sum(a == c for a, c in zip(b, b[distance:]))
            total += max(0, len(b)-distance)
        values.append(equal / total if total else 0.)
    return values+[min(map(h, chunks)), max(map(h, chunks))]


def row_weights(rows):
    # Different implementation from the primary prefix tree.
    import collections
    tree = collections.defaultdict(set)
    for row in rows:
        prefix = ""
        for field in ("group", "root", "size", "rep", "forecast"):
            value = str(row[field])
            tree[prefix].add(value)
            prefix += "/" + value
    result = []
    for row in rows:
        prefix, mass = "", 1
        for key in ("group", "root", "size", "rep", "forecast"):
            mass *= len(tree[prefix])
            prefix += "/" + str(row[key])
        result.append(Fraction(1, mass))
    return result


def augmented(rows, policy, penalty):
    """GELSY rank-revealing QR with an explicit intercept, no normal equations."""
    import numpy as np
    from scipy.linalg import lstsq
    vectors = {"Append": [1, 0, 0, 0, 0], "Local": [0, 1, 0, 0, 0], "Shift": [0, 0, .5, .5, 0],
               "Balanced": [.25]*4+[0], "Encode": [0, 0, 0, 0, 1]}
    design, costs = [], []
    for row in rows:
        p = vectors[row["forecast"]]
        v = row["vector"][:13 if policy == "Size" else 25]
        design.append(p + v + np.outer(p, v).flatten().tolist())
        costs.append(list(map(lambda x: float(Fraction(x)), row["loss"])))
    w = np.array(list(map(float, row_weights(rows))))
    matrix = np.asarray(design)
    keep = (matrix != matrix[0]).any(axis=0)
    center = np.average(matrix, weights=w, axis=0)
    sd = np.sqrt(np.average((matrix-center)**2, weights=w, axis=0))
    sd[~keep] = 1
    z = (matrix[:, keep]-center[keep])/sd[keep]
    dim = z.shape[1]
    augmented_x = np.vstack((np.column_stack((np.ones(len(rows)), z))*np.sqrt(w[:, None]),
                             np.column_stack((np.zeros(dim), np.eye(dim)*math.sqrt(penalty)))))
    augmented_y = np.vstack((np.array(costs)*np.sqrt(w[:, None]), np.zeros((dim, 12))))
    beta, _, rank, _ = lstsq(augmented_x, augmented_y, lapack_driver="gelsy")
    require(rank == dim+1 and np.isfinite(beta).all(), "independent regression failure")
    params = np.zeros((len(keep), 12))
    params[keep] = beta[1:]
    return dict(means=center.tolist(), scales=sd.tolist(), coefficients=params.tolist(),
                intercept=beta[0].tolist(), penalty=penalty, dropped=np.flatnonzero(~keep).tolist())


def table(rows):
    result = {}
    mass = row_weights(rows)
    for name in sorted({r["forecast"] for r in rows}):
        subset = [(row, w) for row, w in zip(rows, mass, strict=True) if row["forecast"] == name]
        total = sum(w for _, w in subset)
        result[name] = [float(sum(Fraction(row["loss"][i])*w for row, w in subset)/total)
                        for i in range(12)]
    return result
