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
/// The longest side of a large cover (`Covers::large`).
pub const LARGE: u32 = 640;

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
        self.resized(picture, SIZE, "")
    }

    /// The cover of the track at `track` at up to `LARGE` px, for a page
    /// that shows it big: its embedded picture, else its folder's cover.
    /// Made on demand, the first time, and kept beside the thumbnails.
    pub fn large(&self, track: &Path) -> Option<PathBuf> {
        let picture = match crate::audio::probe_with_cover(track) {
            Ok((_, Some(picture))) => picture.into_vec(),
            _ => std::fs::read(find_folder_cover(track.parent()?)?).ok()?,
        };
        self.resized(&picture, LARGE, "-large")
    }

    fn resized(&self, picture: &[u8], side: u32, suffix: &str) -> Option<PathBuf> {
        let path = self.dir.join(format!("{:016x}{suffix}.jpg", xxh3_64(picture)));
        if path.exists() {
            return Some(path);
        }
        let image = image::load_from_memory(picture).ok()?;
        let thumb = if image.width().max(image.height()) > side {
            image.resize(side, side, FilterType::Lanczos3).into_rgb8()
        } else {
            image.into_rgb8()
        };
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

/// A cover's accent: the hue (degrees) and saturation (0 to 1) that most of
/// its colorful pixels share; `None` for a gray, black or white cover.
pub fn accent(cover: &Path) -> Option<(f32, f32)> {
    let image = image::open(cover).ok()?.resize(48, 48, FilterType::Triangle).to_rgb8();
    // 36 hue buckets of 10°, each pixel weighted by how colorful it is.
    let mut weight = [0f32; 36];
    let mut saturation = [0f32; 36];
    let mut hues = [0f32; 36];
    for p in image.pixels() {
        let [r, g, b] = p.0.map(|c| f32::from(c) / 255.0);
        let (max, min) = (r.max(g).max(b), r.min(g).min(b));
        let chroma = max - min;
        // Near gray, near black or near white: no hue to speak of.
        if chroma < 0.12 || max < 0.15 || min > 0.92 {
            continue;
        }
        let hue = if max == r {
            60.0 * ((g - b) / chroma).rem_euclid(6.0)
        } else if max == g {
            60.0 * ((b - r) / chroma + 2.0)
        } else {
            60.0 * ((r - g) / chroma + 4.0)
        };
        let light = (max + min) / 2.0;
        let sat = chroma / (1.0 - (2.0 * light - 1.0).abs()).max(1e-3);
        let bucket = (hue / 10.0) as usize % 36;
        weight[bucket] += chroma;
        saturation[bucket] += sat.min(1.0) * chroma;
        hues[bucket] += hue * chroma;
    }
    // The strongest 30° band: a bucket and its two neighbors.
    let band = |i: usize| weight[(i + 35) % 36] + weight[i] + weight[(i + 1) % 36];
    let best = (0..36).max_by(|&a, &b| band(a).total_cmp(&band(b)))?;
    let total: f32 = weight.iter().sum();
    let pixels = (image.width() * image.height()) as f32;
    // Too little color in the cover: leave the app's own accent.
    if total < 0.02 * pixels || band(best) < 0.15 * total {
        return None;
    }
    // The band's mean hue and saturation, its buckets weighted by color.
    let (mut h, mut sat, mut w) = (0.0, 0.0, 0.0);
    for i in [(best + 35) % 36, best, (best + 1) % 36] {
        if weight[i] == 0.0 {
            continue;
        }
        let mut mean = hues[i] / weight[i];
        // Across 0°, measure from the band's center.
        let center = best as f32 * 10.0 + 5.0;
        if mean - center > 180.0 {
            mean -= 360.0;
        } else if center - mean > 180.0 {
            mean += 360.0;
        }
        h += mean * weight[i];
        sat += saturation[i];
        w += weight[i];
    }
    Some(((h / w).rem_euclid(360.0), sat / w))
}
