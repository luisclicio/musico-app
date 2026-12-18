//! Musico's engine, with no UI and no nsh dependency.
//!
//! For now playback is simulated: [`Playback`] keeps the state, and [`Engine`]
//! drives it with a clock on a thread of its own. Every change of state goes to
//! a sink, which the nshm bridge forwards to TSX. Real decoding (symphonia and
//! cpal) will replace the clock behind the same API.

use std::{
    sync::mpsc::{self, RecvTimeoutError, Sender},
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};

/// A track in the queue.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Track {
    pub title: String,
    pub artist: String,
    pub duration: Duration,
}

impl Track {
    pub fn new(title: &str, artist: &str, secs: u64) -> Self {
        Self { title: title.into(), artist: artist.into(), duration: Duration::from_secs(secs) }
    }
}

/// Whether something plays.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Status {
    #[default]
    Stopped,
    Playing,
    Paused,
}

/// What the player looks like after a change: what UIs draw.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct State {
    pub status: Status,
    /// Index in the queue of the current track; `None` when stopped with nothing loaded.
    pub index: Option<usize>,
    pub title: String,
    pub artist: String,
    pub position: Duration,
    pub duration: Duration,
}

/// What a UI asks of the player.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Command {
    Play,
    Pause,
    Toggle,
    Next,
    Previous,
    Seek(Duration),
}

/// Playback state and its rules, with no threads: the part tests drive.
#[derive(Debug, Default)]
pub struct Playback {
    queue: Vec<Track>,
    state: State,
}

/// `Previous` restarts the track instead of going back once past this point.
const RESTART_AFTER: Duration = Duration::from_secs(3);

impl Playback {
    pub fn new(queue: Vec<Track>) -> Self {
        Self { queue, state: State::default() }
    }

    pub fn state(&self) -> &State {
        &self.state
    }

    /// Applies `command`; whether the state changed.
    pub fn apply(&mut self, command: Command) -> bool {
        let before = self.state.clone();
        match command {
            Command::Play => self.play(),
            Command::Pause => {
                if self.state.status == Status::Playing {
                    self.state.status = Status::Paused;
                }
            }
            Command::Toggle => match self.state.status {
                Status::Playing => self.state.status = Status::Paused,
                _ => self.play(),
            },
            Command::Next => self.skip(1),
            Command::Previous => {
                if self.state.position > RESTART_AFTER || self.state.index == Some(0) {
                    self.state.position = Duration::ZERO;
                } else {
                    self.skip(-1);
                }
            }
            Command::Seek(to) => {
                if self.state.index.is_some() {
                    self.state.position = to.min(self.state.duration);
                }
            }
        }
        self.state != before
    }

    /// Moves the clock by `elapsed` while playing, going to the next track at
    /// the end of one; whether the state changed.
    pub fn advance(&mut self, elapsed: Duration) -> bool {
        if self.state.status != Status::Playing {
            return false;
        }
        self.state.position += elapsed;
        if self.state.position >= self.state.duration {
            let next = self.state.index.map_or(0, |i| i + 1);
            if next < self.queue.len() {
                self.load(next);
            } else {
                self.state = State::default();
            }
        }
        true
    }

    fn play(&mut self) {
        if self.queue.is_empty() {
            return;
        }
        if self.state.index.is_none() {
            self.load(0);
        }
        self.state.status = Status::Playing;
    }

    fn skip(&mut self, by: isize) {
        let Some(i) = self.state.index else { return };
        let target = i as isize + by;
        if target < 0 || target as usize >= self.queue.len() {
            return;
        }
        let status = self.state.status;
        self.load(target as usize);
        self.state.status = if status == Status::Stopped { Status::Playing } else { status };
    }

    fn load(&mut self, index: usize) {
        let track = &self.queue[index];
        self.state = State {
            status: if self.state.status == Status::Stopped { Status::Playing } else { self.state.status },
            index: Some(index),
            title: track.title.clone(),
            artist: track.artist.clone(),
            position: Duration::ZERO,
            duration: track.duration,
        };
    }
}

