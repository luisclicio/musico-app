use std::path::Path;

use tempfile::TempDir;

use super::*;
use crate::audio::wav::write as wav;

struct Fixture {
    music: TempDir,
    cache: TempDir,
    lib: Library,
}

/// A library over a temporary folder holding:
/// `Lívia Torres/Maré Alta.wav`, `Lívia Torres/Janela Aberta.wav` (with a
/// `cover.png` beside them) and `Singles/Café Frio.wav`.
fn fixture() -> Fixture {
    let music = TempDir::new().unwrap();
    let cache = TempDir::new().unwrap();
    let livia = music.path().join("Lívia Torres");
    let singles = music.path().join("Singles");
    std::fs::create_dir_all(&livia).unwrap();
    std::fs::create_dir_all(&singles).unwrap();
    wav(&livia.join("Maré Alta.wav"), 8_000, 1, 0.5);
    wav(&livia.join("Janela Aberta.wav"), 8_000, 1, 0.25);
    wav(&singles.join("Café Frio.wav"), 8_000, 1, 0.25);
    image::RgbImage::from_pixel(600, 600, image::Rgb([240, 160, 90])).save(livia.join("cover.png")).unwrap();
    let mut lib = Library::in_memory(&cache.path().join("covers")).unwrap();
    lib.add_folder(music.path()).unwrap();
    Fixture { music, cache, lib }
}

fn titles(tracks: &[LibraryTrack]) -> Vec<&str> {
    tracks.iter().map(|t| t.title.as_str()).collect()
}

fn id(lib: &Library, title: &str) -> TrackId {
    lib.tracks().unwrap().into_iter().find(|t| t.title == title).unwrap().id
}

#[test]
fn a_first_scan_adds_every_track_with_its_folder_cover() {
    let mut f = fixture();
    let report = f.lib.scan(|_, _| {}).unwrap();
    assert_eq!(report, ScanReport { added: 3, ..ScanReport::default() });
    let tracks = f.lib.tracks().unwrap();
    assert_eq!(titles(&tracks), ["Café Frio", "Janela Aberta", "Maré Alta"]);
    let mare = tracks.iter().find(|t| t.title == "Maré Alta").unwrap();
    let cover = mare.cover.as_ref().expect("the folder's cover.png");
    assert!(cover.starts_with(f.cache.path()));
    let thumb = image::open(cover).unwrap();
    assert_eq!((thumb.width(), thumb.height()), (covers::SIZE, covers::SIZE));
    assert!(tracks.iter().find(|t| t.title == "Café Frio").unwrap().cover.is_none());
    assert_eq!(f.lib.folders().unwrap()[0].tracks, 3);
}

#[test]
fn a_second_scan_reads_only_what_changed() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    assert_eq!(f.lib.scan(|_, _| {}).unwrap(), ScanReport::default());

    let livia = f.music.path().join("Lívia Torres");
    std::fs::remove_file(livia.join("Janela Aberta.wav")).unwrap();
    wav(&livia.join("Maré Alta.wav"), 8_000, 1, 1.0);
    wav(&livia.join("Domingo Lento.wav"), 8_000, 1, 0.25);
    std::fs::write(livia.join("broken.mp3"), b"not audio").unwrap();
    let report = f.lib.scan(|_, _| {}).unwrap();
    assert_eq!(report, ScanReport { added: 1, updated: 1, removed: 1, failed: 1 });
    let mare = f.lib.track(id(&f.lib, "Maré Alta")).unwrap().unwrap();
    assert_eq!(mare.duration, Duration::from_secs(1));
}

#[test]
fn search_ignores_case_and_accents_and_needs_every_word() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    assert_eq!(titles(&f.lib.search("MARE").unwrap()), ["Maré Alta"]);
    assert_eq!(titles(&f.lib.search("cafe frio").unwrap()), ["Café Frio"]);
    assert!(f.lib.search("cafe alta").unwrap().is_empty());
    assert!(f.lib.search("   ").unwrap().is_empty());
    assert!(f.lib.search("100%").unwrap().is_empty(), "LIKE's wildcards are literal");
}

#[test]
fn browsing_by_folder() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    let root = f.music.path();
    let subs = f.lib.subfolders(root).unwrap();
    assert_eq!(subs.iter().map(|s| (s.name.as_str(), s.tracks)).collect::<Vec<_>>(), [("Lívia Torres", 2), ("Singles", 1)]);
    assert!(f.lib.tracks_in(root).unwrap().is_empty());
    assert_eq!(titles(&f.lib.tracks_in(&root.join("Lívia Torres")).unwrap()), ["Janela Aberta", "Maré Alta"]);
}

