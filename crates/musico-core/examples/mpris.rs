//! A silent player on MPRIS, to try the media keys or `playerctl -p musico`:
//! `cargo run -p musico-core --example mpris`. It plays a sample queue on a
//! clock (no sound) and prints each state; Ctrl+C ends it.
use std::{
    sync::{Arc, OnceLock},
    thread,
    time::Duration,
};

use musico_core::{Command, Engine, Track, backend::Clock, mpris::Mpris};

fn main() {
    let t = |title: &str, artist: &str, secs| Track::new(title, title, artist, Duration::from_secs(secs));
    // `MUSICO_COVER=/some/image.png` gives every track that cover.
    let cover = std::env::var_os("MUSICO_COVER").map(Into::into);
    let queue = [t("Maré Alta", "Lívia Torres", 238), t("Janela Aberta", "Lívia Torres", 252), t("Concreto e Flor", "Os Paralelos", 201)]
        .map(|tr| tr.with_cover(cover.clone()))
        .to_vec();
    let bus: Arc<OnceLock<Mpris>> = Arc::default();
    let sink_bus = bus.clone();
    let engine = Engine::spawn(queue, Duration::from_millis(250), Clock::default, move |s| {
        println!("{:?} {:?} {} {:.1}s", s.status, s.index, s.title, s.position.as_secs_f32());
        if let Some(m) = sink_bus.get() {
            m.update(s);
        }
    });
    let _ = bus.set(Mpris::spawn(engine.remote()));
    engine.send(Command::Play);
    loop {
        thread::sleep(Duration::from_secs(3600));
    }
}
