//! The player's rules, with no threads and no audio: which track is current,
//! what each command does, and what the audio backend must do about it.
use serde::{Deserialize, Serialize};

use std::{path::PathBuf, time::Duration};

/// A track in the queue.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Track {
    pub path: PathBuf,
    pub title: String,
    pub artist: String,
    pub duration: Duration,
    /// Its cover's image, for the desktop's media controls (MPRIS).
    #[serde(default)]
    pub cover: Option<PathBuf>,
}

impl Track {
    /// A track known by its tags, for tests and samples.
    pub fn new(path: impl Into<PathBuf>, title: &str, artist: &str, duration: Duration) -> Self {
        Self { path: path.into(), title: title.into(), artist: artist.into(), duration, cover: None }
    }

    /// The same track with `cover`.
    pub fn with_cover(mut self, cover: Option<PathBuf>) -> Self {
        self.cover = cover;
        self
    }
}

/// Whether something plays.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum Status {
    #[default]
    Stopped,
    Playing,
    Paused,
}

/// What happens at the end of a track.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum Repeat {
    /// Stop after the last track.
    #[default]
    Off,
    /// Start the queue over after the last track.
    All,
    /// Play the current track again (skipping still moves on).
    One,
}

/// What the player looks like after a change: what UIs draw.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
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
    /// The current track's cover, when it has one.
    #[serde(default)]
    pub cover: Option<PathBuf>,
    /// Why the last track could not play.
    pub error: Option<String>,
    pub shuffle: bool,
    pub repeat: Repeat,
    /// Queue indexes of the tracks after the current one, in play order.
    pub upcoming: Vec<usize>,
    /// Changes whenever `upcoming` does, so UIs reread it only then.
    pub queue_version: u64,
    /// The volume's level, 0 to 100; muting keeps it, so unmuting goes back to it.
    #[serde(default = "full")]
    pub volume: u8,
    /// Silent whatever the level.
    #[serde(default)]
    pub muted: bool,
}

fn full() -> u8 {
    100
}

impl State {
    /// What the backend plays at: 0 when muted, else the level, from 0 to 1.
    pub fn gain(&self) -> f32 {
        if self.muted { 0.0 } else { f32::from(self.volume) / 100.0 }
    }
}

/// What a UI asks of the player.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum Command {
    Play,
    Pause,
    Toggle,
    Next,
    Previous,
    Seek(Duration),
    /// Replaces the queue and plays its track at `start`.
    PlayQueue { tracks: Vec<Track>, start: usize },
    /// Plays the queue in a random order (the current track stays current).
    SetShuffle(bool),
    SetRepeat(Repeat),
    /// Takes the track at `at` in `upcoming` out of the play order.
    RemoveUpcoming(usize),
    /// Moves the track at `from` in `upcoming` to `to`.
    MoveUpcoming { from: usize, to: usize },
    /// Leaves only the current track in the play order.
    ClearUpcoming,
    /// The volume's level, 0 to 100 (more is 100).
    SetVolume(u8),
    SetMuted(bool),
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
    /// Only the upcoming track changed: tell the backend, which may splice it.
    Upcoming,
    /// The volume or the mute changed: the backend plays at `State::gain`.
    Volume,
}

/// `Previous` restarts the track instead of going back once past this point.
pub const RESTART_AFTER: Duration = Duration::from_secs(3);

#[derive(Debug, Default)]
pub struct Playback {
    queue: Vec<Track>,
    /// The play order: indexes into `queue`, shuffled or not.
    order: Vec<usize>,
    /// Where the current track is in `order`.
    at: usize,
    state: State,
}

impl Playback {
    pub fn new(queue: Vec<Track>) -> Self {
        let order = (0..queue.len()).collect();
        Self { queue, order, at: 0, state: State { volume: full(), ..State::default() } }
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
        self.state.index?;
        self.after(false).map(|at| &self.queue[self.order[at]])
    }

    /// Where in `order` play goes after the current track: by itself at its
    /// end (`manual` false, where Repeat One plays it again), or by Next.
    fn after(&self, manual: bool) -> Option<usize> {
        if self.order.is_empty() {
            return None;
        }
        match self.state.repeat {
            Repeat::One if !manual => Some(self.at),
            _ if self.at + 1 < self.order.len() => Some(self.at + 1),
            Repeat::Off => None,
            _ => Some(0),
        }
    }

