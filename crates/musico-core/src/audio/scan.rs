//! Finding the audio files in a folder, until the library exists.

use std::path::{Path, PathBuf};

use crate::playback::Track;

/// The extensions the decoder reads.
pub const EXTENSIONS: &[&str] = &["mp3", "flac", "ogg", "oga", "m4a", "mp4", "aac", "wav"];

/// The tracks under `dir` and its subfolders, by path; files that cannot be
/// read are left out.
pub fn scan(dir: &Path) -> Vec<Track> {
    let mut files = Vec::new();
    walk(dir, &mut files);
    files.sort();
    files.iter().filter_map(|p| super::probe(p).ok()).collect()
}

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            walk(&path, out);
        } else if path
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
        {
            out.push(path);
        }
    }
}
