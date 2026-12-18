//! Cover thumbnails: each picture is stored once, as a 256 px JPEG named by
//! the hash of its bytes, so the tracks of an album share one file.

use std::{
    collections::HashMap,
    path::{Path, PathBuf},
};

use image::{ImageFormat, imageops::FilterType};
use xxhash_rust::xxh3::xxh3_64;

/// The longest side of a thumbnail.
pub const SIZE: u32 = 256;

/// File names a folder's cover goes by, in order of preference.
const FOLDER_COVERS: &[&str] = &["cover", "folder", "front", "album"];
const FOLDER_COVER_EXTENSIONS: &[&str] = &["jpg", "jpeg", "png", "webp"];

pub struct Covers {
    dir: PathBuf,
    /// A folder's cover thumbnail, looked up once per scan.
    folders: HashMap<PathBuf, Option<PathBuf>>,
}

impl Covers {
    pub fn new(dir: &Path) -> Self {
        Self { dir: dir.to_owned(), folders: HashMap::new() }
    }

    /// Forgets the folders looked up, before a scan.
    pub fn reset(&mut self) {
        self.folders.clear();
    }

    /// The thumbnail of `picture`, made the first time it is seen; `None`
    /// when it is not an image.
    pub fn thumbnail(&self, picture: &[u8]) -> Option<PathBuf> {
        let path = self.dir.join(format!("{:016x}.jpg", xxh3_64(picture)));
        if path.exists() {
            return Some(path);
        }
        let image = image::load_from_memory(picture).ok()?;
        let thumb = image.resize(SIZE, SIZE, FilterType::Triangle).into_rgb8();
        std::fs::create_dir_all(&self.dir).ok()?;
        // Written aside and renamed, so a reader never sees half a file.
        let partial = path.with_extension("part");
        thumb.save_with_format(&partial, ImageFormat::Jpeg).ok()?;
        std::fs::rename(&partial, &path).ok()?;
        Some(path)
    }

    /// The thumbnail of the cover file in `dir` (`cover.jpg`, `folder.png`...).
    pub fn folder(&mut self, dir: &Path) -> Option<PathBuf> {
        if let Some(found) = self.folders.get(dir) {
            return found.clone();
        }
        let found = find_folder_cover(dir).and_then(|f| std::fs::read(f).ok()).and_then(|bytes| self.thumbnail(&bytes));
        self.folders.insert(dir.to_owned(), found.clone());
        found
    }
}

fn find_folder_cover(dir: &Path) -> Option<PathBuf> {
    let entries: Vec<PathBuf> = std::fs::read_dir(dir).ok()?.flatten().map(|e| e.path()).collect();
    for name in FOLDER_COVERS {
        for path in &entries {
            let stem = path.file_stem().and_then(|s| s.to_str()).map(str::to_ascii_lowercase);
            let ext = path.extension().and_then(|s| s.to_str()).map(str::to_ascii_lowercase);
            if stem.as_deref() == Some(name) && ext.is_some_and(|e| FOLDER_COVER_EXTENSIONS.contains(&e.as_str())) {
                return Some(path.clone());
            }
        }
    }
    None
}
