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
    Volume(f32),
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
                sink(playback.state());
                loop {
                    let before = playback.state().clone();
                    match inbox.recv_timeout(tick) {
                        Ok(Message::Command(c)) => {
                            let effect = playback.apply(c);
                            perform(&mut backend, &playback, effect);
                        }
                        Ok(Message::Volume(v)) => backend.set_volume(v),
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

    /// From 0 (silent) to 1.
    pub fn set_volume(&self, volume: f32) {
        let _ = self.messages.send(Message::Volume(volume.clamp(0.0, 1.0)));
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

    /// From 0 (silent) to 1.
    pub fn set_volume(&self, volume: f32) {
        let _ = self.messages.send(Message::Volume(volume.clamp(0.0, 1.0)));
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
    }
}

/// Brings the playback in line with what the backend reports.
fn follow(backend: &mut impl Backend, playback: &mut Playback) {
    let progress = backend.poll();
    if let Some(error) = progress.error {
        backend.stop();
        playback.fail(error);
        return;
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
