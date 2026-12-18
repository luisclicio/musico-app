//! Lists what the scanner finds in a folder: `cargo run -p musico-core --example scan -- <dir>`.

fn main() {
    let dir = std::env::args().nth(1).expect("a folder");
    let start = std::time::Instant::now();
    let tracks = musico_core::audio::scan(std::path::Path::new(&dir));
    for t in tracks.iter().take(5) {
        println!("{} — {} ({:.0} s)", t.title, t.artist, t.duration.as_secs_f64());
    }
    println!("{} tracks in {:.1?}", tracks.len(), start.elapsed());
}
