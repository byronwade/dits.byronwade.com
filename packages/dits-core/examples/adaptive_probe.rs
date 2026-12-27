//! Serial, length-delimited research probe. No files, credentials or product writes.
//! stdin frames contain a mode, profile index, little-endian u32 length and bytes.
//! stdout returns full BLAKE3, a count and contiguous (start, size, BLAKE3) triples.
use std::io::{self, Read, Write};

use dits_core::{chunk_data_with_refs, stream_chunk_reader, ChunkerConfig};

const LIMIT: usize = 32 * 1024 * 1024;

fn config(index: u8) -> io::Result<ChunkerConfig> {
    match index {
        0 => Ok(ChunkerConfig::small()),
        1 => Ok(ChunkerConfig::max_dedup()),
        2 => Ok(ChunkerConfig::project()),
        3 => Ok(ChunkerConfig::default()),
        4 => Ok(ChunkerConfig::media()),
        5 => Ok(ChunkerConfig::fast()),
        _ => Err(io::ErrorKind::InvalidInput.into()),
    }
}

fn trace(mode: u8, index: u8, input: &[u8], out: &mut impl Write) -> io::Result<()> {
    let config = config(index)?;
    let full = blake3::hash(input);
    let mut triples = Vec::new();
    match mode {
        b'S' => {
            let stream =
                stream_chunk_reader(input, &config, |_| Ok(())).map_err(io::Error::other)?;
            if stream.size != input.len() as u64
                || stream.content_hash.to_hex() != full.to_hex().as_str()
            {
                return Err(io::ErrorKind::InvalidData.into());
            }
            for cut in stream.chunk_refs {
                triples.push((cut.offset, cut.size, cut.hash.to_hex()));
            }
        }
        b'M' => {
            let (chunks, refs) = chunk_data_with_refs(input, &config);
            if !chunks.iter().flat_map(|c| c.data.iter()).eq(input.iter()) {
                return Err(io::ErrorKind::InvalidData.into());
            }
            for cut in refs {
                triples.push((cut.offset, cut.size, cut.hash.to_hex()));
            }
        }
        b'F' => {
            let width = config.avg_size as usize;
            for (i, block) in input.chunks(width).enumerate() {
                triples.push((
                    (i * width) as u64,
                    block.len() as u64,
                    blake3::hash(block).to_string(),
                ));
            }
        }
        _ => return Err(io::ErrorKind::InvalidInput.into()),
    }
    out.write_all(full.as_bytes())?;
    out.write_all(&(triples.len() as u32).to_le_bytes())?;
    for (offset, size, value) in triples {
        out.write_all(&(offset as u32).to_le_bytes())?;
        out.write_all(&(size as u32).to_le_bytes())?;
        let mut bytes = [0; 32];
        hex::decode_to_slice(value, &mut bytes).map_err(io::Error::other)?;
        out.write_all(&bytes)?;
    }
    out.flush()
}

fn main() -> io::Result<()> {
    let mut source = io::stdin().lock();
    let mut sink = io::BufWriter::new(io::stdout().lock());
    let mut header = [0; 6];
    while source.read(&mut header[..1])? != 0 {
        source.read_exact(&mut header[1..])?;
        let length = u32::from_le_bytes(header[2..].try_into().unwrap()) as usize;
        if length > LIMIT {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        let mut data = vec![0; length];
        source.read_exact(&mut data)?;
        trace(header[0], header[1], &data, &mut sink)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn software_marker_exercises_every_profile_and_grid() {
        // Deliberately outside the frozen inventory, including controls.
        let marker = b"SOFTWARE-ONLY: adaptive probe framing fixture\n".repeat(99_107);
        for (index, kib) in [4, 8, 16, 64, 256, 1024].into_iter().enumerate() {
            let slot = index as u8;
            let width = kib * 1024;
            let cfg = config(slot).unwrap();
            assert_eq!(
                (cfg.min_size, cfg.avg_size, cfg.max_size),
                (width / 4, width, width * 4)
            );
            let mut stream = Vec::new();
            trace(b'S', slot, &marker, &mut stream).unwrap();
            let mut memory = Vec::new();
            trace(b'M', slot, &marker, &mut memory).unwrap();
            assert_eq!(stream, memory);
            let mut fixed = Vec::new();
            trace(b'F', slot, &marker, &mut fixed).unwrap();
            assert_eq!(&stream[..32], &fixed[..32]);
            let width = width as usize;
            let count = marker.len().div_ceil(width);
            assert_eq!(&fixed[32..36], &(count as u32).to_le_bytes());
            assert_eq!(fixed.len(), 36 + count * 40);
            for (index, cut) in fixed[36..].chunks_exact(40).enumerate() {
                let offset = index * width;
                let size = width.min(marker.len() - offset);
                assert_eq!(&cut[..4], &(offset as u32).to_le_bytes());
                assert_eq!(&cut[4..8], &(size as u32).to_le_bytes());
                let block = &marker[offset..offset + size];
                assert_eq!(&cut[8..], blake3::hash(block).as_bytes());
            }
        }
    }

    #[test]
    fn isolated_wire_fixture() {
        let mut reference = Vec::new();
        trace(b'S', 3, b"wire-fixture", &mut reference).unwrap();
        for mode in [b'M', b'F'] {
            let mut actual = Vec::new();
            trace(mode, 3, b"wire-fixture", &mut actual).unwrap();
            assert_eq!(reference, actual);
        }
        assert_eq!(reference.len(), 76);
        assert!(trace(b'?', 3, b"", &mut Vec::new()).is_err());
        assert!(trace(b'M', 6, b"", &mut Vec::new()).is_err());
    }
}
