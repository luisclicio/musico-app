//! The engine: a [`Playback`] and a [`Backend`] on a thread of their own,
//! taking commands and reporting every change of state to a sink.

use std::{
    sync::mpsc::{self, RecvTimeoutError, Sender},
    thread::{self, JoinHandle},
    time::Duration,
};

use crate::{
    backend::Backend,
    playback::{Command, Effect, Playback, State, Track},
};

enum Message {
    Command(Command),
    Shutdown,
}

/// Dropping it stops the thread and the sound.
pub struct Engine {
    messages: Sender<Message>,
    thread: Option<JoinHandle<()>>,
}

impl Engine {
    /// Starts the engine. `backend` is made on the engine's thread (an audio
    /// stream may not move between threads). `tick` is how often the position
    /// is reported while playing; `sink` gets the state after each change.
    pub fn spawn<B, F>(queue: Vec<Track>, tick: Duration, backend: F, mut sink: impl FnMut(&State) + Send + 'static) -> Self
    where
        B: Backend,
        F: FnOnce() -> B + Send + 'static,
    {
        let (messages, inbox) = mpsc::channel();
        let thread = thread::Builder::new()
            .name("musico-engine".into())
            .spawn(move || {
                let mut backend = backend();
                let mut playback = Playback::new(queue);
                backend.set_volume(playback.state().gain());
                sink(playback.state());
                loop {
                    let before = playback.state().clone();
                    match inbox.recv_timeout(tick) {
                        Ok(Message::Command(c)) => {
                            let effect = playback.apply(c);
                            perform(&mut backend, &playback, effect);
                        }
                        Ok(Message::Shutdown) | Err(RecvTimeoutError::Disconnected) => break,
                        Err(RecvTimeoutError::Timeout) => {}
                    }
                    follow(&mut backend, &mut playback);
                    if playback.state() != &before {
                        sink(playback.state());
                    }
                }
                backend.stop();
            })
            .expect("spawn the engine thread");
        Self { messages, thread: Some(thread) }
    }

    /// A handle that sends commands from another thread (MPRIS).
    pub fn remote(&self) -> Remote {
        Remote { messages: self.messages.clone() }
    }

    pub fn send(&self, command: Command) {
        let _ = self.messages.send(Message::Command(command));
    }
}

/// Sends commands to an engine from another thread; it outlives nothing:
/// once the engine stops, its commands go nowhere.
#[derive(Clone)]
pub struct Remote {
    messages: Sender<Message>,
}

impl Remote {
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

fn perform(backend: &mut impl Backend, playback: &Playback, effect: Effect) {
    match effect {
        Effect::None => {}
        Effect::Load => {
            if let Some(track) = playback.current() {
                let paused = playback.state().status == crate::Status::Paused;
                backend.load(track, playback.state().position, paused);
                backend.set_upcoming(playback.upcoming());
            }
        }
        Effect::Pause => backend.pause(),
        Effect::Resume => backend.resume(),
        Effect::Stop => backend.stop(),
        Effect::Upcoming => backend.set_upcoming(playback.upcoming()),
        Effect::Volume => backend.set_volume(playback.state().gain()),
    }
}

/// Brings the playback in line with what the backend reports.
fn follow(backend: &mut impl Backend, playback: &mut Playback) {
    let progress = backend.poll();
    if let Some(error) = progress.error {
        eprintln!("musico: playback stopped: {error}");
        backend.stop();
        playback.fail(error);
        return;
    }
    if progress.spliced > 0 || progress.ended {
        report_early_end(playback);
    }
    for _ in 0..progress.spliced {
        playback.track_ended(true);
        backend.set_upcoming(playback.upcoming());
    }
    if progress.ended {
        let effect = playback.track_ended(false);
        perform(backend, playback, effect);
    } else {
        playback.set_position(progress.position);
    }
}

/// Logs a track that ends well before its length, to find out why.
fn report_early_end(playback: &Playback) {
    let state = playback.state();
    let (Some(track), position) = (playback.current(), state.position) else { return };
    if position + std::time::Duration::from_secs(3) < track.duration {
        eprintln!(
            "musico: {} ended at {:.1}s of {:.1}s",
            track.path.display(),
            position.as_secs_f64(),
            track.duration.as_secs_f64()
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Status, backend::Clock};

    #[test]
    fn plays_through_the_queue_and_stops() {
        let queue = vec![
            Track::new("a", "A", "x", Duration::from_millis(60)),
            Track::new("b", "B", "y", Duration::from_millis(60)),
        ];
        let (tx, rx) = mpsc::channel();
        let engine = Engine::spawn(queue, Duration::from_millis(10), Clock::default, move |s| {
            let _ = tx.send(s.clone());
        });
        assert_eq!(rx.recv().unwrap().status, Status::Stopped);
        engine.send(Command::Play);
        let titles: Vec<String> = rx.iter().take_while(|s| s.status != Status::Stopped).map(|s| s.title).collect();
        assert_eq!(titles.first().map(String::as_str), Some("A"));
        assert!(titles.iter().any(|t| t == "B"), "B follows A: {titles:?}");
    }
}
