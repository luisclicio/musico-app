//! `Player`: the engine, in this process or in `musicod`, its states
//! forwarded to TSX.

use std::{
    path::PathBuf,
    sync::{Arc, Mutex, OnceLock},
    time::Duration,
};

use musico_core::{
    Command, Engine, Repeat, State, Status, Track, audio,
    backend::{AnyBackend, Clock},
    daemon::{self, Client, Event, Request},
    mpris::Mpris,
};
use nsh_core::prelude::*;
use tokio::sync::mpsc::{UnboundedReceiver, unbounded_channel};

/// Whether something plays.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum PlayerStatus {
    #[default]
    Stopped,
    Playing,
    Paused,
}

/// What happens at the end of a track: `off` stops after the last one,
/// `all` starts the queue over, `one` plays the current track again.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum RepeatMode {
    #[default]
    Off,
    All,
    One,
}

/// The player's state, as TSX gets it.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct PlayerState {
    pub status: PlayerStatus,
    /// Index of the current track in the queue, or -1.
    pub index: i32,
    /// The current track's file; empty when nothing is loaded.
    pub path: String,
    pub title: String,
    pub artist: String,
    /// Seconds into the track.
    pub position: f64,
    /// The track's length in seconds.
    pub duration: f64,
    /// Why the last track could not play, or an empty string.
    pub error: String,
    /// The queue plays in a random order.
    pub shuffle: bool,
    pub repeat: RepeatMode,
    /// Changes whenever the tracks after the current one do (`upcoming()`).
    pub queue_version: f64,
    /// The volume's level, 0 to 1; muting keeps it.
    pub volume: f64,
    /// Silent whatever the level.
    pub muted: bool,
}

impl From<&State> for PlayerState {
    fn from(s: &State) -> Self {
        Self {
            status: match s.status {
                Status::Stopped => PlayerStatus::Stopped,
                Status::Playing => PlayerStatus::Playing,
                Status::Paused => PlayerStatus::Paused,
            },
            index: s.index.map_or(-1, |i| i as i32),
            path: s.path.display().to_string(),
            title: s.title.clone(),
            artist: s.artist.clone(),
            position: s.position.as_secs_f64(),
            duration: s.duration.as_secs_f64(),
            error: s.error.clone().unwrap_or_default(),
            shuffle: s.shuffle,
            repeat: match s.repeat {
                Repeat::Off => RepeatMode::Off,
                Repeat::All => RepeatMode::All,
                Repeat::One => RepeatMode::One,
            },
            queue_version: s.queue_version as f64,
            volume: f64::from(s.volume) / 100.0,
            muted: s.muted,
        }
    }
}

/// A track to queue, as the library gives it.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct QueueTrack {
    pub path: String,
    pub title: String,
    pub artist: String,
    /// Seconds.
    pub duration: f64,
    /// The cover's image (the library's thumbnail), or an empty string.
    pub cover: String,
}

/// The demo player's queue (fictitious tracks, no files).
fn sample_queue() -> Vec<Track> {
    let t = |title: &str, artist: &str, secs| Track::new(title, title, artist, Duration::from_secs(secs));
    vec![t("Maré Alta", "Lívia Torres", 238), t("Janela Aberta", "Lívia Torres", 252), t("Concreto e Flor", "Os Paralelos", 201)]
}

/// Where the engine runs.
enum Link {
    /// On a thread of this process (`--no-daemon`, the demo).
    Local(Engine),
    /// In `musicod`, shared with the other clients.
    Daemon(Mutex<Client>),
}

impl Link {
    fn send(&self, command: Command) {
        match self {
            Link::Local(e) => e.send(command),
            Link::Daemon(c) => {
                let _ = c.lock().unwrap().send(&Request::Command { command });
            }
        }
    }
}

/// What the engine's side tells `listen()`.
enum Message {
    State(State),
    /// The queue's files: in daemon mode another client may have replaced it.
    Queue(Vec<String>),
    /// The daemon went away.
    Lost,
}

