//! Emit both canonical boundary traces for one bounded research input.
use std::io::{self, Read};

use dits_core::{chunk_data_with_refs, stream_chunk_reader, ChunkRef, ChunkerConfig};

fn trace(mode: &str, refs: &[ChunkRef]) {
    for r in refs {
        println!("{mode} {} {} {}", r.offset, r.size, r.hash.to_hex());
    }
}

fn main() -> io::Result<()> {
    const LIMIT: u64 = 2_097_153;
    let mut bytes = Vec::new();
    io::stdin().take(LIMIT + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > LIMIT {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let config = ChunkerConfig::default();
    let (chunks, refs) = chunk_data_with_refs(&bytes, &config);
    assert!(chunks.iter().flat_map(|c| &c.data).eq(&bytes));
    trace("memory", &refs);
    let mut restored = Vec::new();
    let stream = stream_chunk_reader(&bytes[..], &config, |chunk| {
        restored.extend_from_slice(&chunk.data);
        Ok(())
    })
    .map_err(io::Error::other)?;
    assert_eq!(stream.size, bytes.len() as u64);
    assert!(restored == bytes);
    trace("stream", &stream.chunk_refs);
    Ok(())
}
