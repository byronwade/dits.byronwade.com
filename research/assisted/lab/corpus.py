"""Pinned source families, direct edits and lossless re-encoding. No downloads."""
from __future__ import annotations

import hashlib
import io
import random
import struct
import zlib
from dataclasses import dataclass

from publication.records import require, sha

ID = "DITS-INV-0004-R01"
CLASSES = ("lines", "noise", "periodic", "raster", "records")
LENGTHS = (32768, 262145, 2097151)
LARGE = 12582929
MEDIA = ("Avocado.glb", "WaterBottle.glb", "brick.png", "camera.png", "coffee.png",
         "gravel.png", "hubble_deep_field.jpg", "rocket.jpg")
CATALOG = "0b620fb2272a1838c62c617aaecd627de7134d05cde09ade01affec4fede9f96"
LEVELS = (1, 9, 0)
MAX_BYTES = 32 * 1024**2


def seed(group, root, length, tag):
    material = f"{ID}|{group}|{root}|{length}|{tag}".encode()
    return int.from_bytes(hashlib.sha256(material).digest(), "big")


@dataclass(frozen=True)
class Family:
    panel: str
    group: str
    root: str
    size: int
    rep: str

    def draw(self, tag, k):
        return random.Random(seed(self.group, self.root, self.size, tag)).randbytes(k)

    @property
    def name(self):
        return f"{self.panel}-{self.group}-{self.root}-{self.size}-{self.rep}"

    @property
    def family(self):
        return f"{self.group}/{self.root}"

    @property
    def split(self):
        return "test" if self.panel == "large" else self.panel

    @property
    def encodeable(self):
        return self.rep == "wrapped" or self.root.endswith(".png")


def families(catalog):
    for panel, start, stop in (("development", 0, 32), ("validation", 32, 48),
                               ("test", 48, 64), ("large", 48, 64), ("mixed", 0, 16)):
        for group in (("mixed",) if panel == "mixed" else CLASSES):
            for index in range(start, stop):
                for n in ((LARGE,) if panel == "large" else LENGTHS):
                    for rep in ("raw", "wrapped"):
                        yield Family(panel, group, f"{index:02d}", n, rep)
    for name in MEDIA:
        yield Family("media", "media", name, catalog[name]["size"], "native")


