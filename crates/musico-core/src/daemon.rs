//! `musicod`: the player as a service, so the window, the terminal and the
//! media keys drive one player that outlives them.
//!
//! Clients talk to it over a Unix socket (`socket_path`) in JSON, one
//! message per line. A client sends [`Request`]s; the daemon sends every
//! client each [`Event`]: on connecting, the queue and the latest state, then
//! each state the engine reports and each new queue. The queue travels apart
//! from the state, which names its tracks by index, because it changes far
//! less often.

use std::{
    io::{self, BufRead, BufReader, Write},
    os::unix::net::{UnixListener, UnixStream},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};

use crate::{Backend, Command, Engine, Remote, Repeat, State, Track};

/// What a client asks.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Request {
    Command { command: Command },
    /// Stops the daemon (and the music).
    Shutdown,
}

/// What the daemon tells every client.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Event {
    State { state: State },
    Queue { tracks: Vec<Track> },
}

/// `$XDG_RUNTIME_DIR/musico.sock` (the temporary folder without one).
pub fn socket_path() -> PathBuf {
    std::env::var_os("XDG_RUNTIME_DIR").map(PathBuf::from).unwrap_or_else(std::env::temp_dir).join("musico.sock")
}

/// Takes the socket at `path`: an error when a daemon already answers there;
/// a socket left by one that died is replaced.
pub fn bind(path: &Path) -> io::Result<UnixListener> {
    if UnixStream::connect(path).is_ok() {
        return Err(io::Error::new(io::ErrorKind::AddrInUse, "musicod already runs"));
    }
    let _ = std::fs::remove_file(path);
    UnixListener::bind(path)
}

/// Where `musicod` keeps the player's settings between runs:
/// `$XDG_STATE_HOME/musico/player.json` (`~/.local/state/…` without it).
pub fn settings_path() -> Option<PathBuf> {
    let state = std::env::var_os("XDG_STATE_HOME")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/state")))?;
    Some(state.join("musico/player.json"))
}

/// What the daemon keeps of the player between runs, which every client then shares.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Settings {
    volume: u8,
    muted: bool,
    shuffle: bool,
    repeat: Repeat,
}

impl Settings {
    fn of(s: &State) -> Self {
        Self { volume: s.volume, muted: s.muted, shuffle: s.shuffle, repeat: s.repeat }
    }

    fn load(path: &Path) -> Option<Self> {
        serde_json::from_slice(&std::fs::read(path).ok()?).ok()
    }

    fn save(&self, path: &Path) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(path, serde_json::to_vec(self).expect("settings serialize"));
    }
}

/// How long a client may keep the daemon waiting to take an event.
const WRITE_TIMEOUT: Duration = Duration::from_millis(200);

#[derive(Default)]
struct Shared {
    clients: Vec<UnixStream>,
    /// Connections whose requests are still read (a client that only sends counts).
    connected: usize,
    /// Whether any client came yet.
    greeted: bool,
    state: Option<State>,
    queue: Vec<Track>,
}

fn line(event: &Event) -> Vec<u8> {
    let mut bytes = serde_json::to_vec(event).expect("events serialize");
    bytes.push(b'\n');
    bytes
}

impl Shared {
    /// Writes `event` to every client, dropping those that went away.
    fn broadcast(&mut self, event: &Event) {
        let bytes = line(event);
        self.clients.retain_mut(|c| c.write_all(&bytes).is_ok());
    }
}

/// How long `musicod` waits after its last client leaves before it exits.
/// The music pauses at once; the wait is for a client that is just opening.
pub const IDLE_EXIT: Duration = Duration::from_millis(500);

/// How long it waits for its first client.
const FIRST_CLIENT: Duration = Duration::from_secs(60);

