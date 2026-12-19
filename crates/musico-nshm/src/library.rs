//! `Library`: musico-core's library in the app's data folder, its folders
//! watched. Every call that touches the database runs off the engine thread
//! (`blocking`) and resolves as a Promise.

use std::{
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
        mpsc,
    },
    thread,
};

use musico_core::library::{self as core, watch::Watcher};
use nsh_core::prelude::*;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};

/// An included folder.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct LibraryFolder {
    pub id: i64,
    pub path: String,
    /// Tracks found in it.
    pub tracks: u32,
}

/// A folder inside an included one.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct LibrarySubfolder {
    pub path: String,
    pub name: String,
    /// Tracks in it and in its subfolders.
    pub tracks: u32,
}

/// A track of the library.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct LibraryTrack {
    pub id: i64,
    pub path: String,
    pub title: String,
    pub artist: String,
    /// Seconds.
    pub duration: f64,
    pub favorite: bool,
    /// The cover thumbnail's path, or an empty string.
    pub cover: String,
}

/// A playlist; `favorites` marks the fixed one, which cannot be renamed or deleted.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct LibraryPlaylist {
    pub id: i64,
    pub name: String,
    pub favorites: bool,
    pub tracks: u32,
    /// Seconds.
    pub duration: f64,
}

/// What a scan changed.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct ScanReport {
    pub added: u32,
    pub updated: u32,
    pub removed: u32,
    /// Audio files that could not be read.
    pub failed: u32,
}

/// What `onChange` listeners hear: a scan's progress (`done` of `total`
/// files), or that the library changed (`total` 0).
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct LibraryChange {
    pub scanning: bool,
    pub done: u32,
    pub total: u32,
}

fn path_string(p: &Path) -> String {
    p.display().to_string()
}

impl From<core::LibraryTrack> for LibraryTrack {
    fn from(t: core::LibraryTrack) -> Self {
        Self {
            id: t.id,
            path: path_string(&t.path),
            title: t.title,
            artist: t.artist,
            duration: t.duration.as_secs_f64(),
            favorite: t.favorite,
            cover: t.cover.as_deref().map(path_string).unwrap_or_default(),
        }
    }
}

impl From<core::ScanReport> for ScanReport {
    fn from(r: core::ScanReport) -> Self {
        Self { added: r.added, updated: r.updated, removed: r.removed, failed: r.failed }
    }
}

/// A cover's accent color (`coverAccent`).
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct CoverAccent {
    /// The cover has a color to speak of.
    pub found: bool,
    /// Degrees, 0 to 360.
    pub hue: f64,
    /// 0 to 1.
    pub saturation: f64,
}

/// What a track's file says about itself (`trackDetails`). A value the file
/// does not state is empty or 0.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct TrackDetails {
    /// The file could be read.
    pub found: bool,
    /// The album tag.
    pub album: String,
    /// The year it was recorded or released.
    pub year: String,
    /// The genre tag.
    pub genre: String,
    /// The container, from the extension: `MP3`, `FLAC`, `OPUS`…
    pub format: String,
    /// In Hz.
    pub sample_rate: f64,
    /// Audio channels.
    pub channels: f64,
    /// Bits per sample, for lossless formats.
    pub bits: f64,
    /// Average bitrate, in kbit/s.
    pub bitrate: f64,
    /// In bytes.
    pub size: f64,
}

/// A list of the library as TSX gets it, without duplicates when `hide` says so.
fn listed(list: Vec<core::LibraryTrack>, hide: &AtomicBool) -> Vec<LibraryTrack> {
    tracks(if hide.load(Ordering::Relaxed) { core::without_duplicates(list) } else { list })
}

fn tracks(list: Vec<core::LibraryTrack>) -> Vec<LibraryTrack> {
    list.into_iter().map(Into::into).collect()
}

type Shared = Arc<Mutex<core::Library>>;

/// The music library: included folders, their tracks, favorites and
/// playlists. Changes found on disk are scanned on their own and reported
/// through `onChange` once `listen()` runs.
#[class]
pub struct Library {
    inner: Shared,
    /// Lists of the library leave out repeated copies of a song.
    hide_duplicates: Arc<AtomicBool>,
    watcher: Arc<Mutex<Option<Watcher>>>,
    events: UnboundedSender<LibraryChange>,
    inbox: Option<UnboundedReceiver<LibraryChange>>,
    listeners: Vec<Callback<LibraryChange>>,
}