#[test]
fn favorites_toggle_and_cannot_be_deleted() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    let mare = id(&f.lib, "Maré Alta");
    assert!(f.lib.toggle_favorite(mare).unwrap());
    assert!(f.lib.track(mare).unwrap().unwrap().favorite);
    let favorites = &f.lib.playlists().unwrap()[0];
    assert!(favorites.favorites);
    assert_eq!(favorites.tracks, 1);
    assert!(!f.lib.toggle_favorite(mare).unwrap());
    assert!(f.lib.delete_playlist(FAVORITES).is_err());
    assert!(f.lib.rename_playlist(FAVORITES, "Outra").is_err());
    f.lib.add_to_playlist(FAVORITES, &[mare, mare]).unwrap();
    assert_eq!(f.lib.playlist_tracks(FAVORITES).unwrap().len(), 1, "a favorite is there once");
}

#[test]
fn playlists_keep_their_order() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    let (mare, janela, cafe) = (id(&f.lib, "Maré Alta"), id(&f.lib, "Janela Aberta"), id(&f.lib, "Café Frio"));
    let p = f.lib.create_playlist("  Para estudar ").unwrap();
    assert!(f.lib.create_playlist(" ").is_err());
    f.lib.add_to_playlist(p, &[mare, janela, cafe]).unwrap();
    f.lib.move_in_playlist(p, 2, 0).unwrap();
    assert_eq!(titles(&f.lib.playlist_tracks(p).unwrap()), ["Café Frio", "Maré Alta", "Janela Aberta"]);
    f.lib.remove_from_playlist(p, 1).unwrap();
    assert_eq!(titles(&f.lib.playlist_tracks(p).unwrap()), ["Café Frio", "Janela Aberta"]);
    f.lib.rename_playlist(p, "Estudo").unwrap();
    let listed = f.lib.playlists().unwrap();
    assert_eq!(listed.iter().map(|p| p.name.as_str()).collect::<Vec<_>>(), ["Favoritas", "Estudo"]);
    assert_eq!(listed[1].duration, Duration::from_millis(500));
    f.lib.delete_playlist(p).unwrap();
    assert_eq!(f.lib.tracks().unwrap().len(), 3, "the tracks stay");
}

#[test]
fn a_deleted_file_leaves_its_playlists_without_gaps() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    let p = f.lib.create_playlist("P").unwrap();
    let ids: Vec<_> = ["Maré Alta", "Janela Aberta", "Café Frio"].iter().map(|t| id(&f.lib, t)).collect();
    f.lib.add_to_playlist(p, &ids).unwrap();
    std::fs::remove_file(f.music.path().join("Lívia Torres/Janela Aberta.wav")).unwrap();
    f.lib.scan(|_, _| {}).unwrap();
    assert_eq!(titles(&f.lib.playlist_tracks(p).unwrap()), ["Maré Alta", "Café Frio"]);
    f.lib.remove_from_playlist(p, 1).unwrap();
    assert_eq!(titles(&f.lib.playlist_tracks(p).unwrap()), ["Maré Alta"]);
}

#[test]
fn folders_cannot_nest_and_removing_one_forgets_its_tracks() {
    let mut f = fixture();
    let inner = f.music.path().join("Singles");
    assert!(f.lib.add_folder(&inner).is_err());
    assert!(f.lib.add_folder(Path::new("relative")).is_err());
    assert!(f.lib.add_folder(&f.music.path().join("missing")).is_err());
    f.lib.scan(|_, _| {}).unwrap();
    let cafe = id(&f.lib, "Café Frio");
    f.lib.toggle_favorite(cafe).unwrap();
    let folder = f.lib.folders().unwrap()[0].id;
    f.lib.remove_folder(folder).unwrap();
    assert!(f.lib.tracks().unwrap().is_empty());
    assert_eq!(f.lib.playlists().unwrap()[0].tracks, 0);
    assert!(f.music.path().join("Singles/Café Frio.wav").exists(), "files stay on disk");
}

#[test]
fn including_a_parent_takes_over_its_subfolders() {
    let music = TempDir::new().unwrap();
    let cache = TempDir::new().unwrap();
    let sub = music.path().join("a");
    std::fs::create_dir_all(&sub).unwrap();
    wav(&sub.join("x.wav"), 8_000, 1, 0.1);
    let mut lib = Library::in_memory(cache.path()).unwrap();
    lib.add_folder(&sub).unwrap();
    lib.scan(|_, _| {}).unwrap();
    let before = lib.tracks().unwrap()[0].id;
    lib.toggle_favorite(before).unwrap();
    lib.add_folder(music.path()).unwrap();
    assert_eq!(lib.folders().unwrap().len(), 1);
    assert_eq!(lib.scan(|_, _| {}).unwrap(), ScanReport::default(), "nothing is read again");
    assert!(lib.track(before).unwrap().unwrap().favorite, "the favorite survives");
}

