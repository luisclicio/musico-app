//! The sound card, through cpal: a feeder thread decodes into a lock-free
//! ring buffer that the stream's callback drains. At the end of a track the
//! feeder opens the upcoming one and keeps writing into the same stream when
//! it has the same sample rate (gapless); otherwise it stops, and the engine
//! loads the next track into a new stream.

use std::{
    collections::VecDeque,
    path::PathBuf,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering},
    },
    thread::{self, JoinHandle},
    time::Duration,
};

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use rtrb::{Consumer, Producer, RingBuffer};

use super::decoder::{CHANNELS, Decoder};
use crate::{
    backend::{Backend, Progress},
    playback::Track,
};

/// How much decoded audio waits ahead of the sound card.
const BUFFERED: Duration = Duration::from_millis(500);

#[derive(Default)]
struct Shared {
    /// Frames the sound card took.
    played: AtomicU64,
    paused: AtomicBool,
    stop: AtomicBool,
    /// Frame counts (as written) where a spliced track starts.
    splices: Mutex<VecDeque<u64>>,
    /// The frames written when the feeder ran out with nothing to splice.
    end: Mutex<Option<u64>>,
    error: Mutex<Option<String>>,
}

/// One stream at one sample rate and its feeder.
struct Session {
    stream: cpal::Stream,
    shared: Arc<Shared>,
    feeder: Option<JoinHandle<()>>,
    rate: u32,
    /// Where the current track was when it started in this stream.
    offset: Duration,
    /// The frame count at which the current track started.
    started_at: u64,
}

impl Drop for Session {
    fn drop(&mut self) {
        self.shared.stop.store(true, Ordering::Release);
        let _ = self.stream.pause();
        if let Some(feeder) = self.feeder.take() {
            let _ = feeder.join();
        }
    }
}

/// The real audio backend.
pub struct Output {
    host: cpal::Host,
    session: Option<Session>,
    volume: Arc<AtomicU32>,
    upcoming: Arc<Mutex<Option<PathBuf>>>,
    /// A failure to report at the next poll.
    failed: Option<String>,
}

impl Default for Output {
    fn default() -> Self {
        Self {
            host: cpal::default_host(),
            session: None,
            volume: Arc::new(AtomicU32::new(1f32.to_bits())),
            upcoming: Arc::default(),
            failed: None,
        }
    }
}

impl Output {
    fn open(&mut self, track: &Track, start: Duration, paused: bool) -> Result<Session, String> {
        let decoder = Decoder::open(&track.path, start)?;
        let rate = decoder.rate();
        let device = self.host.default_output_device().ok_or("no audio output device")?;
        let capacity = (rate as f64 * BUFFERED.as_secs_f64()) as usize * CHANNELS;
        let (producer, consumer) = RingBuffer::<f32>::new(capacity);
        let shared = Arc::new(Shared { paused: AtomicBool::new(paused), ..Shared::default() });
        let config = cpal::StreamConfig {
            channels: CHANNELS as u16,
            sample_rate: rate,
            buffer_size: cpal::BufferSize::Default,
        };
        let stream = device
            .build_output_stream::<f32, _, _>(
                config,
                callback(consumer, shared.clone(), self.volume.clone()),
                {
                    let shared = shared.clone();
                    move |e: cpal::Error| {
                        // An underrun is a glitch cpal recovers from by itself
                        // (a busy CPU): only the others end the stream.
                        if e.kind() == cpal::ErrorKind::Xrun {
                            eprintln!("musico: audio underrun");
                        } else {
                            *shared.error.lock().unwrap() = Some(e.to_string());
                        }
                    }
                },
                None,
            )
            .map_err(|e| format!("audio output at {rate} Hz: {e}"))?;
        if !paused {
            stream.play().map_err(|e| e.to_string())?;
        }
        let feeder = {
            let shared = shared.clone();
            let upcoming = self.upcoming.clone();
            thread::Builder::new()
                .name("musico-feeder".into())
                .spawn(move || feed(decoder, producer, &shared, &upcoming))
                .map_err(|e| e.to_string())?
        };
        Ok(Session { stream, shared, feeder: Some(feeder), rate, offset: start, started_at: 0 })
    }
}