enum Message {
    Command(Command),
    Shutdown,
}

/// A [`Playback`] on a thread of its own, reporting every change to `sink`.
/// Dropping it stops the thread.
pub struct Engine {
    messages: Sender<Message>,
    thread: Option<JoinHandle<()>>,
}

impl Engine {
    /// Starts the engine. `tick` is how often the position is reported while
    /// playing; `sink` gets the state after each change, on the engine's thread.
    pub fn spawn(queue: Vec<Track>, tick: Duration, mut sink: impl FnMut(&State) + Send + 'static) -> Self {
        let (messages, inbox) = mpsc::channel();
        let thread = thread::Builder::new()
            .name("musico-engine".into())
            .spawn(move || {
                let mut playback = Playback::new(queue);
                sink(playback.state());
                let mut last = Instant::now();
                loop {
                    let changed = match inbox.recv_timeout(tick) {
                        Ok(Message::Command(c)) => playback.apply(c),
                        Ok(Message::Shutdown) | Err(RecvTimeoutError::Disconnected) => break,
                        Err(RecvTimeoutError::Timeout) => false,
                    };
                    let now = Instant::now();
                    let moved = playback.advance(now - last);
                    last = now;
                    if changed || moved {
                        sink(playback.state());
                    }
                }
            })
            .expect("spawn the engine thread");
        Self { messages, thread: Some(thread) }
    }

    pub fn send(&self, command: Command) {
        let _ = self.messages.send(Message::Command(command));
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        let _ = self.messages.send(Message::Shutdown);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn queue() -> Vec<Track> {
        vec![Track::new("A", "x", 10), Track::new("B", "y", 20)]
    }

    #[test]
    fn play_loads_the_first_track() {
        let mut p = Playback::new(queue());
        assert!(p.apply(Command::Play));
        assert_eq!(p.state().status, Status::Playing);
        assert_eq!(p.state().title, "A");
    }

    #[test]
    fn toggle_pauses_and_resumes() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.apply(Command::Toggle);
        assert_eq!(p.state().status, Status::Paused);
        assert!(!p.advance(Duration::from_secs(1)), "a paused clock does not move");
        p.apply(Command::Toggle);
        assert_eq!(p.state().status, Status::Playing);
    }

    #[test]
    fn the_end_of_a_track_starts_the_next_and_the_last_stops() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.advance(Duration::from_secs(10));
        assert_eq!(p.state().title, "B");
        assert_eq!(p.state().position, Duration::ZERO);
        p.advance(Duration::from_secs(20));
        assert_eq!(p.state(), &State::default());
    }

    #[test]
    fn previous_restarts_after_three_seconds() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.apply(Command::Next);
        p.advance(Duration::from_secs(5));
        p.apply(Command::Previous);
        assert_eq!((p.state().title.as_str(), p.state().position), ("B", Duration::ZERO));
        p.apply(Command::Previous);
        assert_eq!(p.state().title, "A");
    }

    #[test]
    fn seek_is_clamped_to_the_track() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.apply(Command::Seek(Duration::from_secs(99)));
        assert_eq!(p.state().position, Duration::from_secs(10));
    }

    #[test]
    fn the_engine_reports_changes_from_its_thread() {
        let (tx, rx) = mpsc::channel();
        let engine = Engine::spawn(queue(), Duration::from_millis(10), move |s| {
            let _ = tx.send(s.clone());
        });
        assert_eq!(rx.recv().unwrap().status, Status::Stopped);
        engine.send(Command::Play);
        let playing = rx.recv().unwrap();
        assert_eq!((playing.status, playing.title.as_str()), (Status::Playing, "A"));
        let ticked = rx.recv_timeout(Duration::from_secs(1)).unwrap();
        assert!(ticked.position > Duration::ZERO);
    }
}
