//! Lists the audio files of a folder that cannot be read, and why:
//! `cargo run -p musico-core --example unreadable -- <dir>`.

fn main() {
    let dir = std::env::args().nth(1).expect("a folder");
    for file in musico_core::audio::audio_files(std::path::Path::new(&dir)) {
        if let Err(e) = musico_core::audio::probe(&file) {
            println!("{e}");
        }
    }
}
