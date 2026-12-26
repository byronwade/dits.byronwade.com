"""Independent arithmetic audit using raw stream offsets and direct byte equality."""
from fractions import Fraction
from statistics import mean

from science import PHOTO, PROTOCOL, digest, require


def audit(location, rows, finding):
    seeds = PROTOCOL["seeds"]
    require(len(rows) == len(seeds) + 1, "panel length")
    differences = []
    for i, row in enumerate(rows):
        if i == len(seeds):
            source = PHOTO.read_bytes()
        else:
            state = seeds[i]
            source = bytearray(PROTOCOL["length"])
            for j in range(len(source)):
                state = (state * 1664525 + 1013904223) & 0xffffffff
                source[j] = state // 16777216
            source = bytes(source)
        cut = (0 if location == "prefix" else len(source) if location == "suffix"
               else len(source) // 2)
        changed = source[:cut] + b"\xff" + source[cut:]
        raw = row["raw"]
        require(raw["sha256"] == [digest(source), digest(changed)], "independent input mismatch")

        def blocks(data, key):
            parts = [data[pos:pos+n] for pos, n, _ in raw[key]["stream"]]
            require(b"".join(parts) == data, "independent reconstruction")
            return parts

        def lost(old, new):
            return sum(map(len, (block for block in new if block not in old)))

        def fixed(data):
            return [data[k:k+65536] for k in range(0, len(data), 65536)]

        loss = lost(blocks(source, "original"), blocks(changed, "edited"))
        control = lost(fixed(source), fixed(changed))
        effect = Fraction(control - loss, len(changed))
        require(row["metrics"] == {"delta": str(effect), "edited_bytes": len(changed),
                                   "fixed_bytes": len(changed)-control,
                                   "cdc_bytes": len(changed)-loss}, "independent metric mismatch")
        differences.append(effect)
    photo = differences.pop()
    n = len(differences)
    low = (sum(differences) - max(differences)) / (n-1)
    high = (sum(differences) - min(differences)) / (n-1)
    decision = "accepted" if low > 0 else "rejected" if high <= 0 else "inconclusive"
    require(finding["verdict"] == decision and finding["mean_delta"] == str(mean(differences))
            and finding["leave_one_out_range"] == [str(low), str(high)]
            and finding["photo_delta"] == str(photo), "independent decision mismatch")
    return {"arithmetic": "verified", "shared_dependency": "dits-core boundary traces",
            "external_review": "pending", "holdout_agrees_with_panel":
            (photo > 0) == (mean(differences) > 0)}
