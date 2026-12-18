//! What plays the audio: a trait the engine drives, so tests run without a
//! sound card ([`Clock`]) and the app runs with one ([`crate::audio::Output`]).

use std::time::{Duration, Instant};

use crate::playback::Track;

/// What happened since the last poll.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Progress {
    /// Where the current track is.
    pub position: Duration,
    /// Tracks that ended with the next one already playing (gapless).
    pub spliced: u32,
    /// The current track ended and nothing follows it in the stream.
    pub ended: bool,
    /// The current track could not be played.
    pub error: Option<String>,
}

/// An audio output the engine drives. It lives on the engine's thread.
pub trait Backend {
    /// Opens `track` at `start` and plays it, or keeps it paused with `paused`.
    fn load(&mut self, track: &Track, start: Duration, paused: bool);
    /// The track to splice in when the current one ends, if it can be.
    fn set_upcoming(&mut self, track: Option<&Track>);
    fn pause(&mut self);
    fn resume(&mut self);
    fn stop(&mut self);
    fn set_volume(&mut self, volume: f32);
    fn poll(&mut self) -> Progress;
}

/// A backend with no sound: a clock that splices the upcoming track at the
/// end of each one, as the real output does.
#[derive(Debug, Default)]
pub struct Clock {
    current: Option<Duration>,
    upcoming: Option<Duration>,
    position: Duration,
    since: Option<Instant>,
}

impl Clock {
    fn now(&self) -> Duration {
        self.position + self.since.map_or(Duration::ZERO, |s| s.elapsed())
    }
}

impl Backend for Clock {
    fn load(&mut self, track: &Track, start: Duration, paused: bool) {
        self.current = Some(track.duration);
        self.position = start;
        self.since = (!paused).then(Instant::now);
    }

    fn set_upcoming(&mut self, track: Option<&Track>) {
        self.upcoming = track.map(|t| t.duration);
    }

    fn pause(&mut self) {
        self.position = self.now();
        self.since = None;
    }

    fn resume(&mut self) {
        if self.since.is_none() {
            self.since = Some(Instant::now());
        }
    }

    fn stop(&mut self) {
        *self = Self::default();
    }

    fn set_volume(&mut self, _volume: f32) {}

    fn poll(&mut self) -> Progress {
        let Some(length) = self.current else { return Progress::default() };
        let mut progress = Progress { position: self.now(), ..Progress::default() };
        if progress.position >= length {
            let over = progress.position - length;
            match self.upcoming.take() {
                Some(next) => {
                    self.current = Some(next);
                    self.position = over;
                    self.since = self.since.map(|_| Instant::now());
                    progress = Progress { position: over, spliced: 1, ..Progress::default() };
                }
                None => {
                    self.stop();
                    progress = Progress { ended: true, ..Progress::default() };
                }
            }
        }
        progress
    }
}

/// Either backend, picked at run time.
pub enum AnyBackend {
    Clock(Clock),
    Output(crate::audio::Output),
}

impl AnyBackend {
    fn inner(&mut self) -> &mut dyn Backend {
        match self {
            Self::Clock(b) => b,
            Self::Output(b) => b,
        }
    }
}

impl Backend for AnyBackend {
    fn load(&mut self, track: &Track, start: Duration, paused: bool) {
        self.inner().load(track, start, paused)
    }
    fn set_upcoming(&mut self, track: Option<&Track>) {
        self.inner().set_upcoming(track)
    }
    fn pause(&mut self) {
        self.inner().pause()
    }
    fn resume(&mut self) {
        self.inner().resume()
    }
    fn stop(&mut self) {
        self.inner().stop()
    }
    fn set_volume(&mut self, volume: f32) {
        self.inner().set_volume(volume)
    }
    fn poll(&mut self) -> Progress {
        self.inner().poll()
    }
}