/// Serves clients on `listener` until one asks to shut down, or until it has
/// had no client for `idle` (even while playing). `backend` is made on the
/// engine's thread, as `Engine::spawn` does; `mpris` publishes the player on
/// the session bus (the real daemon, not tests). With `settings`, the
/// volume, mute, shuffle and repeat are read from that file at the start and
/// written to it when they change.
pub fn serve<B, F>(listener: UnixListener, backend: F, mpris: bool, idle: Duration, settings: Option<PathBuf>)
where
    B: Backend,
    F: FnOnce() -> B + Send + 'static,
{
    let shared: Arc<Mutex<Shared>> = Arc::default();
    let sink_shared = shared.clone();
    #[cfg(target_os = "linux")]
    let bus: Arc<std::sync::OnceLock<crate::mpris::Mpris>> = Arc::default();
    #[cfg(target_os = "linux")]
    let sink_bus = bus.clone();
    let kept = settings.as_deref().and_then(Settings::load);
    let mut written = kept.clone();
    let engine = Engine::spawn(Vec::new(), Duration::from_millis(250), backend, move |s| {
        if let Some(path) = &settings {
            let now = Settings::of(s);
            if written.as_ref() != Some(&now) {
                now.save(path);
                written = Some(now);
            }
        }
        let mut sh = sink_shared.lock().unwrap();
        sh.state = Some(s.clone());
        sh.broadcast(&Event::State { state: s.clone() });
        #[cfg(target_os = "linux")]
        if let Some(m) = sink_bus.get() {
            m.update(s);
        }
    });
    if let Some(k) = kept {
        for command in [Command::SetVolume(k.volume), Command::SetMuted(k.muted), Command::SetShuffle(k.shuffle), Command::SetRepeat(k.repeat)] {
            engine.send(command);
        }
    }
    #[cfg(target_os = "linux")]
    if mpris {
        let _ = bus.set(crate::mpris::Mpris::spawn(engine.remote()));
    }
    #[cfg(not(target_os = "linux"))]
    let _ = mpris;

    let (stop, stopped) = std::sync::mpsc::channel::<()>();
    let accept_shared = shared.clone();
    let remote = engine.remote();
    let local = listener.local_addr().ok().and_then(|a| a.as_pathname().map(Path::to_path_buf));
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let Ok(writer) = stream.try_clone() else { continue };
            // States go out from the engine's thread: a client that stops
            // reading (a terminal suspended with Ctrl+Z) is dropped after
            // this, instead of holding the player up for everyone.
            let _ = writer.set_write_timeout(Some(WRITE_TIMEOUT));
            {
                let mut sh = accept_shared.lock().unwrap();
                let mut hello = line(&Event::Queue { tracks: sh.queue.clone() });
                if let Some(s) = &sh.state {
                    hello.extend(line(&Event::State { state: s.clone() }));
                }
                // A client that left already gets no events, but what it
                // sent (a shutdown, say) is still read.
                let mut w = writer;
                if w.write_all(&hello).is_ok() {
                    sh.clients.push(w);
                }
                sh.connected += 1;
                sh.greeted = true;
            }
            let (shared, remote, stop) = (accept_shared.clone(), remote.clone(), stop.clone());
            thread::spawn(move || {
                read_client(stream, &shared, &remote, &stop);
                let alone = {
                    let mut sh = shared.lock().unwrap();
                    sh.connected -= 1;
                    sh.connected == 0
                };
                // The last one left: silence now, the exit follows.
                if alone {
                    remote.send(Command::Pause);
                }
            });
        }
    });
    let mut idle_since: Option<Instant> = None;
    loop {
        match stopped.recv_timeout(Duration::from_millis(250).min(idle)) {
            Ok(()) => break,
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => break,
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {}
        }
        let (alone, wait) = {
            let sh = shared.lock().unwrap();
            (sh.connected == 0, if sh.greeted { idle } else { FIRST_CLIENT })
        };
        match (alone, idle_since) {
            (false, _) => idle_since = None,
            (true, None) => idle_since = Some(Instant::now()),
            (true, Some(since)) if since.elapsed() >= wait => break,
            (true, Some(_)) => {}
        }
    }
    drop(engine);
    if let Some(path) = local {
        let _ = std::fs::remove_file(path);
    }
}

