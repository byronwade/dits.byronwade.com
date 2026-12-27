use dits_core::{
    assemble::{infer, Assembly, Piece, MAX_PIECES},
    recipe::{Recipe, MAX_LITERAL, MAX_LOGICAL},
    Hash,
};

fn plan(pieces: Vec<Piece>) -> Assembly {
    Assembly {
        manifest: Hash::ZERO,
        path: "m".into(),
        source_size: 8000,
        pieces,
    }
}

#[test]
fn known_wire_including_reordered_copies_fill_and_literal() {
    let value = Recipe::Assembly(plan(vec![
        Piece::Copy {
            at: 200,
            length: 600,
        },
        Piece::Literal(vec![17, 18]),
        Piece::Fill {
            value: 221,
            length: 640,
        },
        Piece::Copy { at: 7, length: 6 },
    ]));
    let bytes = hex::decode(format!(
        "444954535243500103{}01006d401f0000000000000400000000c801d8040102111202dd8005000706",
        "00".repeat(32)
    ))
    .unwrap();
    assert_eq!(value.output_size(), Ok(1248));
    assert_eq!(value.encode().unwrap(), bytes);
    assert_eq!(Recipe::decode(&bytes).unwrap(), value);
    for i in 0..bytes.len() {
        assert!(Recipe::decode(&bytes[..i]).is_err());
    }
    for (position, byte) in [(7, 3), (8, 5), (52, 0), (56, 8), (57, 0x00), (58, 0)] {
        let mut invalid = bytes.clone();
        invalid[position] = byte;
        assert!(Recipe::decode(&invalid).is_err(), "{position}");
    }
}

#[test]
fn rejects_bad_bounds_counts_and_unmerged_instructions() {
    let copy = |at, length| Piece::Copy { at, length };
    let fill = |value, length| Piece::Fill { value, length };
    for pieces in [
        vec![],
        vec![copy(8000, 1)],
        vec![copy(0, 0)],
        vec![copy(u64::MAX, 3)],
        vec![copy(0, 1), copy(1, 2)],
        vec![copy(1, 2), fill(2, 5), fill(2, 1)],
        vec![copy(1, 2), Piece::Literal(vec![0; MAX_LITERAL + 1])],
        vec![copy(1, 2), Piece::Literal(vec![]), fill(2, 3)],
        vec![copy(0, 8), fill(42, MAX_LOGICAL)],
        vec![copy(0, 1); MAX_PIECES + 1],
        vec![Piece::Literal(vec![1]), fill(3, 9)],
    ] {
        assert!(Recipe::Assembly(plan(pieces)).encode().is_err());
    }
}

#[test]
fn two_thousand_seeded_cuts_reuse_source_ranges_exactly() {
    let mut rng = 231u32;
    let mut next = || {
        rng ^= rng << 13;
        rng ^= rng >> 17;
        rng ^= rng << 5;
        rng as usize
    };
    let data = (0..8000).map(|_| next() as u8).collect::<Vec<_>>();
    for i in 0..2000 {
        let mut target = Vec::new();
        for _ in 0..2 + next() % 10 {
            let start = next() % 6900;
            target.extend_from_slice(&data[start..start + 256 + next() % 840]);
            if next() % 3 == 0 {
                target.extend(std::iter::repeat_n((i % 241) as u8, next() % 211));
            }
            if next() % 3 == 0 {
                target.extend((0..next() % 18).map(|_| next() as u8));
            }
        }
        let found = infer(&data, &target).expect("must find reusable segments");
        let recipe = Recipe::Assembly(plan(found));
        let bytes = recipe.encode().unwrap();
        assert!(bytes.len() < target.len() / 2);
        let Recipe::Assembly(decoded) = Recipe::decode(&bytes).unwrap() else {
            panic!("expected assembly")
        };
        let mut replay = Vec::new();
        for piece in decoded.pieces {
            match piece {
                Piece::Copy { at, length } => {
                    replay.extend_from_slice(&data[at as usize..][..length as usize])
                }
                Piece::Literal(literal) => replay.extend(literal),
                Piece::ProRes(_) | Piece::Column(_) | Piece::Prefix(_) | Piece::Reverse(_) => {
                    panic!("ordinary copy search inferred a table")
                }
                Piece::Fill { value, length } => {
                    replay.resize(replay.len() + length as usize, value)
                }
            }
        }
        assert!(replay == target, "iteration {i}");
    }
}

fn replay_assembly(base: &[u8], pieces: &[Piece]) -> Vec<u8> {
    let mut out = Vec::new();
    for piece in pieces {
        match piece {
            Piece::Copy { at, length } => {
                out.extend_from_slice(&base[*at as usize..][..*length as usize]);
            }
            Piece::Literal(literal) => out.extend_from_slice(literal),
            Piece::Fill { value, length } => out.resize(out.len() + *length as usize, *value),
            Piece::ProRes(_) | Piece::Column(_) | Piece::Prefix(_) | Piece::Reverse(_) => {
                panic!("unexpected structured piece")
            }
        }
    }
    out
}

