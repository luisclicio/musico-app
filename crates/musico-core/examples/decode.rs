//! Decodes a file and reports its frames: `cargo run -p musico-core --example decode -- <file> [start-seconds]`.

use std::{path::Path, time::Duration};

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args.next().expect("a file");
    let start = args.next().map_or(0.0, |s| s.parse().unwrap());
    let mut d = musico_core::audio::Decoder::open(Path::new(&path), Duration::from_secs_f64(start)).unwrap();
    let (mut frames, mut peak) = (0usize, 0f32);
    while let Some(chunk) = d.next_chunk().unwrap() {
        frames += chunk.len() / 2;
        peak = chunk.iter().fold(peak, |p, v| p.max(v.abs()));
    }
    println!("{} Hz, {:.1} s decoded, peak {peak:.2}", d.rate(), frames as f64 / d.rate() as f64);
}
