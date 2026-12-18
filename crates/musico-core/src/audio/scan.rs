//! Finding the audio files in a folder, until the library exists.

use std::path::{Path, PathBuf};

use crate::playback::Track;

/// The extensions the decoder reads.
pub const EXTENSIONS: &[&str] = &["mp3", "flac", "ogg", "oga", "opus", "m4a", "mp4", "aac", "wav"];

/// The tracks under `dir` and its subfolders, by path; files that cannot be
/// read are left out.
pub fn scan(dir: &Path) -> Vec<Track> {
    audio_files(dir).iter().filter_map(|p| super::probe(p).ok()).collect()
}

/// The audio files under `dir` and its subfolders, sorted, by extension
/// only (nothing is opened).
pub fn audio_files(dir: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    walk(dir, &mut files);
    files.sort();
    files
}

/// Whether `path` has an audio file's extension.
pub fn is_audio(path: &Path) -> bool {
    path.extension().and_then(|e| e.to_str()).is_some_and(|e| EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
}

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            walk(&path, out);
        } else if is_audio(&path) {
            out.push(path);
        }
    }
}