#[class]
impl Library {
    /// Opens the library in the app's data folder (created the first time),
    /// with cover thumbnails in its cache folder, and watches its folders.
    pub fn new() -> Result<Self, String> {
        // `nsh_core::data_dir` works before the reactive runtime starts (the
        // prelude's needs it), so the library can open at the module's top.
        let data = nsh_core::data_dir().ok_or("the app has no data folder")?;
        let cache = nsh_core::cache_dir().unwrap_or_else(|| data.join("cache"));
        let lib = core::Library::open(&data.join("library.sqlite"), &cache.join("covers")).map_err(|e| e.to_string())?;
        Ok(Self::with(lib))
    }

    /// A library of fictitious tracks in memory, in `/Música` (no files: for
    /// the demo player and the headless tests). Nothing is watched or saved.
    pub fn demo() -> Result<Self, String> {
        let covers = std::env::temp_dir().join("musico-demo-covers");
        let mut lib = core::Library::in_memory(&covers).map_err(|e| e.to_string())?;
        let t = |dir: &str, title: &str, artist: &str, secs, color: Option<[u8; 3]>| {
            let path = format!("/Música/{dir}/{title}.flac");
            (musico_core::Track::new(path, title, artist, std::time::Duration::from_secs(secs)), color)
        };
        // Covers drawn in the mockups' colors; one track has none.
        let (orange, blue) = (Some([240, 166, 90]), Some([104, 160, 220]));
        let tracks = [
            t("Lívia Torres", "Maré Alta", "Lívia Torres", 238, orange),
            t("Lívia Torres", "Janela Aberta", "Lívia Torres", 252, orange),
            t("Lívia Torres", "Domingo Lento", "Lívia Torres", 219, orange),
            t("Os Paralelos", "Concreto e Flor", "Os Paralelos", 201, blue),
            t("Os Paralelos", "Avenida Sul", "Os Paralelos", 187, blue),
            t("Singles", "Café Frio", "Bruna Sato", 174, None),
        ];
        lib.insert_demo(Path::new("/Música"), &tracks).map_err(|e| e.to_string())?;
        Ok(Self::with(lib))
    }

    fn with(lib: core::Library) -> Self {
        let (events, inbox) = unbounded_channel();
        let inner: Shared = Arc::new(Mutex::new(lib));
        let (changes, changed) = mpsc::channel::<PathBuf>();
        let watcher = Watcher::new(changes).ok();
        let watcher = Arc::new(Mutex::new(watcher));
        // Rescans what the watcher reports, one batch at a time.
        {
            let inner = inner.clone();
            let events = events.clone();
            thread::Builder::new()
                .name("musico-library-watch".into())
                .spawn(move || {
                    while let Ok(first) = changed.recv() {
                        let mut paths = vec![first];
                        paths.extend(changed.try_iter());
                        paths.sort();
                        paths.dedup();
                        let mut any = false;
                        for p in paths {
                            if let Ok(r) = inner.lock().unwrap().rescan_path(&p) {
                                any |= r.added + r.updated + r.removed > 0;
                            }
                        }
                        if any && events.send(LibraryChange::default()).is_err() {
                            return;
                        }
                    }
                })
                .expect("spawn the library watcher thread");
        }
        // Another process (the window, the terminal) may change the same
        // database: look for its commits, as SQLite's data version.
        {
            let inner = inner.clone();
            let events = events.clone();
            thread::Builder::new()
                .name("musico-library-others".into())
                .spawn(move || {
                    let version = || inner.lock().unwrap().data_version().ok();
                    let mut last = version();
                    loop {
                        thread::sleep(std::time::Duration::from_secs(1));
                        let now = version();
                        if now != last {
                            last = now;
                            if events.send(LibraryChange::default()).is_err() {
                                return;
                            }
                        }
                    }
                })
                .expect("spawn the library's other-process thread");
        }
        let this = Self { inner, hide_duplicates: Arc::default(), watcher, events, inbox: Some(inbox), listeners: Vec::new() };
        this.watch_folders();
        this
    }

    /// Points the watcher at the included folders.
    fn watch_folders(&self) {
        let folders: Vec<PathBuf> = self.inner.lock().unwrap().folders().map(|f| f.into_iter().map(|f| f.path).collect()).unwrap_or_default();
        if let Some(w) = self.watcher.lock().unwrap().as_mut() {
            w.set(&folders);
        }
    }

    /// Calls `listener` with each scan's progress and each change.
    pub fn on_change(&mut self, #[args(change)] listener: Callback<LibraryChange>) {
        self.listeners.push(listener);
    }

    /// Forwards changes to the listeners until the library is disposed. Call it once.
    pub async fn listen(this: Instance<Self>) {
        let Some(mut inbox) = this.with_mut(|l| l.inbox.take()) else { return };
        while let Some(change) = inbox.recv().await {
            this.with(|l| {
                for listener in &l.listeners {
                    listener.post(change.clone());
                }
            });
        }
    }