/// The music player: commands go to the engine (here or in `musicod`), state
/// comes back through `onState` listeners once `listen()` runs.
#[class]
pub struct Player {
    link: Link,
    messages: Option<UnboundedReceiver<Message>>,
    listeners: Vec<Callback<PlayerState>>,
    queue_listeners: Vec<Callback<Vec<String>>>,
    last: PlayerState,
    upcoming: Vec<u32>,
    shared: bool,
}

/// `musicod`'s program: `$MUSICOD`, else beside this program, else the
/// workspace's newest build (`nsh run` runs from `app/`), else on the `PATH`.
fn musicod_program() -> PathBuf {
    if let Some(p) = std::env::var_os("MUSICOD") {
        return p.into();
    }
    if let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(PathBuf::from)) {
        let beside = dir.join("musicod");
        if beside.is_file() {
            return beside;
        }
    }
    // A stale release build (from `just package`) must not win over a fresh
    // debug one, so take whichever was built last.
    ["release", "debug"]
        .iter()
        .map(|profile| PathBuf::from("../target").join(profile).join("musicod"))
        .filter_map(|p| Some((std::fs::metadata(&p).ok()?.modified().ok()?, p)))
        .max_by_key(|(time, _)| *time)
        .map(|(_, p)| p)
        .unwrap_or_else(|| "musicod".into())
}

#[class]
impl Player {
    /// A player on the sound card in this process, with an empty queue
    /// (`--no-daemon`).
    pub fn new() -> Self {
        Self::local(Vec::new(), || AnyBackend::Output(audio::Output::default()), true)
    }

    /// A silent player with a sample queue, for tests and demos.
    pub fn demo() -> Player {
        Self::local(sample_queue(), || AnyBackend::Clock(Clock::default()), false)
    }

    /// The player of `musicod`, started when none runs; shared with the
    /// other clients (the terminal, another window). Falls back to a player
    /// in this process when the daemon cannot be reached (`shared` false).
    pub fn connect() -> Player {
        match Client::connect_or_start(&daemon::socket_path(), &musicod_program()) {
            Ok(client) => Self::daemon(client),
            Err(e) => {
                musico_core::log!("musicod unavailable ({e}); playing here");
                Self::new()
            }
        }
    }

    fn daemon(mut client: Client) -> Player {
        let (tx, rx) = unbounded_channel();
        let events = client.events();
        std::thread::Builder::new()
            .name("musico-daemon-events".into())
            .spawn(move || {
                for event in events {
                    let message = match event {
                        Event::State { state } => Message::State(state),
                        Event::Queue { tracks } => Message::Queue(tracks.iter().map(|t| t.path.display().to_string()).collect()),
                    };
                    if tx.send(message).is_err() {
                        return;
                    }
                }
                let _ = tx.send(Message::Lost);
            })
            .expect("spawn the daemon's reader");
        Player::from_link(Link::Daemon(Mutex::new(client)), rx, true)
    }

    /// `mpris`: publish the player on the session bus (the real one, not the demo).
    fn local(queue: Vec<Track>, backend: impl FnOnce() -> AnyBackend + Send + 'static, mpris: bool) -> Self {
        let (tx, rx) = unbounded_channel();
        // MPRIS needs the engine's remote, so it comes after; the sink finds it here.
        let bus: Arc<OnceLock<Mpris>> = Arc::default();
        let sink_bus = bus.clone();
        let engine = Engine::spawn(queue, Duration::from_millis(250), backend, move |s| {
            let _ = tx.send(Message::State(s.clone()));
            if let Some(m) = sink_bus.get() {
                m.update(s);
            }
        });
        if mpris {
            let _ = bus.set(Mpris::spawn(engine.remote()));
        }
        Player::from_link(Link::Local(engine), rx, false)
    }

