# Corpus and edits for DITS-INV-0004-R01

**Maturity** Design. This is the [protocol](README.md)'s sampling plan.
No inputs have been generated or acquired for this round. Freeze a signed
inventory before the first label. All offsets are zero-based, ranges
half-open and lengths in bytes. Retain the original bytes, revision bytes
or lossless reconstruction records, digests, scripts and exact recipe for
every case under the [record policy](../../RECORDS.md).

## Panels and units

A source family is the unit of allocation and inference. One family includes
all sizes, representations, revisions, forecasts, methods and repeats of its
root. A different edit of the same file is a paired observation within it.

| Panel | Roots per class | Latent lengths L | Latent files | Use |
| --- | --- | --- | ---: | --- |
| Development | 00–31 | 32,768 · 262,145 · 2,097,151 | 480 | Fit |
| Validation | 32–47 | Same three | 240 | Choose penalty once |
| Test | 48–63 | Same three | 240 | P, S and C only |
| Large | 48–63 | 12,582,929 | 80 | Length transfer on the same test families |
| Mixed | 00–15 in a sixth class | First three | 48 | Unseen structure transfer |
| Media | Eight source files | Native | 8 | Real-file challenge only |

The first four panels each use all five primary classes below. Large reuses
the **family IDs** of Test and adds no independent families. Mixed uses a
distinct class namespace. Repeated transformations, compression levels,
timing samples and bootstrap draws never increase sample size. The separate
boundary challenge and the earlier research corpus are outside all splits.

### Deterministic generation

Use CPython 3.12.10 and zlib 1.3.1. Freeze platform, build checksums and
generator source before use. For each draw `B(tag,k)` initialize a fresh
`random.Random` with the unsigned big-endian integer of SHA-256 of the
UTF-8 string `DITS-INV-0004-R01|class|root|L|tag`. Substitute literal class
names below, two-digit root and decimal L without padding. No spaces,
terminator or locale conversion. Call `randbytes(k)` once. Distinct sizes
share a root for conservative grouping but use distinct streams. Store
the full derivation and the digests of every realization. These generators
model structures. They are no sample of industry frequencies.

For each row create exactly L bytes X, truncating the last record if needed.
Record counters and byte indices start at zero. Integer fields use unsigned
little-endian encoding. Concatenation is in the stated order.

| Class | Construction |
| --- | --- |
| `noise` | `B("noise", L)`. Label operationally incompressible if the level-6 output is at least 99% of L. Report the ratio and retain every draw regardless. |
| `periodic` | Repeat `B("motif", q)` to length L, with q cycling through 31, 257, 4,096 and 16,381 by root modulo 4. |
| `records` | For `r = ceil(L/64)` draw `B("keys",16*16)` and `B("values",8*r)`. Record i has 8-byte i, 4-byte `i mod 16`, ASCII `DITS`, key slice `[16j,16j+16)` for `j=i mod 16`, value slice `[8i,8i+8)` and 24 zero bytes. |
| `lines` | Draw `B("lines",4*ceil(L/16))`. Concatenate ASCII lines `{"id":I,"group":J,"data":"H"}` plus a single LF. I is decimal i, J is decimal `i mod 32`, H is eight lower-case hex digits for bytes `[4i,4i+4)` in order. No extra whitespace. |
| `raster` | Draw `b=B("grain",L)`. Byte i is `(floor((i mod 512)/4) + floor(i/512) + (b[i] mod 8)) mod 256`. This is a synthetic byte plane. |
| `mixed` | Withhold this class entirely. Divide `B("tiles",L)` into 4,096-byte tiles. For tile i use zeros, repeated `B("tile",64)`, or the original tile as `i mod 3` is 0, 1 or 2. Keep the original tile length. |

Create a raw original `x=X` and a wrapped original `x=Z6(X)` for each X.
`Zj` is one zlib stream with `compressobj(j, DEFLATED, 15, 8, Z_DEFAULT_STRATEGY)`,
a single feed of all bytes then `flush(Z_FINISH)`. Verify complete decoding
to X without trailing bytes. Record actual length n of x for every decision.
Use n even when compression moves the file across a profile threshold.

### Media transfer inventory

Use only these entries from the [public input catalog](../../../benchmarks/media/public-inputs.json)
at `d38c869da910331901da0d35c83a00f75813398c`. The catalog's Git blob
contents have SHA-256 `0b620fb2272a1838c62c617aaecd627de7134d05cde09ade01affec4fede9f96`.
Its entry is binding for individual byte length, digest, origin, attribution
and rights review. Use the file as x without an additional wrapper.

| Data | Exact entries | Allowed revisions |
| --- | --- | --- |
| PNG | `camera.png`, `coffee.png`, `brick.png`, `gravel.png` | Direct and lossless re-encode |
| JPEG | `rocket.jpg`, `hubble_deep_field.jpg` | Direct |
| Binary models | `Avocado.glb`, `WaterBottle.glb` | Direct |

Confirm local custody, license and parent provenance first. Use the basename
as root, `media` as class, L=n and `native` as representation. No automatic
download or replacement. These benchmark files may have been seen in prior
work. Report each separately and qualify transfer accordingly.

