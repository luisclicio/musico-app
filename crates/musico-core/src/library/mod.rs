//! The music library: included folders, their tracks, favorites and
//! playlists, kept in SQLite.
//!
//! Tracks are found by [`Library::scan`], which only reads the files whose
//! modification time or size changed. Favorites are a playlist of their own
//! (`kind = 'favorites'`) that the schema creates and that cannot be deleted
//! or renamed. Browsing is by folder; there is deliberately no artist or
//! album view.

mod covers;
mod scan;
mod search;
pub mod watch;

use std::{
    collections::BTreeMap,
    path::{Path, PathBuf},
    time::Duration,
};

use rusqlite::{Connection, OptionalExtension, params};

pub use covers::{Covers, accent};
pub use scan::ScanReport;

use crate::playback::Track;

pub type FolderId = i64;
pub type TrackId = i64;
pub type PlaylistId = i64;

/// A library error, worded for people.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Error(pub String);

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Error {}

impl From<rusqlite::Error> for Error {
    fn from(e: rusqlite::Error) -> Self {
        Self(format!("library database: {e}"))
    }
}

pub type Result<T> = std::result::Result<T, Error>;

/// An included folder.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Folder {
    pub id: FolderId,
    pub path: PathBuf,
    pub tracks: u32,
}

/// A folder inside an included one, for browsing.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Subfolder {
    pub path: PathBuf,
    pub name: String,
    /// Tracks in it and in its subfolders.
    pub tracks: u32,
}

/// A track of the library.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LibraryTrack {
    pub id: TrackId,
    pub path: PathBuf,
    pub title: String,
    pub artist: String,
    pub duration: Duration,
    pub favorite: bool,
    /// The cover's thumbnail, when the file or its folder has one.
    pub cover: Option<PathBuf>,
}

impl LibraryTrack {
    /// The track as the player queues it.
    pub fn to_track(&self) -> Track {
        Track::new(self.path.clone(), &self.title, &self.artist, self.duration).with_cover(self.cover.clone())
    }
}

/// A playlist; `favorites` marks the fixed one.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Playlist {
    pub id: PlaylistId,
    pub name: String,
    pub favorites: bool,
    pub tracks: u32,
    pub duration: Duration,
}