    fn from_link(link: Link, rx: UnboundedReceiver<Message>, shared: bool) -> Player {
        Player {
            link,
            messages: Some(rx),
            listeners: Vec::new(),
            queue_listeners: Vec::new(),
            // Until the engine's first state: full volume, as a new player starts.
            last: PlayerState { volume: 1.0, ..PlayerState::default() },
            upcoming: Vec::new(),
            shared,
        }
    }

    /// Whether the player is `musicod`'s, shared with other clients.
    #[getter]
    pub fn shared(&self) -> bool {
        self.shared
    }

    /// The language the environment asks for (`LC_ALL`, `LC_MESSAGES`, then
    /// `LANG`) as a BCP 47 tag (`pt_BR.UTF-8` is `pt-BR`); empty when none
    /// is set or it is `C`/`POSIX`. The terminal host does not read it, so
    /// the app does.
    pub fn system_locale() -> String {
        ["LC_ALL", "LC_MESSAGES", "LANG"]
            .iter()
            .filter_map(|k| std::env::var(k).ok())
            .find(|v| !v.is_empty())
            .map(|v| posix_to_bcp47(&v))
            .unwrap_or_default()
    }

    /// The user's music folder (XDG `MUSIC`, else `~/Music`).
    pub fn music_folder() -> String {
        dirs::audio_dir()
            .or_else(|| dirs::home_dir().map(|h| h.join("Music")))
            .map(|p| p.display().to_string())
            .unwrap_or_default()
    }

    /// Replaces the queue with `tracks` and plays the one at `start`.
    pub fn play_queue(&self, tracks: Vec<QueueTrack>, start: u32) {
        let tracks = tracks
            .into_iter()
            .map(|t| {
                let cover = (!t.cover.is_empty()).then(|| t.cover.into());
                Track::new(t.path, &t.title, &t.artist, Duration::from_secs_f64(t.duration.max(0.0))).with_cover(cover)
            })
            .collect();
        self.link.send(Command::PlayQueue { tracks, start: start as usize });
    }

    /// Plays the queue in a random order, or back in its own order.
    pub fn set_shuffle(&self, on: bool) {
        self.link.send(Command::SetShuffle(on));
    }

    /// What happens at the end of a track.
    pub fn set_repeat(&self, mode: RepeatMode) {
        self.link.send(Command::SetRepeat(match mode {
            RepeatMode::Off => Repeat::Off,
            RepeatMode::All => Repeat::All,
            RepeatMode::One => Repeat::One,
        }));
    }

    /// The volume's level, from 0 to 1 (in hundredths). With `musicod` it
    /// is the daemon's, which every client shares and the daemon keeps.
    pub fn set_volume(&self, volume: f64) {
        self.link.send(Command::SetVolume((volume.clamp(0.0, 1.0) * 100.0).round() as u8));
    }

    /// Silences the player, keeping the level; `false` brings it back.
    pub fn set_muted(&self, muted: bool) {
        self.link.send(Command::SetMuted(muted));
    }

    /// The latest state received.
    #[getter]
    pub fn state(&self) -> PlayerState {
        self.last.clone()
    }

    /// Calls `listener` with every new state.
    pub fn on_state(&mut self, #[args(state)] listener: Callback<PlayerState>) {
        self.listeners.push(listener);
    }

    /// Calls `listener` with the queue's files whenever another client of
    /// `musicod` replaces it (and on connecting): the app finds its tracks.
    pub fn on_queue(&mut self, #[args(paths)] listener: Callback<Vec<String>>) {
        self.queue_listeners.push(listener);
    }

