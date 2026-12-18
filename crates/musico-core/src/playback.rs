//! The player's rules, with no threads and no audio: which track is current,
//! what each command does, and what the audio backend must do about it.

use std::{path::PathBuf, time::Duration};

/// A track in the queue.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Track {
    pub path: PathBuf,
    pub title: String,
    pub artist: String,
    pub duration: Duration,
}

impl Track {
    /// A track known by its tags, for tests and samples.
    pub fn new(path: impl Into<PathBuf>, title: &str, artist: &str, duration: Duration) -> Self {
        Self { path: path.into(), title: title.into(), artist: artist.into(), duration }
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
    /// The current track's file; empty when nothing is loaded.
    pub path: PathBuf,
    pub title: String,
    pub artist: String,
    pub position: Duration,
    pub duration: Duration,
    /// Why the last track could not play.
    pub error: Option<String>,
}

/// What a UI asks of the player.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Command {
    Play,
    Pause,
    Toggle,
    Next,
    Previous,
    Seek(Duration),
    /// Replaces the queue and plays its track at `start`.
    PlayQueue { tracks: Vec<Track>, start: usize },
}

/// What the audio backend must do after a change of state.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Effect {
    None,
    /// Open the current track at the state's position; play it unless paused.
    Load,
    Pause,
    Resume,
    Stop,
}

/// `Previous` restarts the track instead of going back once past this point.
pub const RESTART_AFTER: Duration = Duration::from_secs(3);

#[derive(Debug, Default)]
pub struct Playback {
    queue: Vec<Track>,
    state: State,
}

impl Playback {
    pub fn new(queue: Vec<Track>) -> Self {
        Self { queue, state: State::default() }
    }

    pub fn state(&self) -> &State {
        &self.state
    }

    /// The current track.
    pub fn current(&self) -> Option<&Track> {
        self.state.index.map(|i| &self.queue[i])
    }

    /// The track after the current one, which the backend may splice in.
    pub fn upcoming(&self) -> Option<&Track> {
        self.state.index.and_then(|i| self.queue.get(i + 1))
    }

    pub fn apply(&mut self, command: Command) -> Effect {
        match command {
            Command::Play => self.play(),
            Command::Pause => {
                if self.state.status != Status::Playing {
                    return Effect::None;
                }
                self.state.status = Status::Paused;
                Effect::Pause
            }
            Command::Toggle => {
                if self.state.status == Status::Playing {
                    self.apply(Command::Pause)
                } else {
                    self.play()
                }
            }
            Command::Next => self.skip(1),
            Command::Previous => {
                let Some(i) = self.state.index else { return Effect::None };
                if self.state.position > RESTART_AFTER || i == 0 {
                    self.state.position = Duration::ZERO;
                    Effect::Load
                } else {
                    self.skip(-1)
                }
            }
            Command::Seek(to) => {
                if self.state.index.is_none() {
                    return Effect::None;
                }
                self.state.position = to.min(self.state.duration);
                Effect::Load
            }
            Command::PlayQueue { tracks, start } => {
                if start >= tracks.len() {
                    return Effect::None;
                }
                self.queue = tracks;
                self.load(start, Status::Playing);
                Effect::Load
            }
        }
    }

    /// The backend reports where the current track is.
    pub fn set_position(&mut self, position: Duration) {
        if self.state.index.is_some() {
            self.state.position = position.min(self.state.duration);
        }
    }

    /// The current track ended. With `spliced`, the backend already plays the
    /// next one (gapless); otherwise the effect says what to do.
    pub fn track_ended(&mut self, spliced: bool) -> Effect {
        let next = self.state.index.map_or(0, |i| i + 1);
        if next < self.queue.len() {
            self.load(next, self.state.status);
            if spliced { Effect::None } else { Effect::Load }
        } else {
            self.state = State::default();
            Effect::Stop
        }
    }

    /// The backend could not play the current track: stop and say why.
    pub fn fail(&mut self, error: String) {
        self.state = State { error: Some(error), ..State::default() };
    }

    fn play(&mut self) -> Effect {
        match (self.state.status, self.state.index) {
            (Status::Playing, _) => Effect::None,
            (Status::Paused, Some(_)) => {
                self.state.status = Status::Playing;
                Effect::Resume
            }
            _ if self.queue.is_empty() => Effect::None,
            _ => {
                self.load(self.state.index.unwrap_or(0), Status::Playing);
                Effect::Load
            }
        }
    }

    fn skip(&mut self, by: isize) -> Effect {
        let Some(i) = self.state.index else { return Effect::None };
        let target = i as isize + by;
        if target < 0 || target as usize >= self.queue.len() {
            return Effect::None;
        }
        self.load(target as usize, self.state.status);
        Effect::Load
    }

    fn load(&mut self, index: usize, status: Status) {
        let track = &self.queue[index];
        self.state = State {
            status: if status == Status::Stopped { Status::Playing } else { status },
            index: Some(index),
            path: track.path.clone(),
            title: track.title.clone(),
            artist: track.artist.clone(),
            position: Duration::ZERO,
            duration: track.duration,
            error: None,
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn queue() -> Vec<Track> {
        vec![
            Track::new("a.flac", "A", "x", Duration::from_secs(10)),
            Track::new("b.flac", "B", "y", Duration::from_secs(20)),
        ]
    }

    #[test]
    fn play_loads_the_first_track() {
        let mut p = Playback::new(queue());
        assert_eq!(p.apply(Command::Play), Effect::Load);
        assert_eq!((p.state().status, p.state().title.as_str()), (Status::Playing, "A"));
        assert_eq!(p.upcoming().map(|t| t.title.as_str()), Some("B"));
    }

    #[test]
    fn toggle_pauses_and_resumes() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        assert_eq!(p.apply(Command::Toggle), Effect::Pause);
        assert_eq!(p.apply(Command::Toggle), Effect::Resume);
        assert_eq!(p.state().status, Status::Playing);
    }

    #[test]
    fn a_spliced_end_needs_no_load_and_the_last_end_stops() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        assert_eq!(p.track_ended(true), Effect::None);
        assert_eq!(p.state().title, "B");
        assert_eq!(p.track_ended(false), Effect::Stop);
        assert_eq!(p.state(), &State::default());
    }

    #[test]
    fn an_end_that_was_not_spliced_loads_the_next() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        assert_eq!(p.track_ended(false), Effect::Load);
    }

    #[test]
    fn previous_restarts_after_three_seconds() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.apply(Command::Next);
        p.set_position(Duration::from_secs(5));
        assert_eq!(p.apply(Command::Previous), Effect::Load);
        assert_eq!((p.state().title.as_str(), p.state().position), ("B", Duration::ZERO));
        p.apply(Command::Previous);
        assert_eq!(p.state().title, "A");
    }

    #[test]
    fn seek_is_clamped_and_reloads() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        assert_eq!(p.apply(Command::Seek(Duration::from_secs(99))), Effect::Load);
        assert_eq!(p.state().position, Duration::from_secs(10));
    }

    #[test]
    fn skipping_while_paused_stays_paused() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        p.apply(Command::Pause);
        p.apply(Command::Next);
        assert_eq!(p.state().status, Status::Paused);
    }

    #[test]
    fn play_queue_replaces_the_queue() {
        let mut p = Playback::new(Vec::new());
        assert_eq!(p.apply(Command::Play), Effect::None);
        assert_eq!(p.apply(Command::PlayQueue { tracks: queue(), start: 1 }), Effect::Load);
        assert_eq!(p.state().title, "B");
    }
}