    /// A new play order over the tracks still in it (a track taken out of
    /// the queue stays out), with the queue's track `first` current:
    /// shuffled after it, or in queue order around it.
    fn reorder(&mut self, first: usize) {
        let mut live = std::mem::take(&mut self.order);
        live.sort_unstable();
        if self.state.shuffle {
            let mut rest: Vec<usize> = live.into_iter().filter(|&i| i != first).collect();
            fastrand::shuffle(&mut rest);
            self.order = std::iter::once(first).chain(rest).collect();
            self.at = 0;
        } else {
            self.at = live.iter().position(|&i| i == first).unwrap_or(0);
            self.order = live;
        }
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
            Command::Next => {
                if self.state.index.is_none() {
                    return Effect::None;
                }
                match self.after(true) {
                    Some(at) => self.go(at),
                    None => Effect::None,
                }
            }
            Command::Previous => {
                if self.state.index.is_none() {
                    return Effect::None;
                }
                let before = if self.at > 0 {
                    Some(self.at - 1)
                } else if self.state.repeat == Repeat::Off {
                    None
                } else {
                    Some(self.order.len() - 1)
                };
                match before {
                    Some(at) if self.state.position <= RESTART_AFTER => self.go(at),
                    _ => {
                        self.state.position = Duration::ZERO;
                        Effect::Load
                    }
                }
            }
            Command::SetVolume(level) => {
                let level = level.min(100);
                if self.state.volume == level {
                    return Effect::None;
                }
                self.state.volume = level;
                Effect::Volume
            }
            Command::SetMuted(muted) => {
                if self.state.muted == muted {
                    return Effect::None;
                }
                self.state.muted = muted;
                Effect::Volume
            }
            Command::SetShuffle(on) => {
                if self.state.shuffle == on {
                    return Effect::None;
                }
                self.state.shuffle = on;
                let current = self.state.index.unwrap_or(0);
                if !self.queue.is_empty() {
                    self.reorder(current);
                }
                self.order_changed();
                Effect::Upcoming
            }
            Command::RemoveUpcoming(k) => {
                let i = self.at + 1 + k;
                if self.state.index.is_none() || i >= self.order.len() {
                    return Effect::None;
                }
                self.order.remove(i);
                self.order_changed();
                Effect::Upcoming
            }
            Command::MoveUpcoming { from, to } => {
                let (a, b) = (self.at + 1 + from, self.at + 1 + to);
                if self.state.index.is_none() || a >= self.order.len() || b >= self.order.len() || a == b {
                    return Effect::None;
                }
                let moved = self.order.remove(a);
                self.order.insert(b, moved);
                self.order_changed();
                Effect::Upcoming
            }
            Command::ClearUpcoming => {
                if self.state.index.is_none() || self.at + 1 >= self.order.len() {
                    return Effect::None;
                }
                self.order.truncate(self.at + 1);
                self.order_changed();
                Effect::Upcoming
            }
            Command::SetRepeat(repeat) => {
                if self.state.repeat == repeat {
                    return Effect::None;
                }
                self.state.repeat = repeat;
                Effect::Upcoming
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
                self.order = (0..self.queue.len()).collect();
                self.reorder(start);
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
        match self.after(false) {
            Some(at) => {
                self.at = at;
                self.load(self.order[at], self.state.status);
                if spliced { Effect::None } else { Effect::Load }
            }
            None => {
                self.state = State {
                    shuffle: self.state.shuffle,
                    repeat: self.state.repeat,
                    queue_version: self.state.queue_version + 1,
                    volume: self.state.volume,
                    muted: self.state.muted,
                    ..State::default()
                };
                Effect::Stop
            }
        }
    }

    /// The backend could not play the current track: stop and say why.
    pub fn fail(&mut self, error: String) {
        self.state = State {
            error: Some(error),
            shuffle: self.state.shuffle,
            repeat: self.state.repeat,
            queue_version: self.state.queue_version + 1,
            volume: self.state.volume,
            muted: self.state.muted,
            ..State::default()
        };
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
                let start = self.state.index.unwrap_or(self.order.first().copied().unwrap_or(0));
                if self.state.index.is_none() {
                    self.reorder(start);
                }
                self.load(start, Status::Playing);
                Effect::Load
            }
        }
    }

    /// `upcoming` follows the play order; UIs see a new `queue_version`.
    fn order_changed(&mut self) {
        self.state.upcoming = if self.state.index.is_some() { self.order[self.at + 1..].to_vec() } else { Vec::new() };
        self.state.queue_version += 1;
    }

    /// Makes the track at `at` in the play order current.
    fn go(&mut self, at: usize) -> Effect {
        self.at = at;
        self.load(self.order[at], self.state.status);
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
            cover: track.cover.clone(),
            error: None,
            shuffle: self.state.shuffle,
            repeat: self.state.repeat,
            upcoming: Vec::new(),
            queue_version: self.state.queue_version,
            volume: self.state.volume,
            muted: self.state.muted,
        };
        self.order_changed();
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
        assert_eq!(p.state(), &State { queue_version: p.state().queue_version, volume: 100, ..State::default() });
    }

    #[test]
    fn the_volume_and_mute_outlive_the_tracks() {
        let mut p = Playback::new(queue());
        assert_eq!(p.state().volume, 100);
        assert_eq!(p.apply(Command::SetVolume(40)), Effect::Volume);
        assert_eq!(p.apply(Command::SetVolume(40)), Effect::None);
        assert_eq!(p.apply(Command::SetMuted(true)), Effect::Volume);
        assert_eq!(p.state().gain(), 0.0);
        p.apply(Command::Play);
        p.fail("bad".into());
        p.apply(Command::Play);
        p.track_ended(false);
        p.track_ended(false);
        assert_eq!((p.state().volume, p.state().muted), (40, true));
        p.apply(Command::SetMuted(false));
        assert_eq!(p.state().gain(), 0.4);
        p.apply(Command::SetVolume(250));
        assert_eq!(p.state().volume, 100);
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

    fn many(n: usize) -> Vec<Track> {
        (0..n).map(|i| Track::new(format!("{i}.flac"), &i.to_string(), "x", Duration::from_secs(10))).collect()
    }

    fn titles_played(p: &mut Playback, n: usize) -> Vec<String> {
        let mut out = vec![p.state().title.clone()];
        for _ in 1..n {
            p.track_ended(false);
            out.push(p.state().title.clone());
        }
        out
    }

    #[test]
    fn repeat_all_starts_over_and_repeat_one_plays_again() {
        let mut p = Playback::new(queue());
        p.apply(Command::Play);
        assert_eq!(p.apply(Command::SetRepeat(Repeat::All)), Effect::Upcoming);
        assert_eq!(titles_played(&mut p, 4), ["A", "B", "A", "B"]);
        p.apply(Command::SetRepeat(Repeat::One));
        assert_eq!(p.upcoming().unwrap().title, "B");
        assert_eq!(titles_played(&mut p, 3), ["B", "B", "B"]);
        p.apply(Command::Next);
        assert_eq!(p.state().title, "A", "Next still moves on");
        p.apply(Command::Previous);
        assert_eq!(p.state().title, "B", "Previous wraps around");
    }

    #[test]
    fn shuffle_plays_every_track_once_starting_with_the_current() {
        let mut p = Playback::new(many(20));
        p.apply(Command::PlayQueue { tracks: many(20), start: 7 });
        p.apply(Command::SetShuffle(true));
        assert_eq!(p.state().title, "7", "the current track stays");
        let mut played = titles_played(&mut p, 20);
        assert_ne!(played, (7..20).chain(0..7).map(|i| i.to_string()).collect::<Vec<_>>(), "not the plain order");
        p.track_ended(false);
        assert_eq!(p.state().status, Status::Stopped, "ends after every track once");
        assert!(p.state().shuffle, "the mode survives the stop");
        played.sort();
        let mut all: Vec<String> = (0..20).map(|i| i.to_string()).collect();
        all.sort();
        assert_eq!(played, all);
    }

    #[test]
    fn turning_shuffle_off_goes_on_in_order_from_the_current_track() {
        let mut p = Playback::new(many(10));
        p.apply(Command::PlayQueue { tracks: many(10), start: 0 });
        p.apply(Command::SetShuffle(true));
        p.apply(Command::Next);
        let current: usize = p.state().title.parse().unwrap();
        p.apply(Command::SetShuffle(false));
        if current + 1 < 10 {
            assert_eq!(p.upcoming().unwrap().title, (current + 1).to_string());
        }
    }

    #[test]
    fn the_upcoming_tracks_can_be_removed_moved_and_cleared() {
        let mut p = Playback::new(Vec::new());
        p.apply(Command::PlayQueue { tracks: many(5), start: 0 });
        assert_eq!(p.state().upcoming, [1, 2, 3, 4]);
        let v = p.state().queue_version;
        assert_eq!(p.apply(Command::RemoveUpcoming(1)), Effect::Upcoming);
        assert_eq!(p.state().upcoming, [1, 3, 4]);
        assert!(p.state().queue_version > v);
        p.apply(Command::MoveUpcoming { from: 2, to: 0 });
        assert_eq!(p.state().upcoming, [4, 1, 3]);
        assert_eq!(p.upcoming().unwrap().title, "4");
        p.apply(Command::Next);
        assert_eq!((p.state().title.as_str(), p.state().upcoming.clone()), ("4", vec![1, 3]));
        p.apply(Command::ClearUpcoming);
        assert!(p.state().upcoming.is_empty());
        p.track_ended(false);
        assert_eq!(p.state().status, Status::Stopped);
    }

    #[test]
    fn a_position_tick_keeps_the_queue_version() {
        let mut p = Playback::new(Vec::new());
        p.apply(Command::PlayQueue { tracks: many(3), start: 0 });
        let v = p.state().queue_version;
        p.set_position(Duration::from_secs(2));
        assert_eq!(p.state().queue_version, v);
    }

    #[test]
    fn a_track_taken_out_stays_out_when_shuffle_changes() {
        let mut p = Playback::new(Vec::new());
        p.apply(Command::PlayQueue { tracks: many(5), start: 0 });
        p.apply(Command::RemoveUpcoming(1));
        p.apply(Command::SetShuffle(true));
        let mut shuffled = p.state().upcoming.clone();
        shuffled.sort_unstable();
        assert_eq!(shuffled, [1, 3, 4]);
        p.apply(Command::SetShuffle(false));
        assert_eq!((p.state().title.as_str(), p.state().upcoming.clone()), ("0", vec![1, 3, 4]));
        // A new queue starts whole again.
        p.apply(Command::PlayQueue { tracks: many(5), start: 2 });
        assert_eq!(p.state().upcoming, [3, 4]);
    }
}