    /// Asks the user for a folder with the system's dialog (the XDG desktop
    /// portal), titled `title` and starting in `start`; resolves with its path, or an empty
    /// string when they cancel or no dialog is available.
    pub async fn pick_folder(start: String, title: String) -> String {
        blocking(move || {
            let mut dialog = rfd::FileDialog::new().set_title(&title);
            if !start.is_empty() {
                dialog = dialog.set_directory(&start);
            }
            dialog.pick_folder().map(|p| path_string(&p)).unwrap_or_default()
        })
        .await
        .unwrap_or_default()
    }

    /// The accent of the cover at `cover` (a track's `cover`): the hue
    /// (degrees) and saturation (0 to 1) most of its colorful pixels share.
    /// `found` is false for a gray cover or one that cannot be read.
    pub async fn cover_accent(cover: String) -> CoverAccent {
        blocking(move || core::accent(Path::new(&cover)))
            .await
            .ok()
            .flatten()
            .map_or_else(CoverAccent::default, |(hue, saturation)| CoverAccent {
                found: true,
                hue: f64::from(hue),
                saturation: f64::from(saturation),
            })
    }

    /// The details of the file at `path` (a track's `path`), read from the
    /// file each time; `found` is false when it cannot be read.
    pub async fn track_details(path: String) -> TrackDetails {
        blocking(move || musico_core::audio::details(Path::new(&path)))
            .await
            .ok()
            .and_then(Result::ok)
            .map_or_else(TrackDetails::default, |d| TrackDetails {
                found: true,
                album: d.album,
                year: d.year,
                genre: d.genre,
                format: d.format,
                sample_rate: f64::from(d.sample_rate),
                channels: f64::from(d.channels),
                bits: f64::from(d.bits),
                bitrate: f64::from(d.bitrate),
                size: d.size as f64,
            })
    }

    /// Shows the file at `path` (a track's `path`) selected in the file
    /// manager. Unlike TSX's `revealPath` it needs no `fs` capability: any
    /// track the library holds may be shown. Rejects with the reason when
    /// the file manager did not show it.
    pub async fn reveal_file(path: String) -> Result<(), String> {
        reveal_path(path).await
    }

    /// The cover of the track at `path` at up to 640 px, for the now-playing
    /// page (made the first time it is asked for); an empty string when the
    /// track has none.
    pub async fn large_cover(this: Instance<Self>, path: String) -> String {
        run(&this, move |l| Ok(l.large_cover(Path::new(&path)).map(|p| path_string(&p)).unwrap_or_default()))
            .await
            .unwrap_or_default()
    }

    /// The included folders.
    pub async fn folders(this: Instance<Self>) -> Result<Vec<LibraryFolder>, String> {
        run(&this, |l| {
            Ok(l.folders()?
                .into_iter()
                .map(|f| LibraryFolder { id: f.id, path: path_string(&f.path), tracks: f.tracks })
                .collect())
        })
        .await
    }

    /// Includes the folder at `path` (absolute); scan to find its tracks.
    pub async fn add_folder(this: Instance<Self>, path: String) -> Result<i64, String> {
        let id = run(&this, move |l| l.add_folder(Path::new(&path))).await?;
        this.with(|l| l.watch_folders());
        Ok(id)
    }

    /// Stops including folder `id`: its tracks leave the library, the
    /// favorites and the playlists; the files stay on disk.
    pub async fn remove_folder(this: Instance<Self>, id: i64) -> Result<(), String> {
        run(&this, move |l| l.remove_folder(id)).await?;
        this.with(|l| {
            l.watch_folders();
            let _ = l.events.send(LibraryChange::default());
        });
        Ok(())
    }

    /// Scans every included folder, reporting progress to the listeners.
    pub async fn scan(this: Instance<Self>) -> Result<ScanReport, String> {
        let events = this.with(|l| l.events.clone());
        let progress = events.clone();
        let report = run(&this, move |l| {
            let mut last = 0;
            l.scan(|done, total| {
                // A report per 2% is plenty for a progress bar.
                if done == total || done - last >= (total / 50).max(1) {
                    last = done;
                    let _ = progress.send(LibraryChange { scanning: true, done, total });
                }
            })
        })
        .await?;
        let _ = events.send(LibraryChange::default());
        Ok(report.into())
    }

    /// Leaves repeated copies of a song (the same title and artist, lengths a
    /// second apart at most) out of `tracks`, `tracksIn` and `search`, keeping
    /// the copy with a cover; playlists and favorites keep every track.
    pub fn set_hide_duplicates(&self, hide: bool) {
        self.hide_duplicates.store(hide, Ordering::Relaxed);
        let _ = self.events.send(LibraryChange::default());
    }

