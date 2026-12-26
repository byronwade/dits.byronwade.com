// Standalone reviewer harness. Compare the alternate parallel API with a fresh stream.
use std::io::{self, Read};

use dits_core::{chunk_data_parallel, stream_chunk_reader, ChunkerConfig};

fn main() -> io::Result<()> {
    let mut data = Vec::new();
    io::stdin().take(300_002).read_to_end(&mut data)?;
    assert!(data.len() <= 300_001);
    let config = ChunkerConfig::default();
    assert_eq!(
        (config.min_size, config.avg_size, config.max_size),
        (16_384, 65_536, 262_144)
    );
    let chunks = chunk_data_parallel(&data, &config);
    let mut index = 0;
    let mut cursor = 0;
    stream_chunk_reader(&data[..], &config, |piece| {
        let parallel = &chunks[index];
        assert!(piece.data == parallel.data && piece.hash == parallel.hash);
        let end = cursor + piece.data.len();
        assert_eq!(data.get(cursor..end), Some(&piece.data[..]));
        assert!((1..=262_144).contains(&piece.data.len()));
        assert!(end == data.len() || piece.data.len() >= 16_384);
        println!("{} {} {}", cursor, piece.data.len(), piece.hash.to_hex());
        cursor = end;
        index += 1;
        Ok(())
    })
    .map_err(io::Error::other)?;
    assert_eq!(index, chunks.len());
    assert_eq!(cursor, data.len());
    Ok(())
}