#[test]
fn rescan_path_scans_only_its_folder() {
    let mut f = fixture();
    f.lib.scan(|_, _| {}).unwrap();
    wav(&f.music.path().join("Singles/Novo.wav"), 8_000, 1, 0.1);
    let report = f.lib.rescan_path(&f.music.path().join("Singles/Novo.wav")).unwrap();
    assert_eq!(report.added, 1);
    assert_eq!(f.lib.rescan_path(Path::new("/elsewhere")).unwrap(), ScanReport::default());
}

#[test]
fn the_library_survives_reopening() {
    let f = fixture();
    let db = f.cache.path().join("library.sqlite");
    {
        let mut lib = Library::open(&db, f.cache.path()).unwrap();
        lib.add_folder(f.music.path()).unwrap();
        lib.scan(|_, _| {}).unwrap();
        lib.create_playlist("Manhãs").unwrap();
    }
    let lib = Library::open(&db, f.cache.path()).unwrap();
    assert_eq!(lib.tracks().unwrap().len(), 3);
    assert_eq!(lib.playlists().unwrap().len(), 2, "one favorites, created once");
}

#[test]
fn the_watcher_reports_a_new_file() {
    let music = TempDir::new().unwrap();
    let (tx, rx) = std::sync::mpsc::channel();
    let mut watcher = watch::Watcher::new(tx).unwrap();
    watcher.set(&[music.path().to_owned()]);
    wav(&music.path().join("novo.wav"), 8_000, 1, 0.1);
    let changed = rx.recv_timeout(watch::SETTLE * 3).expect("a change");
    assert!(changed.starts_with(music.path()));
}

#[test]
fn an_unreadable_file_is_tried_again_only_once_it_changes() {
    let mut f = fixture();
    let broken = f.music.path().join("Singles/broken.mp3");
    std::fs::write(&broken, b"not audio").unwrap();
    assert_eq!(f.lib.scan(|_, _| {}).unwrap().failed, 1);
    assert_eq!(f.lib.scan(|_, _| {}).unwrap().failed, 1, "still counted, not read again");
    std::fs::remove_file(&broken).unwrap();
    wav(&broken.with_extension("wav"), 8_000, 1, 0.1);
    let report = f.lib.scan(|_, _| {}).unwrap();
    assert_eq!((report.failed, report.added), (0, 1));
    let left: i64 = f.lib.db.query_row("SELECT COUNT(*) FROM unreadable", [], |r| r.get(0)).unwrap();
    assert_eq!(left, 0);
}

#[test]
fn duplicates_are_the_same_song_and_keep_the_copy_with_a_cover() {
    let t = |id, title: &str, artist: &str, ms, cover: bool| LibraryTrack {
        id,
        path: format!("/m/{id}").into(),
        title: title.into(),
        artist: artist.into(),
        duration: Duration::from_millis(ms),
        favorite: false,
        cover: cover.then(|| PathBuf::from("/c.jpg")),
    };
    let tracks = vec![
        t(1, "Take You Down", "ILLENIUM", 221_000, false),
        t(2, "take you down", "Illenium", 221_400, true),
        t(3, "Take You Down", "ILLENIUM", 300_000, false),
        t(4, "Maré", "", 100_000, false),
        t(5, "Mare", "", 100_900, false),
    ];
    let ids: Vec<_> = without_duplicates(tracks).iter().map(|t| t.id).collect();
    assert_eq!(ids, [2, 3, 4], "2 has the cover; 3 is another length; 5 copies 4");
}

#[test]
fn a_cover_gives_its_main_hue_and_a_gray_one_none() {
    let dir = tempfile::tempdir().unwrap();
    let orange = dir.path().join("o.png");
    let mut img = image::RgbImage::from_pixel(40, 40, image::Rgb([240, 165, 90]));
    for x in 0..8 {
        for y in 0..40 {
            img.put_pixel(x, y, image::Rgb([60, 90, 200]));
        }
    }
    img.save(&orange).unwrap();
    let (hue, sat) = accent(&orange).unwrap();
    assert!((20.0..40.0).contains(&hue), "orange, got {hue}");
    assert!(sat > 0.5);
    let gray = dir.path().join("g.png");
    image::RgbImage::from_pixel(40, 40, image::Rgb([120, 122, 125])).save(&gray).unwrap();
    assert_eq!(accent(&gray), None);
}