/// The stream's callback: copies what the feeder wrote, silence when paused
/// or when the feeder fell behind.
fn callback(
    mut consumer: Consumer<f32>,
    shared: Arc<Shared>,
    volume: Arc<AtomicU32>,
) -> impl FnMut(&mut [f32], &cpal::OutputCallbackInfo) + Send + 'static {
    move |out, _| {
        if shared.paused.load(Ordering::Acquire) {
            out.fill(0.0);
            return;
        }
        let gain = f32::from_bits(volume.load(Ordering::Relaxed));
        let mut taken = 0;
        for sample in out.iter_mut() {
            match consumer.pop() {
                Ok(v) => {
                    // Decoders (Opus) may go past full scale: clip it here.
                    *sample = (v * gain).clamp(-1.0, 1.0);
                    taken += 1;
                }
                Err(_) => *sample = 0.0,
            }
        }
        shared.played.fetch_add((taken / CHANNELS) as u64, Ordering::AcqRel);
    }
}

/// Decodes into the ring buffer until stopped, splicing the upcoming track.
fn feed(mut decoder: Decoder, mut producer: Producer<f32>, shared: &Shared, upcoming: &Mutex<Option<PathBuf>>) {
    let mut written: u64 = 0;
    loop {
        if shared.stop.load(Ordering::Acquire) {
            return;
        }
        match decoder.next_chunk() {
            Ok(Some(chunk)) => {
                let mut rest = chunk;
                while !rest.is_empty() {
                    if shared.stop.load(Ordering::Acquire) {
                        return;
                    }
                    let n = producer.slots().min(rest.len());
                    if n == 0 {
                        thread::sleep(Duration::from_millis(10));
                        continue;
                    }
                    for &v in &rest[..n] {
                        let _ = producer.push(v);
                    }
                    rest = &rest[n..];
                }
                written += (chunk.len() / CHANNELS) as u64;
            }
            Ok(None) => {
                let next = upcoming.lock().unwrap().take();
                match next.map(|p| Decoder::open(&p, Duration::ZERO)) {
                    Some(Ok(next)) if next.rate() == decoder.rate() => {
                        shared.splices.lock().unwrap().push_back(written);
                        decoder = next;
                    }
                    // A different rate needs a new stream; an unreadable next
                    // track is reported when the engine loads it.
                    _ => {
                        *shared.end.lock().unwrap() = Some(written);
                        return;
                    }
                }
            }
            Err(e) => {
                *shared.error.lock().unwrap() = Some(e);
                return;
            }
        }
    }
}

impl Backend for Output {
    fn load(&mut self, track: &Track, start: Duration, paused: bool) {
        self.session = None;
        match self.open(track, start, paused) {
            Ok(s) => self.session = Some(s),
            Err(e) => self.failed = Some(e),
        }
    }

    fn set_upcoming(&mut self, track: Option<&Track>) {
        *self.upcoming.lock().unwrap() = track.map(|t| t.path.clone());
    }

    fn pause(&mut self) {
        if let Some(s) = &self.session {
            s.shared.paused.store(true, Ordering::Release);
            let _ = s.stream.pause();
        }
    }

    fn resume(&mut self) {
        if let Some(s) = &self.session {
            s.shared.paused.store(false, Ordering::Release);
            let _ = s.stream.play();
        }
    }

    fn stop(&mut self) {
        self.session = None;
    }

    fn set_volume(&mut self, volume: f32) {
        self.volume.store(volume.to_bits(), Ordering::Relaxed);
    }

    fn poll(&mut self) -> Progress {
        if let Some(error) = self.failed.take() {
            return Progress { error: Some(error), ..Progress::default() };
        }
        let Some(s) = &mut self.session else { return Progress::default() };
        let error = s.shared.error.lock().unwrap().take();
        if let Some(error) = error {
            self.session = None;
            return Progress { error: Some(error), ..Progress::default() };
        }
        let played = s.shared.played.load(Ordering::Acquire);
        let mut progress = Progress::default();
        {
            let mut splices = s.shared.splices.lock().unwrap();
            while splices.front().is_some_and(|&at| at <= played) {
                s.started_at = splices.pop_front().unwrap();
                s.offset = Duration::ZERO;
                progress.spliced += 1;
            }
        }
        progress.position = s.offset + Duration::from_secs_f64((played - s.started_at) as f64 / s.rate as f64);
        let ended = s.shared.end.lock().unwrap().is_some_and(|end| played >= end);
        if ended {
            progress.ended = true;
            self.session = None;
        }
        progress
    }
}