    /// Every track, by title.
    pub async fn tracks(this: Instance<Self>) -> Result<Vec<LibraryTrack>, String> {
        let hide = this.with(|l| l.hide_duplicates.clone());
        run(&this, move |l| l.tracks().map(|t| listed(t, &hide))).await
    }

    /// The tracks directly in the folder at `path`, by file name.
    pub async fn tracks_in(this: Instance<Self>, path: String) -> Result<Vec<LibraryTrack>, String> {
        let hide = this.with(|l| l.hide_duplicates.clone());
        run(&this, move |l| l.tracks_in(Path::new(&path)).map(|t| listed(t, &hide))).await
    }

    /// The folders directly inside `path` that hold tracks.
    pub async fn subfolders(this: Instance<Self>, path: String) -> Result<Vec<LibrarySubfolder>, String> {
        run(&this, move |l| {
            Ok(l.subfolders(Path::new(&path))?
                .into_iter()
                .map(|s| LibrarySubfolder { path: path_string(&s.path), name: s.name, tracks: s.tracks })
                .collect())
        })
        .await
    }

    /// Tracks whose title, artist or file name hold every word of `query`,
    /// ignoring case and accents (at most 500).
    pub async fn search(this: Instance<Self>, query: String) -> Result<Vec<LibraryTrack>, String> {
        let hide = this.with(|l| l.hide_duplicates.clone());
        run(&this, move |l| l.search(&query).map(|t| listed(t, &hide))).await
    }

    /// Adds or removes track `id` from the favorites; whether it is one now.
    pub async fn toggle_favorite(this: Instance<Self>, id: i64) -> Result<bool, String> {
        edited(&this, move |l| l.toggle_favorite(id)).await
    }

    /// The favorites first, then the other playlists by name.
    pub async fn playlists(this: Instance<Self>) -> Result<Vec<LibraryPlaylist>, String> {
        run(&this, |l| {
            Ok(l.playlists()?
                .into_iter()
                .map(|p| LibraryPlaylist {
                    id: p.id,
                    name: p.name,
                    favorites: p.favorites,
                    tracks: p.tracks,
                    duration: p.duration.as_secs_f64(),
                })
                .collect())
        })
        .await
    }

    /// The tracks of playlist `id`, in order.
    pub async fn playlist_tracks(this: Instance<Self>, id: i64) -> Result<Vec<LibraryTrack>, String> {
        run(&this, move |l| l.playlist_tracks(id).map(tracks)).await
    }

    /// Creates a playlist named `name`; its id.
    pub async fn create_playlist(this: Instance<Self>, name: String) -> Result<i64, String> {
        edited(&this, move |l| l.create_playlist(&name)).await
    }

    /// Renames playlist `id` (not the favorites).
    pub async fn rename_playlist(this: Instance<Self>, id: i64, name: String) -> Result<(), String> {
        edited(&this, move |l| l.rename_playlist(id, &name)).await
    }

    /// Deletes playlist `id` (not the favorites); its tracks stay in the library.
    pub async fn delete_playlist(this: Instance<Self>, id: i64) -> Result<(), String> {
        edited(&this, move |l| l.delete_playlist(id)).await
    }

    /// Adds `tracks` at the end of playlist `id`.
    pub async fn add_to_playlist(this: Instance<Self>, id: i64, tracks: Vec<i64>) -> Result<(), String> {
        edited(&this, move |l| l.add_to_playlist(id, &tracks)).await
    }

    /// Removes the track at `position` of playlist `id`.
    pub async fn remove_from_playlist(this: Instance<Self>, id: i64, position: u32) -> Result<(), String> {
        edited(&this, move |l| l.remove_from_playlist(id, position)).await
    }

    /// Moves the track at `from` to `to` in playlist `id`.
    pub async fn move_in_playlist(this: Instance<Self>, id: i64, from: u32, to: u32) -> Result<(), String> {
        edited(&this, move |l| l.move_in_playlist(id, from, to)).await
    }
}

/// Runs `f` on the library off the engine thread.
async fn run<T: Send + 'static>(
    this: &Instance<Library>,
    f: impl FnOnce(&mut core::Library) -> core::Result<T> + Send + 'static,
) -> Result<T, String> {
    let inner = this.with(|l| l.inner.clone());
    blocking(move || f(&mut inner.lock().unwrap()).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}

/// [`run`], then tells the listeners the library changed.
async fn edited<T: Send + 'static>(
    this: &Instance<Library>,
    f: impl FnOnce(&mut core::Library) -> core::Result<T> + Send + 'static,
) -> Result<T, String> {
    let out = run(this, f).await?;
    this.with(|l| {
        let _ = l.events.send(LibraryChange::default());
    });
    Ok(out)
}
