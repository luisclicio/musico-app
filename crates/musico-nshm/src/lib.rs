//! The bridge from musico-core to the TSX app, imported from `musico-nshm`.
//!
//! The engine runs on a thread of its own. JS callbacks may only be called on
//! nsh's engine thread, so the engine's sink sends each state into a tokio
//! channel, and `Player.listen()` (an async member: a task on the engine
//! thread) receives them and `post`s each one to the TSX listeners.

use std::time::Duration;

use musico_core::{Command, Engine, State, Status, Track};
use nsh_core::prelude::*;
use tokio::sync::mpsc::{UnboundedReceiver, unbounded_channel};

#[native_module("musico-nshm")]
fn native(registry: &mut Registry) {
    registry.class::<Player>();
}

/// Whether something plays.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum PlayerStatus {
    #[default]
    Stopped,
    Playing,
    Paused,
}

/// The player's state, as TSX gets it.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct PlayerState {
    pub status: PlayerStatus,
    /// Index of the current track in the queue, or -1.
    pub index: i32,
    pub title: String,
    pub artist: String,
    /// Seconds into the track.
    pub position: f64,
    /// The track's length in seconds.
    pub duration: f64,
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
            title: s.title.clone(),
            artist: s.artist.clone(),
            position: s.position.as_secs_f64(),
            duration: s.duration.as_secs_f64(),
        }
    }
}

/// Sample queue until the library exists (fictitious tracks).
fn sample_queue() -> Vec<Track> {
    vec![
        Track::new("Maré Alta", "Lívia Torres", 238),
        Track::new("Janela Aberta", "Lívia Torres", 252),
        Track::new("Concreto e Flor", "Os Paralelos", 201),
    ]
}

/// The music player: commands go to the engine's thread, state comes back
/// through `onState` listeners once `listen()` runs.
#[class]
pub struct Player {
    engine: Engine,
    states: Option<UnboundedReceiver<State>>,
    listeners: Vec<Callback<PlayerState>>,
    last: PlayerState,
}

#[class]
impl Player {
    /// A player with the sample queue, stopped.
    pub fn new() -> Self {
        let (tx, rx) = unbounded_channel();
        let engine = Engine::spawn(sample_queue(), Duration::from_millis(250), move |s| {
            let _ = tx.send(s.clone());
        });
        Player { engine, states: Some(rx), listeners: Vec::new(), last: PlayerState::default() }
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
            let state = PlayerState::from(&state);
            this.with_mut(|p| {
                p.last = state.clone();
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
}
