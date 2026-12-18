//! Scans a folder into a library in a temporary place and prints a summary:
//! `cargo run -p musico-core --release --example library -- <dir>`.

use std::{path::Path, time::Instant};

use musico_core::library::Library;

fn main() {
    let dir = std::env::args().nth(1).expect("a folder");
    let tmp = std::env::temp_dir().join(format!("musico-library-{}", std::process::id()));
    let mut lib = Library::open(&tmp.join("library.sqlite"), &tmp.join("covers")).unwrap();
    lib.add_folder(Path::new(&dir)).unwrap();
    for pass in ["first", "second"] {
        let start = Instant::now();
        let report = lib.scan(|_, _| {}).unwrap();
        println!("{pass} scan: {report:?} in {:.2?}", start.elapsed());
    }
    let tracks = lib.tracks().unwrap();
    let covered = tracks.iter().filter(|t| t.cover.is_some()).count();
    let thumbs = std::fs::read_dir(tmp.join("covers")).map(|d| d.count()).unwrap_or(0);
    println!("{} tracks, {covered} with a cover, {thumbs} thumbnails", tracks.len());
    let start = Instant::now();
    let found = lib.search("santana").unwrap();
    println!("search \"santana\": {} in {:.2?}", found.len(), start.elapsed());
    std::fs::remove_dir_all(&tmp).unwrap();
}