## Paired interventions

For every original of n ≥ 32 bytes, start from pristine x for each revision.
Apply the three magnitudes `k = 1, max(2,ceil(n/1024)), max(3,ceil(n/8))`.
Declare a position before drawing bytes. Where payload is needed, take
`B("edit/rep/op/k",k)` substituting `raw`, `wrapped` or `native` for rep,
the operation letter and actual decimal k. Reuse the same payload across
positions for that operation and across all arms. No arm-specific redraws.

| Operation | Offset a | Revision y | Cases per original |
| --- | --- | --- | ---: |
| A · append | n | Add payload at EOF | 3 |
| O · localized overwrite | 0, floor((n−k)/2), n−k | XOR each of k bytes with `1+(payload byte mod 255)` | 9 |
| I · insert | 0, floor(n/2), n−1 | Insert payload before byte a | 9 |
| D · delete | 0, floor((n−k)/2), n−k | Remove `[a,a+k)` | 9 |
| U · unchanged | None | y=x, integrity control only | 1 |
| R · re-encode | Whole stream, eligible files only | Levels 1, 9 and 0 | 3 |

For R on wrapped inputs take `y=Zj(X)`. For a PNG validate chunk lengths,
order and CRCs. Inflate concatenated IDAT data and preserve the complete
filtered scanline stream. Replace the IDAT sequence with one IDAT carrying
Zj of that stream, big-endian length and PNG CRC over type and data.
Keep all other chunks byte-identical. Check the filtered bytes and decoded
pixel arrays independently, with decoder and settings frozen. Preserve
byte-identical encodings. Levels are settings, with no assumed ordering
of edit size. Log actual byte lengths, common prefix and non-overlapping
common suffix. Direct edits on containers are byte disruptions and may
make the file unparseable. Only R warrants a decoded-equivalence test.
Every method must reconstruct the exact stored bytes, including headers.

### Forecasts available at selection

Use a probability vector ordered A, O, I, D, R. Evaluate each original under
four declared forecasts, plus the fifth only where R exists.

| Name | Vector |
| --- | --- |
| Append | (1, 0, 0, 0, 0) |
| Local | (0, 1, 0, 0, 0) |
| Shift | (0, 0, 1/2, 1/2, 0) |
| Balanced | (1/4, 1/4, 1/4, 1/4, 0) |
| Encode | (0, 0, 0, 0, 1) |

Within each nonzero operation split its probability uniformly over its
cases. This gives the [analysis](analysis.md) an exact finite expectation.
Reweight the same traces. Do not reveal realized location, direction in
a mixture, magnitude, payload or encoding level. A pure forecast assumes
a known operation, an optimistic condition to be challenged separately.

## Boundary challenge T

Reserve an independent `tail` namespace. For roots 00–31 take
`B("tail",524289)` with class `tail` and L=524289, and use prefixes of this
same draw for all lengths within root. Add two repeated roots, all zero
and the infinite repetition of ASCII `DITS` truncated to n. Test
`n=65536*h+d` for h in {1,2,4,8} and d in {−1,0,1}. For every original
insert exactly `ff` hex at offsets 0, floor(n/2), n−1 and n. Use only C64
and F64. Record all 34 × 12 × 4 = 1,632 pairs. The 384 generated and 24
repeated appends determine the sign test. The other 1,224 cases challenge
the scope of the explanation. Keep unchanged controls outside this count.

## Separation and lock

1. Before any outcomes, freeze the full inventory with parent hashes, split
   labels, lengths, representation and generator or custody record. Keep
   siblings together. Match identities and provenance against the previous
   studies, calibration inputs and all other panels.
2. Flag any original hash shared across families. Also flag a Jaccard
   similarity ≥ 0.90 between sets of SHA-256 digests of full, non-overlapping
   1 KiB blocks aligned at zero when both have at least 16 distinct blocks.
   This screen cannot prove independence. Inspect flagged pairs, archives,
   derived files and low-diversity inputs for common lineage. Check edited
   hashes for exact cross-split collisions before releasing labels.
3. A shared lineage across splits, unresolvable overlap, missing rights,
   length below 32, absent input or hash mismatch puts the affected study
   on hold. Record the anomaly. No silent exclusion, reseeding, substitution
   or claim from an incomplete required panel. Changes require a new
   reviewed revision before looking at scores.
4. An independent custodian withholds test, transfer and T outcomes. Public
   recipes enable reproduction, so enforce blinding by access separation
   and an audited order of operations. Preserve access logs and prediction
   digests. A leak retires the exposed panel for confirmation.

## Count check

The five-class corpus contributes 960 latent files, Large adds 80 and
Mixed adds 48. Each yields 31 raw and 34 wrapped pairs. Media adds
8 × 31 + 4 × 3. This is **70,980 pairs** including unchanged controls,
or 851,760 profile evaluations. Add 3,264 evaluations for T to get
**855,024** before extra controls, timed repeats or independent checks.
These are design counts, with no observed outcomes.
