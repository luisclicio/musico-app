//! `Player`: the engine on a thread of its own, its states forwarded to TSX.

use std::{
    sync::{Arc, OnceLock},
    time::Duration,
};

use musico_core::{
    Command, Engine, Repeat, State, Status, Track, audio,
    mpris::Mpris,
    backend::{AnyBackend, Clock},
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
}

/// The demo player's queue (fictitious tracks, no files).
fn sample_queue() -> Vec<Track> {
    let t = |title: &str, artist: &str, secs| Track::new(title, title, artist, Duration::from_secs(secs));
    vec![t("Maré Alta", "Lívia Torres", 238), t("Janela Aberta", "Lívia Torres", 252), t("Concreto e Flor", "Os Paralelos", 201)]
}

/// The music player: commands go to the engine's thread, state comes back
/// through `onState` listeners once `listen()` runs.
#[class]
pub struct Player {
    engine: Engine,
    states: Option<UnboundedReceiver<State>>,
    listeners: Vec<Callback<PlayerState>>,
    last: PlayerState,
    upcoming: Vec<u32>,
}

#[class]
impl Player {
    /// A player on the sound card, with an empty queue.
    pub fn new() -> Self {
        Self::with(Vec::new(), || AnyBackend::Output(audio::Output::default()), true)
    }

    /// A silent player with a sample queue, for tests and demos.
    pub fn demo() -> Player {
        Self::with(sample_queue(), || AnyBackend::Clock(Clock::default()), false)
    }

    /// `mpris`: publish the player on the session bus (the real one, not the demo).
    fn with(queue: Vec<Track>, backend: impl FnOnce() -> AnyBackend + Send + 'static, mpris: bool) -> Self {
        let (tx, rx) = unbounded_channel();
        // MPRIS needs the engine's remote, so it comes after; the sink finds it here.
        let bus: Arc<OnceLock<Mpris>> = Arc::default();
        let sink_bus = bus.clone();
        let engine = Engine::spawn(queue, Duration::from_millis(250), backend, move |s| {
            let _ = tx.send(s.clone());
            if let Some(m) = sink_bus.get() {
                m.update(s);
            }
        });
        if mpris {
            let _ = bus.set(Mpris::spawn(engine.remote()));
        }
        Player { engine, states: Some(rx), listeners: Vec::new(), last: PlayerState::default(), upcoming: Vec::new() }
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
            .map(|t| Track::new(t.path, &t.title, &t.artist, Duration::from_secs_f64(t.duration.max(0.0))))
            .collect();
        self.engine.send(Command::PlayQueue { tracks, start: start as usize });
    }

    /// Plays the queue in a random order, or back in its own order.
    pub fn set_shuffle(&self, on: bool) {
        self.engine.send(Command::SetShuffle(on));
    }

    /// What happens at the end of a track.
    pub fn set_repeat(&self, mode: RepeatMode) {
        self.engine.send(Command::SetRepeat(match mode {
            RepeatMode::Off => Repeat::Off,
            RepeatMode::All => Repeat::All,
            RepeatMode::One => Repeat::One,
        }));
    }

    /// From 0 (silent) to 1.
    pub fn set_volume(&self, volume: f64) {
        self.engine.set_volume(volume as f32);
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

    /// Forwards the engine's states to the listeners until the player is
    /// disposed. Call it once; a second call resolves at once.
    pub async fn listen(this: Instance<Self>) {
        let Some(mut states) = this.with_mut(|p| p.states.take()) else { return };
        while let Some(state) = states.recv().await {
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
    }

    /// Plays the current track, or the first one.
    pub fn play(&self) {
        self.engine.send(Command::Play);
    }

    /// Pauses.
    pub fn pause(&self) {
        self.engine.send(Command::Pause);
    }

    /// Plays when paused or stopped, pauses when playing.
    pub fn toggle(&self) {
        self.engine.send(Command::Toggle);
    }

    /// Goes to the next track.
    pub fn next(&self) {
        self.engine.send(Command::Next);
    }

    /// Restarts the track, or goes to the previous one in its first 3 seconds.
    pub fn previous(&self) {
        self.engine.send(Command::Previous);
    }

    /// Jumps to `seconds` into the track.
    pub fn seek(&self, seconds: f64) {
        self.engine.send(Command::Seek(Duration::from_secs_f64(seconds.max(0.0))));
    }

    /// Queue indexes (of the list given to `playQueue`) of the tracks after
    /// the current one, in play order; reread when `queueVersion` changes.
    pub fn upcoming(&self) -> Vec<u32> {
        self.upcoming.clone()
    }

    /// Takes the track at `at` in `upcoming()` out of what plays next.
    pub fn remove_upcoming(&self, at: u32) {
        self.engine.send(Command::RemoveUpcoming(at as usize));
    }

    /// Moves the track at `from` in `upcoming()` to `to`.
    pub fn move_upcoming(&self, from: u32, to: u32) {
        self.engine.send(Command::MoveUpcoming { from: from as usize, to: to as usize });
    }

    /// Leaves nothing to play after the current track.
    pub fn clear_upcoming(&self) {
        self.engine.send(Command::ClearUpcoming);
    }
}
