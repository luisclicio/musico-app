//! Writes WAV files for tests.
#![allow(dead_code)]

use std::{fs::File, io::Write, path::Path};

/// A 16-bit PCM WAV of `secs` seconds of a quiet tone, `channels` wide.
pub fn write(path: &Path, rate: u32, channels: u16, secs: f32) {
    let frames = (rate as f32 * secs) as u32;
    let data = frames * channels as u32 * 2;
    let mut f = File::create(path).unwrap();
    f.write_all(b"RIFF").unwrap();
    f.write_all(&(36 + data).to_le_bytes()).unwrap();
    f.write_all(b"WAVEfmt ").unwrap();
    f.write_all(&16u32.to_le_bytes()).unwrap();
    f.write_all(&1u16.to_le_bytes()).unwrap();
    f.write_all(&channels.to_le_bytes()).unwrap();
    f.write_all(&rate.to_le_bytes()).unwrap();
    f.write_all(&(rate * channels as u32 * 2).to_le_bytes()).unwrap();
    f.write_all(&(channels * 2).to_le_bytes()).unwrap();
    f.write_all(&16u16.to_le_bytes()).unwrap();
    f.write_all(b"data").unwrap();
    f.write_all(&data.to_le_bytes()).unwrap();
    for i in 0..frames {
        let v = ((i as f32 * 440.0 * std::f32::consts::TAU / rate as f32).sin() * 3000.0) as i16;
        for _ in 0..channels {
            f.write_all(&v.to_le_bytes()).unwrap();
        }
    }
}