fn read_client(stream: UnixStream, shared: &Mutex<Shared>, remote: &Remote, stop: &std::sync::mpsc::Sender<()>) {
    for text in BufReader::new(stream).lines() {
        let Ok(text) = text else { return };
        let request = match serde_json::from_str::<Request>(&text) {
            Ok(r) => r,
            Err(e) => {
                crate::log!("bad request: {e}");
                continue;
            }
        };
        match request {
            Request::Command { command } => {
                if let Command::PlayQueue { tracks, .. } = &command {
                    let mut sh = shared.lock().unwrap();
                    sh.queue = tracks.clone();
                    let queue = Event::Queue { tracks: tracks.clone() };
                    sh.broadcast(&queue);
                }
                if matches!(command, Command::Next | Command::Previous) {
                    crate::log!("a client: {command:?}");
                }
                remote.send(command);
            }
            Request::Shutdown => {
                let _ = stop.send(());
                return;
            }
        }
    }
}

/// A connection to the daemon: requests go out with `send`, events come in
/// through `events` (blocking; read it on a thread of its own).
pub struct Client {
    writer: UnixStream,
    reader: Option<BufReader<UnixStream>>,
}

impl Client {
    pub fn connect(path: &Path) -> io::Result<Client> {
        let stream = UnixStream::connect(path)?;
        Ok(Client { writer: stream.try_clone()?, reader: Some(BufReader::new(stream)) })
    }

    /// Connects, starting `program` (the `musicod` binary) when no daemon
    /// answers, and waits up to 3 s for it.
    pub fn connect_or_start(path: &Path, program: &Path) -> io::Result<Client> {
        if let Ok(c) = Client::connect(path) {
            return Ok(c);
        }
        std::process::Command::new(program)
            .arg("--socket")
            .arg(path)
            .stdin(std::process::Stdio::null())
            .spawn()?;
        let deadline = Instant::now() + Duration::from_secs(3);
        loop {
            match Client::connect(path) {
                Ok(c) => return Ok(c),
                Err(e) if Instant::now() >= deadline => return Err(e),
                Err(_) => thread::sleep(Duration::from_millis(50)),
            }
        }
    }

    pub fn send(&mut self, request: &Request) -> io::Result<()> {
        let mut bytes = serde_json::to_vec(request).map_err(io::Error::other)?;
        bytes.push(b'\n');
        self.writer.write_all(&bytes)
    }

