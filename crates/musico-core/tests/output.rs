//! The real sound card, silenced: ignored by default because it needs an
//! audio device. Run with `cargo test -p musico-core -- --ignored`.

use std::{sync::mpsc, time::Duration};

use musico_core::{Command, Engine, Status, audio, backend::AnyBackend};

#[path = "../src/audio/wav.rs"]
mod wav;

#[test]
#[ignore = "needs an audio output device"]
fn plays_two_files_back_to_back_through_the_sound_card() {
    let dir = std::env::temp_dir().join(format!("musico-output-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    wav::write(&dir.join("1 first.wav"), 44_100, 2, 0.6);
    wav::write(&dir.join("2 second.wav"), 44_100, 2, 0.6);
    let tracks = audio::scan(&dir);
    assert_eq!(tracks.len(), 2);

    let (tx, rx) = mpsc::channel();
    let engine = Engine::spawn(Vec::new(), Duration::from_millis(20), || AnyBackend::Output(audio::Output::default()), move |s| {
        let _ = tx.send(s.clone());
    });
    engine.send(musico_core::Command::SetMuted(true));
    engine.send(Command::PlayQueue { tracks, start: 0 });
    let mut seen = Vec::new();
    for s in rx.iter().skip(1) {
        assert_eq!(s.error, None);
        if s.status == Status::Stopped {
            break;
        }
        if seen.last() != Some(&s.title) {
            seen.push(s.title.clone());
        }
    }
    assert_eq!(seen, ["1 first", "2 second"]);
}
