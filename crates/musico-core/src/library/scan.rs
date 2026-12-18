//! Bringing the library in line with the disk.

use std::{
    collections::HashMap,
    path::Path,
    time::{Duration, UNIX_EPOCH},
};

use rusqlite::params;

use super::{FolderId, Library, PlaylistId, Result, key, renumber, search::fold, under};
use crate::audio;

/// What a scan changed.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ScanReport {
    pub added: u32,
    pub updated: u32,
    pub removed: u32,
    /// Audio files that could not be read (damaged, or a codec with no decoder).
    pub failed: u32,
}

impl ScanReport {
    fn merge(&mut self, o: ScanReport) {
        self.added += o.added;
        self.updated += o.updated;
        self.removed += o.removed;
        self.failed += o.failed;
    }
}

/// A file's modification time (nanoseconds) and size, what tells a change.
fn stamp(path: &Path) -> Option<(i64, i64)> {
    let meta = std::fs::metadata(path).ok()?;
    let mtime = meta.modified().ok()?.duration_since(UNIX_EPOCH).unwrap_or(Duration::ZERO).as_nanos() as i64;
    Some((mtime, meta.len() as i64))
}

impl Library {
    /// Scans every included folder. `progress` gets (files looked at, files in all).
    pub fn scan(&mut self, mut progress: impl FnMut(u32, u32)) -> Result<ScanReport> {
        self.covers.reset();
        let folders = self.folders()?;
        let files: Vec<_> = folders.iter().map(|f| audio::audio_files(&f.path)).collect();
        let total = files.iter().map(Vec::len).sum::<usize>() as u32;
        let mut done = 0;
        let mut report = ScanReport::default();
        for (folder, files) in folders.iter().zip(files) {
            report.merge(self.scan_folder(folder.id, &folder.path, &files, &mut |n| {
                done += n;
                progress(done, total);
            })?);
        }
        Ok(report)
    }

    /// Rescans the included folder that holds `path` (a file or a folder that
    /// changed on disk); nothing when no included folder holds it.
    pub fn rescan_path(&mut self, path: &Path) -> Result<ScanReport> {
        let path = key(path);
        let Some(folder) = self.folders()?.into_iter().find(|f| {
            let root = key(&f.path);
            path == root || path.starts_with(&format!("{root}/"))
        }) else {
            return Ok(ScanReport::default());
        };
        self.covers.reset();
        let files = audio::audio_files(&folder.path);
        self.scan_folder(folder.id, &folder.path, &files, &mut |_| {})
    }

    fn scan_folder(&mut self, id: FolderId, root: &Path, files: &[std::path::PathBuf], progress: &mut dyn FnMut(u32)) -> Result<ScanReport> {
        let mut report = ScanReport::default();
        let known: HashMap<String, (i64, i64, i64)> = {
            let mut st = self.db.prepare("SELECT path, id, mtime, size FROM tracks WHERE path LIKE ?1 ESCAPE '\\'")?;
            let rows = st.query_map([under(&key(root))], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?, r.get(3)?))))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let unreadable: HashMap<String, (i64, i64)> = {
            let mut st = self.db.prepare("SELECT path, mtime, size FROM unreadable WHERE path LIKE ?1 ESCAPE '\\'")?;
            let rows = st.query_map([under(&key(root))], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?))))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let mut seen = std::collections::HashSet::new();
        let files_set: std::collections::HashSet<String> = files.iter().map(|f| key(f)).collect();
        let mut changed = Vec::new();
        for (i, file) in files.iter().enumerate() {
            let path = key(file);
            seen.insert(path.clone());
            let Some((mtime, size)) = stamp(file) else { continue };
            if unreadable.get(&path) == Some(&(mtime, size)) {
                report.failed += 1;
                seen.remove(&path);
                continue;
            }
            match known.get(&path) {
                Some(&(_, m, s)) if m == mtime && s == size => {}
                old => changed.push((file, path, mtime, size, old.is_some())),
            }
            if i % 64 == 63 {
                progress(64);
            }
        }
        progress((files.len() % 64) as u32);

        // Reading files is the slow part: it happens outside the transaction.
        let mut rows = Vec::new();
        let mut failures = Vec::new();
        for (file, path, mtime, size, existed) in changed {
            match audio::probe_with_cover(file) {
                Ok((track, picture)) => {
                    let cover = picture
                        .and_then(|p| self.covers.thumbnail(&p))
                        .or_else(|| file.parent().and_then(|d| self.covers.folder(d)));
                    let name = file.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                    let search = fold(&format!("{} {} {}", track.title, track.artist, name));
                    rows.push((path, mtime, size, track, cover, search));
                    if existed { report.updated += 1 } else { report.added += 1 }
                }
                Err(reason) => {
                    report.failed += 1;
                    failures.push((path.clone(), mtime, size, reason));
                    // A file that became unreadable leaves the library.
                    seen.remove(&path);
                }
            }
        }

        let tx = self.db.transaction()?;
        {
            let mut upsert = tx.prepare(
                "INSERT INTO tracks (folder_id, path, mtime, size, title, artist, duration_ms, cover, search)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                 ON CONFLICT(path) DO UPDATE SET folder_id = ?1, mtime = ?3, size = ?4, title = ?5, artist = ?6,
                     duration_ms = ?7, cover = ?8, search = ?9",
            )?;
            for (path, mtime, size, track, cover, search) in &rows {
                upsert.execute(params![
                    id,
                    path,
                    mtime,
                    size,
                    track.title,
                    track.artist,
                    track.duration.as_millis() as i64,
                    cover.as_ref().map(|c| c.to_string_lossy().into_owned()),
                    search
                ])?;
            }
            let gone: Vec<i64> = known.iter().filter(|(p, _)| !seen.contains(*p)).map(|(_, &(tid, _, _))| tid).collect();
            let mut touched: Vec<PlaylistId> = Vec::new();
            for tid in &gone {
                let mut st = tx.prepare_cached("SELECT DISTINCT playlist_id FROM playlist_tracks WHERE track_id = ?1")?;
                for p in st.query_map([tid], |r| r.get(0))? {
                    let p = p?;
                    if !touched.contains(&p) {
                        touched.push(p);
                    }
                }
                tx.execute("DELETE FROM tracks WHERE id = ?1", [tid])?;
            }
            for p in touched {
                renumber(&tx, p)?;
            }
            report.removed = gone.len() as u32;
            let mut fail = tx.prepare("INSERT OR REPLACE INTO unreadable (path, mtime, size, reason) VALUES (?1, ?2, ?3, ?4)")?;
            for (path, mtime, size, reason) in &failures {
                fail.execute(params![path, mtime, size, reason])?;
            }
            let mut forget = tx.prepare("DELETE FROM unreadable WHERE path = ?1")?;
            for row in &rows {
                forget.execute([&row.0])?;
            }
            for path in unreadable.keys().filter(|p| !files_set.contains(p.as_str())) {
                forget.execute([path])?;
            }
        }
        tx.commit()?;
        Ok(report)
    }
}