fn replay_edit(base: &[u8], patches: &[dits_core::recipe::Patch]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut cursor = 0usize;
    for patch in patches {
        let at = patch.at as usize;
        out.extend_from_slice(&base[cursor..at]);
        out.extend_from_slice(&patch.data);
        cursor = at + patch.remove as usize;
    }
    out.extend_from_slice(&base[cursor..]);
    out
}

#[test]
fn dense_scatter_same_size_vs_length_changing_baselines() {
    use dits_core::recipe::{Edit, Patch};

    let mut rng = 0x51A9_2D13u32;
    let mut next_byte = || {
        rng ^= rng << 13;
        rng ^= rng >> 17;
        rng ^= rng << 5;
        (rng & 0xFF) as u8
    };
    let base: Vec<u8> = (0..4096).map(|_| next_byte()).collect();

    // Case A: same-size S3b-style dense scatter (146 x 4 B edits, 24 B gaps).
    let mut same_target = base.clone();
    let mut patches = Vec::new();
    let mut pos = 0usize;
    while pos + 4 <= base.len() {
        let replacement: Vec<u8> = (0..4).map(|_| next_byte() ^ 0xA5).collect();
        same_target[pos..pos + 4].copy_from_slice(&replacement);
        patches.push(Patch {
            at: pos as u64,
            remove: 4,
            data: replacement,
        });
        pos += 28;
    }
    assert_eq!(patches.len(), 147);
    let mut edit = Edit::source(Hash::ZERO, "m".into(), base.len() as u64);
    edit.patches = patches;
    let k2_bytes = Recipe::Edit(edit.clone()).encode().unwrap();
    let Recipe::Edit(decoded_k2) = Recipe::decode(&k2_bytes).unwrap() else {
        panic!("expected edit");
    };
    assert_eq!(replay_edit(&base, &decoded_k2.patches), same_target);

    if let Some(greedy_pieces) = infer(&base, &same_target) {
        let k3_greedy = Recipe::Assembly(Assembly {
            manifest: Hash::ZERO,
            path: "m".into(),
            source_size: base.len() as u64,
            pieces: greedy_pieces,
        });
        let k3_bytes = k3_greedy.encode().unwrap();
        let Recipe::Assembly(decoded_k3) = Recipe::decode(&k3_bytes).unwrap() else {
            panic!("expected assembly");
        };
        assert_eq!(replay_assembly(&base, &decoded_k3.pieces), same_target);
        assert!(
            k2_bytes.len() < k3_bytes.len(),
            "same-size K2 ({}) should beat greedy K3 ({})",
            k2_bytes.len(),
            k3_bytes.len()
        );
    }

    // Case B: length-changing dense scatter (146 x 5 B replacing 4 B slots,
    // 24 B gaps). Aligned same-size K2 cannot apply; optimal K3 stays < 50%.
    let mut shifted_target = Vec::new();
    let mut optimal_pieces = Vec::new();
    let mut src = 0usize;
    let mut edits = 0usize;
    while src + 4 <= base.len() && edits < 146 {
        let replacement: Vec<u8> = (0..5).map(|_| next_byte() ^ 0x5A).collect();
        shifted_target.extend_from_slice(&replacement);
        optimal_pieces.push(Piece::Literal(replacement));
        src += 4;
        let gap = 24.min(base.len() - src);
        if gap > 0 {
            shifted_target.extend_from_slice(&base[src..src + gap]);
            optimal_pieces.push(Piece::Copy {
                at: src as u64,
                length: gap as u64,
            });
            src += gap;
        }
        edits += 1;
    }
    if src < base.len() {
        let tail = base.len() - src;
        shifted_target.extend_from_slice(&base[src..]);
        if let Some(Piece::Copy { at, length }) = optimal_pieces.last_mut() {
            if *at + *length == src as u64 {
                *length += tail as u64;
            } else {
                optimal_pieces.push(Piece::Copy {
                    at: src as u64,
                    length: tail as u64,
                });
            }
        }
    }
    assert_eq!(shifted_target.len(), base.len() + 146);
    assert_ne!(shifted_target.len(), base.len());

    let opt_k3 = Recipe::Assembly(Assembly {
        manifest: Hash::ZERO,
        path: "m".into(),
        source_size: base.len() as u64,
        pieces: optimal_pieces,
    });
    let opt_bytes = opt_k3.encode().unwrap();
    let Recipe::Assembly(decoded_opt) = Recipe::decode(&opt_bytes).unwrap() else {
        panic!("expected assembly");
    };
    assert_eq!(replay_assembly(&base, &decoded_opt.pieces), shifted_target);
    assert!(
        opt_bytes.len() < shifted_target.len() / 2,
        "optimal K3 ({}) should stay under 50% of shifted target ({})",
        opt_bytes.len(),
        shifted_target.len()
    );
    if let Some(greedy_pieces) = infer(&base, &shifted_target) {
        let greedy_bytes = Recipe::Assembly(Assembly {
            manifest: Hash::ZERO,
            path: "m".into(),
            source_size: base.len() as u64,
            pieces: greedy_pieces,
        })
        .encode()
        .unwrap();
        assert!(
            opt_bytes.len() < greedy_bytes.len(),
            "optimal K3 ({}) should beat greedy K3 ({})",
            opt_bytes.len(),
            greedy_bytes.len()
        );
    }
}