def repeat(value, n):
    return (value * ((n + len(value)-1)//len(value)))[:n]


def latent(f):
    n, draw = f.size, f.draw
    require(32 <= n <= LARGE, "unsupported length")
    if f.group == "noise":
        return draw("noise", n)
    if f.group == "periodic":
        width = (31, 257, 4096, 16381)[int(f.root) % 4]
        return repeat(draw("motif", width), n)
    if f.group == "records":
        count = (n + 63)//64
        keys, values = draw("keys", 256), draw("values", count*8)
        data = bytearray(64*count)
        for i in range(count):
            j = i % 16
            struct.pack_into("<QI4s16s8s", data, i*64, i, j, b"DITS", keys[j*16:j*16+16],
                             values[i*8:i*8+8])
        return bytes(data[:n])
    if f.group == "lines":
        words = draw("lines", 4*((n+15)//16))
        result = bytearray()
        i = 0
        while len(result) < n:
            result += b'{"id":%d,"group":%d,"data":"%s"}\n' % (
                i, i % 32, words[4*i:4*i+4].hex().encode())
            i += 1
        return bytes(result[:n])
    if f.group == "raster":
        import numpy as np
        offsets = np.arange(n, dtype=np.uint32)
        return ((offsets % 512)//4 + offsets//512 +
                np.frombuffer(draw("grain", n), dtype=np.uint8) % 8).astype("uint8").tobytes()
    require(f.group == "mixed", "unknown class")
    data = bytearray(draw("tiles", n))
    tile = draw("tile", 64)
    for pos in range(0, n, 4096):
        kind, length = (pos//4096) % 3, min(n-pos, 4096)
        if kind != 2:
            data[pos:pos+length] = repeat(tile, length) if kind else bytes(length)
    return bytes(data)


def unwrap(data, limit=MAX_BYTES):
    decoder = zlib.decompressobj(15)
    raw = decoder.decompress(data, limit+1)
    require(len(raw) <= limit and decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail,
            "invalid or excessive zlib stream")
    return raw


def wrap(data, level):
    encoder = zlib.compressobj(level, zlib.DEFLATED, 15, 8, zlib.Z_DEFAULT_STRATEGY)
    wrapped = encoder.compress(data) + encoder.flush(zlib.Z_FINISH)
    require(unwrap(wrapped) == data, "re-encoding mismatch")
    return wrapped


def png(data):
    require(data[:8] == b"\x89PNG\r\n\x1a\n", "bad PNG signature")
    pos, seen, compressed = 8, [], bytearray()
    first = last = None
    while pos < len(data):
        require(pos+12 <= len(data), "truncated PNG")
        length, tag = struct.unpack_from(">I4s", data, pos)
        end = pos+length+12
        require(end <= len(data) and length <= MAX_BYTES and
                zlib.crc32(data[pos+4:end-4]) == int.from_bytes(data[end-4:end], "big"),
                "bad PNG size or CRC")
        if tag == b"IHDR":
            require(not seen and length == 13, "incorrect IHDR")
        elif tag == b"PLTE":
            require(first is None and tag not in seen, "invalid PNG palette")
        elif tag == b"IDAT":
            require(first is None or last == pos, "noncontiguous PNG data")
            first = pos if first is None else first
            last = end
            compressed.extend(data[pos+8:end-4])
        elif tag == b"IEND":
            require(length == 0 and end == len(data), "invalid PNG end")
        else:
            require(tag[:1].islower(), "unsupported critical chunk")
        seen.append(tag)
        pos = end
    require(seen and seen[0] == b"IHDR" and seen[-1] == b"IEND" and first is not None,
            "incomplete PNG")
    return data[:first], unwrap(compressed), data[last:]


def reencode(data, level, native):
    if not native:
        return wrap(unwrap(data), level)
    from PIL import Image
    prefix, stream, suffix = png(data)
    payload = wrap(stream, level)
    body = b"IDAT" + payload
    result = prefix + struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body)) + suffix
    require(png(result) == (prefix, stream, suffix), "filtered PNG bytes changed")
    with Image.open(io.BytesIO(data)) as a, Image.open(io.BytesIO(result)) as b:
        require(a.size == b.size and a.mode == b.mode and a.tobytes() == b.tobytes(), "PNG pixels changed")
    return result


@dataclass(frozen=True)
class Edit:
    op: str
    k: int
    a: int
    level: int = -1

    @property
    def key(self):
        return f"{self.op}-{self.k}-{self.a}-{self.level}"

    @property
    def seam(self):
        if self.op in "RU":
            return None
        return self.a, self.k if self.op in "OD" else 0, self.k if self.op in "AOI" else 0


def magnitudes(n):
    return 1, max(2, (n+1023)//1024), max(3, (n+7)//8)


def edits(f, n):
    require(32 <= n <= MAX_BYTES, "outside stored length limits")
    for op in "AOID":
        for k in magnitudes(n):
            offsets = ((n,) if op == "A" else (0, n//2, n-1) if op == "I" else (0, (n-k)//2, n-k))
            for pos in offsets:
                yield Edit(op, k, pos)
    yield Edit("U", 0, 0)
    if f.encodeable:
        for level in LEVELS:
            yield Edit("R", n, 0, level)


def change(f, x, edit):
    op, k, pos = edit.op, edit.k, edit.a
    if op == "U":
        return x
    if op == "R":
        return reencode(x, edit.level, f.rep == "native")
    if op == "D":
        return x[:pos] + x[pos+k:]
    patch = f.draw(f"edit/{f.rep}/{op}/{k}", k)
    if op == "O":
        delta = bytes(b ^ (1 + salt % 255) for b, salt in zip(x[pos:pos+k], patch, strict=True))
        return x[:pos] + delta + x[pos+k:]
    require(op in ("A", "I"), "unsupported operation")
    return x[:pos] + patch + x[pos:]


def overlap(x, y):
    prefix = next((i for i, (a, b) in enumerate(zip(x, y)) if a != b), min(len(x), len(y)))
    available = min(len(x), len(y)) - prefix
    suffix = next((i for i in range(available) if x[-1-i] != y[-1-i]), available)
    return prefix, suffix


def original(f, media, catalog):
    if f.rep == "native":
        path = media / f.root
        require(f.root in MEDIA and path.resolve() == path and path.is_file() and
                path.stat().st_size == catalog[f.root]["size"] == f.size, "missing approved medium")
        raw = path.read_bytes()
        require(sha(raw) == catalog[f.root]["sha256"], "media digest mismatch")
        return raw
    x = latent(f)
    require(len(x) == f.size, "invalid generator")
    return wrap(x, 6) if f.rep == "wrapped" else x


def tail_members():
    """Enumerate the preregistered layout without instantiating any random stream."""
    for idx in range(34):
        root = f"{idx:02d}"
        for h in (1, 2, 4, 8):
            for d in (-1, 0, 1):
                yield Family("tail", "tail", root, 65536*h+d, "raw")


def tails():
    root = None
    for f in tail_members():
        if f.root != root:
            root = f.root
            data = (random.Random(seed("tail", root, 524289, "tail")).randbytes(524289)
                    if int(root) < 32 else bytes(524289) if root == "32" else repeat(b"DITS", 524289))
        yield f, data[:f.size]
