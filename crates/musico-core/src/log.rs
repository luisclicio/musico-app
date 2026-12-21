//! Musico's log: each line goes to stderr and to
//! `$XDG_STATE_HOME/musico/musico.log` (`~/.local/state/…` without it), which
//! keeps it when stderr goes nowhere (an app restarted by its updater). Past
//! 512 KiB the file moves to `musico.log.old` and starts again.

use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

const LIMIT: u64 = 512 * 1024;
static FILE: Mutex<()> = Mutex::new(());

/// The log file.
pub fn path() -> Option<PathBuf> {
    let state = std::env::var_os("XDG_STATE_HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/state")))?;
    Some(state.join("musico/musico.log"))
}

/// Writes one line, with the time (UTC) and the process.
pub fn line(text: &str) {
    eprintln!("musico: {text}");
    let Some(path) = path() else { return };
    let secs = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
    let (h, m, s) = (secs / 3600 % 24, secs / 60 % 60, secs % 60);
    let who = std::env::current_exe().ok().and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()));
    let _held = FILE.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(dir) = path.parent() {
        let _ = fs::create_dir_all(dir);
    }
    if fs::metadata(&path).is_ok_and(|m| m.len() > LIMIT) {
        let _ = fs::rename(&path, path.with_extension("log.old"));
    }
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(f, "{h:02}:{m:02}:{s:02}Z {} {text}", who.as_deref().unwrap_or("?"));
    }
}

/// `log!("…", args)`: [`line`] with `format!`.
#[macro_export]
macro_rules! log {
    ($($arg:tt)*) => { $crate::log::line(&format!($($arg)*)) };
}
