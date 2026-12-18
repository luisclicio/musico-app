//! Watching the included folders: changes on disk, debounced, become the
//! paths to rescan ([`Library::rescan_path`](super::Library::rescan_path)).

use std::{
    path::PathBuf,
    sync::{Arc, Mutex, mpsc::Sender},
    time::Duration,
};

use notify_debouncer_mini::{
    DebounceEventResult, DebouncedEventBatch, Debouncer, new_debouncer,
    notify::{RecommendedWatcher, RecursiveMode},
};

/// How long changes settle before they are reported (a copy of an album is
/// one change, not hundreds).
pub const SETTLE: Duration = Duration::from_secs(2);

/// Watches folders while it lives.
pub struct Watcher {
    debouncer: Debouncer<RecommendedWatcher>,
    watched: Arc<Mutex<Vec<PathBuf>>>,
}

impl Watcher {
    /// Sends each changed path to `changes`, at most once per [`SETTLE`];
    /// when the system lost events, every watched folder.
    pub fn new(changes: Sender<PathBuf>) -> Result<Self, String> {
        let watched: Arc<Mutex<Vec<PathBuf>>> = Arc::default();
        let roots = watched.clone();
        let debouncer = new_debouncer(SETTLE, move |result: DebounceEventResult| match result {
            Ok(DebouncedEventBatch::Events(events)) => {
                for e in events {
                    let _ = changes.send(e.path);
                }
            }
            Ok(DebouncedEventBatch::Rescan) => {
                for root in roots.lock().unwrap().iter() {
                    let _ = changes.send(root.clone());
                }
            }
            Ok(_) | Err(_) => {}
        })
        .map_err(|e| e.to_string())?;
        Ok(Self { debouncer, watched })
    }

    /// Watches exactly `folders` (and their subfolders).
    pub fn set(&mut self, folders: &[PathBuf]) {
        let mut watched = self.watched.lock().unwrap();
        for old in watched.drain(..) {
            let _ = self.debouncer.watcher().unwatch(&old);
        }
        for f in folders {
            if self.debouncer.watcher().watch(f, RecursiveMode::Recursive).is_ok() {
                watched.push(f.clone());
            }
        }
    }
}