    /// Forwards the engine's states to the listeners until the player is
    /// disposed. Call it once; a second call resolves at once.
    pub async fn listen(this: Instance<Self>) {
        let Some(mut messages) = this.with_mut(|p| p.messages.take()) else { return };
        while let Some(message) = messages.recv().await {
            match message {
                Message::State(state) => {
                    let upcoming: Vec<u32> = state.upcoming.iter().map(|&i| i as u32).collect();
                    let state = PlayerState::from(&state);
                    this.with_mut(|p| {
                        p.last = state.clone();
                        p.upcoming = upcoming;
                        for listener in &p.listeners {
                            listener.post(state.clone());
                        }
                    });
                }
                Message::Queue(paths) => this.with_mut(|p| {
                    for listener in &p.queue_listeners {
                        listener.post(paths.clone());
                    }
                }),
                Message::Lost => this.with_mut(|p| {
                    // The app translates the error (format.ts `errorText`); the volume stays where it was.
                    let state = PlayerState {
                        error: "musicod stopped".into(),
                        volume: p.last.volume,
                        muted: p.last.muted,
                        ..PlayerState::default()
                    };
                    p.last = state.clone();
                    for listener in &p.listeners {
                        listener.post(state.clone());
                    }
                }),
            }
        }
    }

    /// Asks `musicod` to exit, so the next client starts the newly installed
    /// one (an app update). Music that plays keeps playing unless `always`
    /// (quitting the app, which stops its music anyway).
    pub fn retire_daemon(&self, always: bool) {
        if let Link::Daemon(c) = &self.link
            && (always || self.last.status != PlayerStatus::Playing)
        {
            let _ = c.lock().unwrap().send(&Request::Shutdown);
        }
    }

    /// Plays the current track, or the first one.
    pub fn play(&self) {
        self.link.send(Command::Play);
    }

    /// Pauses.
    pub fn pause(&self) {
        self.link.send(Command::Pause);
    }

    /// Plays when paused or stopped, pauses when playing.
    pub fn toggle(&self) {
        self.link.send(Command::Toggle);
    }

    /// Goes to the next track.
    pub fn next(&self) {
        self.link.send(Command::Next);
    }

    /// Restarts the track, or goes to the previous one in its first 3 seconds.
    pub fn previous(&self) {
        self.link.send(Command::Previous);
    }

    /// Jumps to `seconds` into the track.
    pub fn seek(&self, seconds: f64) {
        self.link.send(Command::Seek(Duration::from_secs_f64(seconds.max(0.0))));
    }

    /// Queue indexes (of the list given to `playQueue`) of the tracks after
    /// the current one, in play order; reread when `queueVersion` changes.
    pub fn upcoming(&self) -> Vec<u32> {
        self.upcoming.clone()
    }

    /// Takes the track at `at` in `upcoming()` out of what plays next.
    pub fn remove_upcoming(&self, at: u32) {
        self.link.send(Command::RemoveUpcoming(at as usize));
    }

    /// Moves the track at `from` in `upcoming()` to `to`.
    pub fn move_upcoming(&self, from: u32, to: u32) {
        self.link.send(Command::MoveUpcoming { from: from as usize, to: to as usize });
    }

    /// Leaves nothing to play after the current track.
    pub fn clear_upcoming(&self) {
        self.link.send(Command::ClearUpcoming);
    }
}

/// `pt_BR.UTF-8@euro` as `pt-BR`; `C` and `POSIX` as nothing.
fn posix_to_bcp47(value: &str) -> String {
    let base = value.split(['.', '@']).next().unwrap_or("");
    if base.is_empty() || base == "C" || base == "POSIX" {
        return String::new();
    }
    base.replace('_', "-")
}

#[cfg(test)]
mod tests {
    use super::posix_to_bcp47;

    #[test]
    fn posix_locales_become_tags() {
        assert_eq!(posix_to_bcp47("pt_BR.UTF-8"), "pt-BR");
        assert_eq!(posix_to_bcp47("en_US.UTF-8@euro"), "en-US");
        assert_eq!(posix_to_bcp47("de"), "de");
        assert_eq!(posix_to_bcp47("C.UTF-8"), "");
        assert_eq!(posix_to_bcp47("POSIX"), "");
    }
}