    /// The daemon's events until it goes away. Taken once.
    pub fn events(&mut self) -> impl Iterator<Item = Event> + Send + 'static {
        let reader = self.reader.take().expect("events taken once");
        reader.lines().map_while(Result::ok).filter_map(|l| serde_json::from_str(&l).ok())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Status, backend::Clock};

    fn tracks() -> Vec<Track> {
        ["Maré Alta", "Janela Aberta", "Concreto e Flor"].iter().map(|t| Track::new(*t, *t, "Lívia Torres", Duration::from_secs(200))).collect()
    }

    #[test]
    fn two_clients_drive_and_see_one_player() {
        let dir = std::env::temp_dir().join(format!("musicod-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("musico.sock");
        let listener = bind(&path).unwrap();
        let server = thread::spawn(move || serve(listener, Clock::default, false, IDLE_EXIT, None));

        let mut a = Client::connect(&path).unwrap();
        let mut b = Client::connect(&path).unwrap();
        let mut seen = b.events();
        a.send(&Request::Command { command: Command::PlayQueue { tracks: tracks(), start: 0 } }).unwrap();
        a.send(&Request::Command { command: Command::Next }).unwrap();

        // b, which sent nothing, gets the queue and then the second track playing.
        let queue = seen.find_map(|e| match e {
            Event::Queue { tracks } if !tracks.is_empty() => Some(tracks),
            _ => None,
        });
        assert_eq!(queue.map(|q| q.len()), Some(3));
        let state = seen.find(|e| matches!(e, Event::State { state } if state.index == Some(1))).unwrap();
        let Event::State { state } = state else { unreachable!() };
        assert_eq!(state.title, "Janela Aberta");
        assert_eq!(state.status, Status::Playing);

        // A second daemon on the same socket is refused.
        assert!(bind(&path).is_err());

        // A client that sends and leaves at once is still heard.
        let mut quick = UnixStream::connect(&path).unwrap();
        quick.write_all(b"{\"type\":\"shutdown\"}\n").unwrap();
        drop(quick);
        let _ = a;
        server.join().unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn it_exits_with_its_last_client_even_while_playing() {
        let dir = std::env::temp_dir().join(format!("musicod-idle-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("musico.sock");
        let listener = bind(&path).unwrap();
        let server = thread::spawn(move || serve(listener, Clock::default, false, Duration::from_millis(300), None));
        // Started, it waits for its first client.
        thread::sleep(Duration::from_millis(800));
        assert!(!server.is_finished());

        // One client starts the music and leaves: the other keeps it running.
        let mut a = Client::connect(&path).unwrap();
        let b = Client::connect(&path).unwrap();
        a.send(&Request::Command { command: Command::PlayQueue { tracks: tracks(), start: 0 } }).unwrap();
        thread::sleep(Duration::from_millis(100));
        drop(a);
        thread::sleep(Duration::from_millis(800));
        assert!(!server.is_finished());

        // The last one leaves: it exits, playing or not.
        drop(b);
        let deadline = Instant::now() + Duration::from_secs(3);
        while !server.is_finished() && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(50));
        }
        assert!(server.is_finished());
        assert!(!path.exists());
    }

    #[test]
    fn a_client_that_stops_reading_is_dropped() {
        let (stuck, _peer) = UnixStream::pair().unwrap();
        stuck.set_write_timeout(Some(WRITE_TIMEOUT)).unwrap();
        let mut shared = Shared { clients: vec![stuck], ..Shared::default() };
        let state = State { title: "x".repeat(1000), ..State::default() };
        let started = Instant::now();
        // Enough to fill the socket's buffer many times over.
        for _ in 0..2000 {
            shared.broadcast(&Event::State { state: state.clone() });
            if shared.clients.is_empty() {
                break;
            }
        }
        assert!(shared.clients.is_empty());
        assert!(started.elapsed() < Duration::from_secs(2));
    }

    #[test]
    fn requests_are_json_lines() {
        let r = Request::Command { command: Command::Next };
        assert_eq!(serde_json::to_string(&r).unwrap(), r#"{"type":"command","command":"Next"}"#);
    }

    #[test]
    fn keeps_the_settings_between_runs() {
        let dir = std::env::temp_dir().join(format!("musicod-settings-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let sock = dir.join("m.sock");
        let file = dir.join("state/player.json");
        let run = |commands: Vec<Command>| {
            let listener = bind(&sock).unwrap();
            let f = file.clone();
            let server = thread::spawn(move || serve(listener, Clock::default, false, IDLE_EXIT, Some(f)));
            let mut client = Client::connect(&sock).unwrap();
            for command in commands {
                client.send(&Request::Command { command }).unwrap();
            }
            // The state the client ends with, once nothing changes for a while.
            let (tx, rx) = std::sync::mpsc::channel();
            let events = client.events();
            thread::spawn(move || {
                for e in events {
                    if let Event::State { state } = e {
                        let _ = tx.send(state);
                    }
                }
            });
            let mut last = None;
            while let Ok(state) = rx.recv_timeout(Duration::from_millis(300)) {
                last = Some(state);
            }
            client.send(&Request::Shutdown).unwrap();
            server.join().unwrap();
            last.unwrap()
        };
        let first = run(vec![Command::SetVolume(35), Command::SetMuted(true), Command::SetRepeat(Repeat::All)]);
        assert_eq!((first.volume, first.muted, first.repeat), (35, true, Repeat::All));
        let second = run(vec![]);
        assert_eq!((second.volume, second.muted, second.repeat), (35, true, Repeat::All));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