const SCHEMA: &str = "
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS folders (
    id   INTEGER PRIMARY KEY,
    path TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS tracks (
    id          INTEGER PRIMARY KEY,
    folder_id   INTEGER NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
    path        TEXT NOT NULL UNIQUE,
    mtime       INTEGER NOT NULL,
    size        INTEGER NOT NULL,
    title       TEXT NOT NULL,
    artist      TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    cover       TEXT,
    search      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tracks_folder ON tracks(folder_id);
-- Audio files that could not be read, so a scan tries them again only once they change.
CREATE TABLE IF NOT EXISTS unreadable (
    path   TEXT PRIMARY KEY,
    mtime  INTEGER NOT NULL,
    size   INTEGER NOT NULL,
    reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS playlists (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'user' CHECK (kind IN ('user', 'favorites'))
);
CREATE UNIQUE INDEX IF NOT EXISTS one_favorites ON playlists(kind) WHERE kind = 'favorites';
CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    track_id    INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    PRIMARY KEY (playlist_id, position)
);
CREATE INDEX IF NOT EXISTS playlist_tracks_track ON playlist_tracks(track_id);
INSERT OR IGNORE INTO playlists (id, name, kind) VALUES (1, 'Favoritas', 'favorites');
";

/// Columns of a [`LibraryTrack`], for [`row_track`]: `t` is `tracks`.
const TRACK_COLUMNS: &str = "t.id, t.path, t.title, t.artist, t.duration_ms, t.cover,
    EXISTS (SELECT 1 FROM playlist_tracks f WHERE f.playlist_id = 1 AND f.track_id = t.id)";

fn row_track(row: &rusqlite::Row<'_>) -> rusqlite::Result<LibraryTrack> {
    Ok(LibraryTrack {
        id: row.get(0)?,
        path: PathBuf::from(row.get::<_, String>(1)?),
        title: row.get(2)?,
        artist: row.get(3)?,
        duration: Duration::from_millis(row.get::<_, i64>(4)?.max(0) as u64),
        cover: row.get::<_, Option<String>>(5)?.map(PathBuf::from),
        favorite: row.get(6)?,
    })
}

/// `path` as stored: absolute, with no trailing slash.
fn key(path: &Path) -> String {
    let s = path.to_string_lossy();
    let s = s.trim_end_matches('/');
    if s.is_empty() { "/".into() } else { s.into() }
}

/// `LIKE` pattern for everything under `dir`.
fn under(dir: &str) -> String {
    format!("{}/%", search::escape_like(dir))
}

pub struct Library {
    db: Connection,
    covers: Covers,
}

/// The id of the favorites playlist.
pub const FAVORITES: PlaylistId = 1;

impl Library {
    /// The large cover of the track at `track` (`Covers::large`).
    pub fn large_cover(&self, track: &Path) -> Option<PathBuf> {
        self.covers.large(track)
    }

    /// Opens (or creates) the library at `db`, keeping cover thumbnails in `covers`.
    pub fn open(db: &Path, covers: &Path) -> Result<Self> {
        if let Some(dir) = db.parent() {
            std::fs::create_dir_all(dir).map_err(|e| Error(format!("{}: {e}", dir.display())))?;
        }
        Self::with(Connection::open(db)?, covers)
    }

    /// A library in memory, for tests.
    pub fn in_memory(covers: &Path) -> Result<Self> {
        Self::with(Connection::open_in_memory()?, covers)
    }

    fn with(db: Connection, covers: &Path) -> Result<Self> {
        db.pragma_update(None, "journal_mode", "WAL")?;
        db.execute_batch(SCHEMA)?;
        Ok(Self { db, covers: Covers::new(covers) })
    }

    // ---------- folders ----------

    /// Includes `path` without looking at the disk, and records `tracks` in
    /// it as a scan would: a library of fictitious tracks for demos and
    /// tests (nothing is played from it).
    pub fn insert_demo(&mut self, path: &Path, tracks: &[(Track, Option<[u8; 3]>)]) -> Result<FolderId> {
        // A drawn cover per color: a diagonal gradient of it, a soft sun and
        // a few horizon lines, so demos and screenshots look like an album.
        let covers: Vec<Option<String>> = tracks
            .iter()
            .map(|(_, color)| {
                let c = (*color)?.map(f32::from);
                let mix = |a: [f32; 3], b: [f32; 3], t: f32| [0, 1, 2].map(|i| a[i] + (b[i] - a[i]) * t.clamp(0.0, 1.0));
                let light = mix(c, [255.0; 3], 0.45);
                let deep = mix(c, [12.0, 10.0, 28.0], 0.7);
                let sun = mix(c, [255.0, 248.0, 225.0], 0.75);
                let img = image::RgbImage::from_fn(256, 256, |x, y| {
                    let (fx, fy) = (x as f32 / 255.0, y as f32 / 255.0);
                    let mut p = mix(light, deep, (fx * 0.35 + fy * 0.65).powf(0.9));
                    // The sun, with a soft glow around it.
                    let (dx, dy) = (fx - 0.62, fy - 0.42);
                    let d = (dx * dx + dy * dy).sqrt();
                    p = mix(p, sun, (1.0 - (d - 0.17) / 0.012).clamp(0.0, 1.0).max(((0.36 - d) / 0.36).clamp(0.0, 1.0).powi(2) * 0.35));
                    // Horizon lines over the lower third, closer as they near it.
                    if fy > 0.64 {
                        let k = ((fy - 0.64) / 0.36).sqrt() * 7.0;
                        if k.fract() < 0.12 {
                            p = mix(p, deep, 0.55);
                        }
                    }
                    image::Rgb(p.map(|v| v.round() as u8))
                });
                let mut png = std::io::Cursor::new(Vec::new());
                img.write_to(&mut png, image::ImageFormat::Png).ok()?;
                self.covers.thumbnail(png.get_ref()).map(|p| key(&p))
            })
            .collect();
        let tx = self.db.transaction()?;
        tx.execute("INSERT INTO folders (path) VALUES (?1)", [key(path)])?;
        let id = tx.last_insert_rowid();
        for ((t, _), cover) in tracks.iter().zip(&covers) {
            let name = t.path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            tx.execute(
                "INSERT INTO tracks (folder_id, path, mtime, size, title, artist, duration_ms, cover, search)
                 VALUES (?1, ?2, 0, 0, ?3, ?4, ?5, ?6, ?7)",
                params![id, key(&t.path), t.title, t.artist, t.duration.as_millis() as i64, cover,
                        search::fold(&format!("{} {} {}", t.title, t.artist, name))],
            )?;
        }
        tx.commit()?;
        Ok(id)
    }


    /// Includes `path`. A folder inside an included one is refused; included
    /// folders inside `path` are merged into it.
    /// A number that changes when another connection (another process: the
    /// window and the terminal share the database) commits a change. This
    /// connection's own changes leave it as it is.
    pub fn data_version(&self) -> Result<i64> {
        Ok(self.db.query_row("PRAGMA data_version", [], |r| r.get(0))?)
    }

    pub fn add_folder(&mut self, path: &Path) -> Result<FolderId> {
        if !path.is_absolute() {
            return Err(Error(format!("{}: not an absolute path", path.display())));
        }
        if !path.is_dir() {
            return Err(Error(format!("{}: not a folder", path.display())));
        }
        let path = key(path);
        for f in self.folders()? {
            let other = key(&f.path);
            if other == path || path.starts_with(&format!("{other}/")) {
                return Err(Error(format!("{path} is already in {other}")));
            }
        }
        let tx = self.db.transaction()?;
        tx.execute("INSERT INTO folders (path) VALUES (?1)", [&path])?;
        let id = tx.last_insert_rowid();
        tx.execute("UPDATE tracks SET folder_id = ?1 WHERE path LIKE ?2 ESCAPE '\\'", params![id, under(&path)])?;
        tx.execute("DELETE FROM folders WHERE id != ?1 AND path LIKE ?2 ESCAPE '\\'", params![id, under(&path)])?;
        tx.commit()?;
        Ok(id)
    }

    /// Stops including folder `id`: its tracks leave the library, the
    /// favorites and the playlists. The files stay on disk.
    pub fn remove_folder(&mut self, id: FolderId) -> Result<()> {
        let tx = self.db.transaction()?;
        let playlists: Vec<PlaylistId> = {
            let mut st = tx.prepare(
                "SELECT DISTINCT playlist_id FROM playlist_tracks WHERE track_id IN (SELECT id FROM tracks WHERE folder_id = ?1)",
            )?;
            st.query_map([id], |r| r.get(0))?.collect::<rusqlite::Result<_>>()?
        };
        tx.execute("DELETE FROM folders WHERE id = ?1", [id])?;
        for p in playlists {
            renumber(&tx, p)?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn folders(&self) -> Result<Vec<Folder>> {
        let mut st = self.db.prepare(
            "SELECT f.id, f.path, (SELECT COUNT(*) FROM tracks t WHERE t.folder_id = f.id) FROM folders f ORDER BY f.path",
        )?;
        let rows = st.query_map([], |r| Ok(Folder { id: r.get(0)?, path: PathBuf::from(r.get::<_, String>(1)?), tracks: r.get(2)? }))?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    /// The folders directly inside `dir` that hold tracks, with their counts.
    pub fn subfolders(&self, dir: &Path) -> Result<Vec<Subfolder>> {
        let dir = key(dir);
        let mut st = self.db.prepare("SELECT path FROM tracks WHERE path LIKE ?1 ESCAPE '\\'")?;
        let mut counts: BTreeMap<String, u32> = BTreeMap::new();
        for path in st.query_map([under(&dir)], |r| r.get::<_, String>(0))? {
            let path = path?;
            let rest = &path[dir.len() + 1..];
            if let Some((name, _)) = rest.split_once('/') {
                *counts.entry(name.to_owned()).or_default() += 1;
            }
        }
        let mut out: Vec<Subfolder> = counts
            .into_iter()
            .map(|(name, tracks)| Subfolder { path: Path::new(&dir).join(&name), name, tracks })
            .collect();
        out.sort_by_key(|f| search::fold(&f.name));
        Ok(out)
    }

    // ---------- tracks ----------

    /// Every track, by title.
    pub fn tracks(&self) -> Result<Vec<LibraryTrack>> {
        self.query_tracks("", &[], "ORDER BY t.search")
    }

    /// The tracks directly in `dir` (not in its subfolders), by file name.
    pub fn tracks_in(&self, dir: &Path) -> Result<Vec<LibraryTrack>> {
        let dir = key(dir);
        let pattern = under(&dir);
        let nested = format!("{}/%/%", search::escape_like(&dir));
        self.query_tracks(
            "WHERE t.path LIKE ?1 ESCAPE '\\' AND t.path NOT LIKE ?2 ESCAPE '\\'",
            &[&pattern, &nested],
            "ORDER BY t.path",
        )
    }

    /// Tracks whose title, artist or file name hold every word of `query`,
    /// ignoring case and accents.
    pub fn search(&self, query: &str) -> Result<Vec<LibraryTrack>> {
        let words: Vec<String> = search::fold(query).split_whitespace().map(|w| format!("%{}%", search::escape_like(w))).collect();
        if words.is_empty() {
            return Ok(Vec::new());
        }
        let clause = (1..=words.len()).map(|i| format!("t.search LIKE ?{i} ESCAPE '\\'")).collect::<Vec<_>>().join(" AND ");
        let args: Vec<&dyn rusqlite::ToSql> = words.iter().map(|w| w as &dyn rusqlite::ToSql).collect();
        self.query_tracks(&format!("WHERE {clause}"), &args, "ORDER BY t.search LIMIT 500")
    }

    pub fn track(&self, id: TrackId) -> Result<Option<LibraryTrack>> {
        Ok(self.query_tracks("WHERE t.id = ?1", &[&id], "")?.pop())
    }

    fn query_tracks(&self, filter: &str, args: &[&dyn rusqlite::ToSql], order: &str) -> Result<Vec<LibraryTrack>> {
        let sql = format!("SELECT {TRACK_COLUMNS} FROM tracks t {filter} {order}");
        let mut st = self.db.prepare(&sql)?;
        let rows = st.query_map(args, row_track)?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    // ---------- favorites ----------

    /// Adds or removes `track` from the favorites; whether it is one now.
    pub fn toggle_favorite(&mut self, track: TrackId) -> Result<bool> {
        let tx = self.db.transaction()?;
        let removed = tx.execute("DELETE FROM playlist_tracks WHERE playlist_id = ?1 AND track_id = ?2", params![FAVORITES, track])?;
        if removed > 0 {
            renumber(&tx, FAVORITES)?;
        } else {
            append(&tx, FAVORITES, &[track])?;
        }
        tx.commit()?;
        Ok(removed == 0)
    }

    // ---------- playlists ----------

    /// The favorites first, then the others by name.
    pub fn playlists(&self) -> Result<Vec<Playlist>> {
        let mut st = self.db.prepare(
            "SELECT p.id, p.name, p.kind = 'favorites', COUNT(t.id), COALESCE(SUM(t.duration_ms), 0)
             FROM playlists p LEFT JOIN playlist_tracks i ON i.playlist_id = p.id LEFT JOIN tracks t ON t.id = i.track_id
             GROUP BY p.id ORDER BY p.kind = 'favorites' DESC, p.name COLLATE NOCASE",
        )?;
        let rows = st.query_map([], |r| {
            Ok(Playlist {
                id: r.get(0)?,
                name: r.get(1)?,
                favorites: r.get(2)?,
                tracks: r.get(3)?,
                duration: Duration::from_millis(r.get::<_, i64>(4)?.max(0) as u64),
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    pub fn create_playlist(&mut self, name: &str) -> Result<PlaylistId> {
        let name = playlist_name(name)?;
        self.db.execute("INSERT INTO playlists (name) VALUES (?1)", [name])?;
        Ok(self.db.last_insert_rowid())
    }

    pub fn rename_playlist(&mut self, id: PlaylistId, name: &str) -> Result<()> {
        let name = playlist_name(name)?;
        self.user_playlist(id)?;
        self.db.execute("UPDATE playlists SET name = ?2 WHERE id = ?1", params![id, name])?;
        Ok(())
    }

    /// Deletes playlist `id`; its tracks stay in the library.
    pub fn delete_playlist(&mut self, id: PlaylistId) -> Result<()> {
        self.user_playlist(id)?;
        self.db.execute("DELETE FROM playlists WHERE id = ?1", [id])?;
        Ok(())
    }

    /// The tracks of playlist `id`, in order.
    pub fn playlist_tracks(&self, id: PlaylistId) -> Result<Vec<LibraryTrack>> {
        self.query_tracks(
            "JOIN playlist_tracks i ON i.track_id = t.id WHERE i.playlist_id = ?1",
            &[&id],
            "ORDER BY i.position",
        )
    }

    /// Adds `tracks` at the end of playlist `id` (the same track may be in
    /// a playlist more than once; not in the favorites).
    pub fn add_to_playlist(&mut self, id: PlaylistId, tracks: &[TrackId]) -> Result<()> {
        let tx = self.db.transaction()?;
        let tracks: Vec<TrackId> = if id == FAVORITES {
            let mut st = tx.prepare("SELECT 1 FROM playlist_tracks WHERE playlist_id = 1 AND track_id = ?1")?;
            let mut fresh = Vec::new();
            for &t in tracks {
                if !st.exists([t])? && !fresh.contains(&t) {
                    fresh.push(t);
                }
            }
            fresh
        } else {
            tracks.to_vec()
        };
        append(&tx, id, &tracks)?;
        tx.commit()?;
        Ok(())
    }

    /// Removes the track at `position` of playlist `id`.
    pub fn remove_from_playlist(&mut self, id: PlaylistId, position: u32) -> Result<()> {
        let tx = self.db.transaction()?;
        tx.execute("DELETE FROM playlist_tracks WHERE playlist_id = ?1 AND position = ?2", params![id, position])?;
        renumber(&tx, id)?;
        tx.commit()?;
        Ok(())
    }

    /// Moves the track at `from` to `to` in playlist `id`.
    pub fn move_in_playlist(&mut self, id: PlaylistId, from: u32, to: u32) -> Result<()> {
        let tx = self.db.transaction()?;
        let mut items = items(&tx, id)?;
        if (from as usize) < items.len() {
            let t = items.remove(from as usize);
            items.insert((to as usize).min(items.len()), t);
            write_items(&tx, id, &items)?;
        }
        tx.commit()?;
        Ok(())
    }

    fn user_playlist(&self, id: PlaylistId) -> Result<()> {
        let kind: Option<String> = self.db.query_row("SELECT kind FROM playlists WHERE id = ?1", [id], |r| r.get(0)).optional()?;
        match kind.as_deref() {
            None => Err(Error("no such playlist".into())),
            Some("favorites") => Err(Error("the favorites cannot be renamed or deleted".into())),
            _ => Ok(()),
        }
    }
}

/// `tracks` without repeated copies of one song (the same title and artist,
/// ignoring case and accents, and lengths at most a second apart): of each
/// group the first with a cover stays, else the first. The order is kept.
pub fn without_duplicates(tracks: Vec<LibraryTrack>) -> Vec<LibraryTrack> {
    use std::collections::HashMap;
    let mut groups: HashMap<(String, String), Vec<usize>> = HashMap::new();
    let mut keep = vec![true; tracks.len()];
    for (i, t) in tracks.iter().enumerate() {
        let copies = groups.entry((search::fold(t.title.trim()), search::fold(t.artist.trim()))).or_default();
        let twin = copies.iter().copied().find(|&j| tracks[j].duration.abs_diff(t.duration) <= Duration::from_secs(1));
        match twin {
            Some(j) if tracks[j].cover.is_none() && t.cover.is_some() => {
                keep[j] = false;
                copies.retain(|&k| k != j);
                copies.push(i);
            }
            Some(_) => keep[i] = false,
            None => copies.push(i),
        }
    }
    tracks.into_iter().zip(keep).filter_map(|(t, k)| k.then_some(t)).collect()
}

fn playlist_name(name: &str) -> Result<&str> {
    let name = name.trim();
    if name.is_empty() { Err(Error("a playlist needs a name".into())) } else { Ok(name) }
}

fn items(tx: &rusqlite::Transaction<'_>, id: PlaylistId) -> Result<Vec<TrackId>> {
    let mut st = tx.prepare("SELECT track_id FROM playlist_tracks WHERE playlist_id = ?1 ORDER BY position")?;
    let rows = st.query_map([id], |r| r.get(0))?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

fn write_items(tx: &rusqlite::Transaction<'_>, id: PlaylistId, tracks: &[TrackId]) -> Result<()> {
    tx.execute("DELETE FROM playlist_tracks WHERE playlist_id = ?1", [id])?;
    let mut st = tx.prepare("INSERT INTO playlist_tracks (playlist_id, position, track_id) VALUES (?1, ?2, ?3)")?;
    for (i, t) in tracks.iter().enumerate() {
        st.execute(params![id, i as i64, t])?;
    }
    Ok(())
}

fn append(tx: &rusqlite::Transaction<'_>, id: PlaylistId, tracks: &[TrackId]) -> Result<()> {
    let next: i64 = tx.query_row("SELECT COALESCE(MAX(position) + 1, 0) FROM playlist_tracks WHERE playlist_id = ?1", [id], |r| r.get(0))?;
    let mut st = tx.prepare("INSERT INTO playlist_tracks (playlist_id, position, track_id) VALUES (?1, ?2, ?3)")?;
    for (i, t) in tracks.iter().enumerate() {
        st.execute(params![id, next + i as i64, t])?;
    }
    Ok(())
}

/// Closes the gaps a deletion left in playlist `id`'s positions.
fn renumber(tx: &rusqlite::Transaction<'_>, id: PlaylistId) -> Result<()> {
    let tracks = items(tx, id)?;
    write_items(tx, id, &tracks)
}

#[cfg(test)]
mod tests;

#[cfg(test)]
mod data_version_tests {
    use super::*;

    #[test]
    fn another_connection_changes_the_data_version() {
        let dir = std::env::temp_dir().join(format!("musico-dv-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let db = dir.join("library.db");
        let a = Library::open(&db, &dir.join("covers")).unwrap();
        let mut b = Library::open(&db, &dir.join("covers")).unwrap();
        let before = a.data_version().unwrap();
        b.create_playlist("Outra").unwrap();
        assert_ne!(a.data_version().unwrap(), before);
        let own = b.data_version().unwrap();
        b.create_playlist("Mais uma").unwrap();
        assert_eq!(b.data_version().unwrap(), own);
        std::fs::remove_dir_all(&dir).ok();
    }
}
