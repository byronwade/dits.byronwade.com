# DITS-INV-0005 — Recipe Optimality vs. Exact Dynamic Programming

**Maturity:** Design

- **Investigation ID:** `DITS-INV-0005`
- **Round ID:** `DITS-INV-0005-R01`
- **Draft ID:** `DITS-INV-0005-R01-DRAFT-01`
- **Status:** Awaiting independent human review (`approval: null`, `execution: disabled`)
- **Predecessors:** `DITS-INV-0001-R01`, `DITS-INV-0002-R01`, `DITS-INV-0003-R01`, `DITS-V1-REVIEW`, `DITS-HISTORY-MEDIA`, [ADR 0005](../../../docs/adr/0005-verified-byte-recipes.md)
- **Canonical roadmap slot:** Question #2 in [investigation-roadmap.md](../../../docs/research/investigation-roadmap.md)

> This document is a draft preregistration only. No dataset generation, dynamic
> programming run, model request, or product change is authorized until
> independent human review is recorded under [RECORDS.md](../../RECORDS.md).

## Research Question

> How close can DITS come to the shortest exact description of a target byte
> string given a shared base object, under an explicit, verifiable operation
> grammar?

## Motivation

Prior V1 experiments (`DITS-INV-0001..0003`) measured chunk-boundary reuse
after single-byte edits and preserved the negative suffix finding (`6/8`
synthetic suffix cases favored fixed 65,536-byte blocks). Historical media
experiments showed large savings on structured edits via verified byte recipes
(ADR 0005), while generic chunking yielded 0% reuse on opaque re-encodes and
full-frame color grades. Measuring the gap between practical DITS recipe
selection and an **exact shortest-path optimum** over a finite, verifiable
grammar separates framing/algorithm limits from fundamental information limits.

## Finite Grammar $\mathcal{G}_1$ and Exact DP Recurrence

Given an immutable base byte string $B$ and target byte string $T$ ($|T| \le 4096$),
every valid encoding begins with a 20-byte `DITSOBJ1` `Recipe` envelope header
(ADR 0017) plus the canonical unsigned LEB128 opcode count `varint(k)`, followed
by $k$ sequential instructions producing $T[0..|T|]$ exactly:

| Opcode | Parameters | Wire cost (bytes) | Exactness condition |
| --- | --- | --- | --- |
| `LITERAL` (`0x01`) | `len`, `bytes[len]` | `1 + varint(len) + len` | Output matches `bytes` |
| `COPY_BASE` (`0x02`) | `src_off`, `len` | `1 + varint(src_off) + varint(len)` | `B[src_off..src_off+len] == T[i..j]` |
| `REPEAT_BYTE` (`0x03`) | `len`, `byte` | `1 + varint(len) + 1` | Every byte in `T[i..j]` equals `byte` |
| `ADD_STRIDED_U8` (`0x04`) | `src_off`, `len`, `stride`, `delta_i8` | `1 + varint(src_off) + varint(len) + 2` | `stride in {1,2,3,4}`, `clamp_u8(B[src_off+t] + delta_i8)` if `t % stride == 0` else `B[src_off+t]` equals `T[i+t]` |

Exact shortest-path dynamic programming over target positions $0 \le j \le |T|$:

$$D[0] = 0, \qquad D[j] = \min_{0 \le i < j,\; e : i \to j \in \mathcal{G}_1} \bigl(D[i] + \operatorname{cost}(e)\bigr)$$

with exact total wire size $C_{\text{opt}}(B, T) = 20 + \operatorname{varint}(k^*) + D[|T|]$
accounting for the exact opcode count $k^*$ emitted along the optimal path.
When opcode-count varint width can change between $k=127$ and $k=128$, the
solver tracks exact `(pos, k >= 128)` state so no boundary rounding hides a
1-byte cheaper program.

## Experimental Panel (128 Held-Out Pairs, 4 Strata × 32)

All inputs remain offline, deterministic (seed-derived from the frozen
protocol SHA-256), and bounded to $|B|, |T| \le 4096$ bytes:

1. **Localized insert/trim (`insert_trim`, 32 pairs):** 1–64 byte insertions,
   deletions, and shifted slices across structured synthetic byte streams.
2. **Record-field patch (`record_patch`, 32 pairs):** periodic fixed-width
   records (16–128 B stride) with 1–8 patched field slots.
3. **Strided level shift (`strided_shift`, 32 pairs):** packed gray/RGB/RGBA
   byte arrays modified by nonzero signed byte offsets (`delta_i8 in [-32, 32]`).
4. **Incompressible control (`random_control`, 32 pairs):** independent
   cryptographically derived pseudorandom pairs verifying honest non-advantage.

Matched baselines evaluated on the exact same pairs (counting full envelope and
new-object header overhead): `FastCDC-small` (min 64 B / avg 256 B / max 1024 B),
`Fixed-256B`, and greedy `COPY_BASE + LITERAL` delta encoding.

## Competing Hypotheses

- **H1 (Structured Recipe Advantage):** On the 3 structured strata (`96` pairs),
  practical DITS recipe selection achieves median relative byte reduction
  $(C_{\text{best\_baseline}} - C_{\text{dits}}) / C_{\text{best\_baseline}} \ge 0.10$
  (`>= 10%`), stays within median optimality gap
  $(C_{\text{dits}} - C_{\text{opt}}) / C_{\text{opt}} \le 0.15$ (`<= 15%`),
  and on `random_control` never exceeds `LITERAL` framing + 2 bytes.
- **H0 (Null / Framing Dominance):** Header and opcode framing erase practical
  advantage below `10%` median reduction over the best matched baseline, or
  leave-one-stratum-out median drops below `10%`.

## Falsification & Abort Rules

1. **DP Optimality Gate:** On 64 tiny-string pairs ($|T| \le 12$ B), exhaustive
   enumeration checks every valid $\mathcal{G}_1$ program. A single valid
   encoding strictly shorter than $C_{\text{opt}}$ falsifies the DP solver and
   aborts the round immediately.
2. **Exact Reconstruction Gate:** A single pair where
   `BLAKE3(eval(recipe, B)) != BLAKE3(T)` fails the round and invalidates any
   byte-savings summary.
3. **Sensitivity Check:** Report leave-one-stratum-out medians, exact rational
   per-pair ratios, worst-case regressions, and `random_control` overhead
   without excluding unfavorable pairs.

## Resource Ceiling & Separation from Product

- **CPU:** `8` local CPU core-hours max
- **RAM:** `4 GiB` max
- **Scratch disk:** `4 GiB` max
- **Network / provider API requests:** `0` (`$0.00` spend)
- **Execution status:** `disabled` pending two independent reviews and
  custodian approval.
