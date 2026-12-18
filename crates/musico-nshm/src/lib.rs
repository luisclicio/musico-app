//! The bridge from musico-core to the TSX app, imported from `musico-nshm`.
//!
//! JS callbacks may only be called on nsh's engine thread. Work that happens
//! elsewhere (the audio engine's thread, the folder watcher) sends what it
//! has into a tokio channel, and an async member (`listen()`), a task on the
//! engine thread, receives it and `post`s it to the TSX listeners.

mod library;
mod player;

pub use library::{CoverAccent, Library, LibraryChange, LibraryFolder, LibraryPlaylist, LibrarySubfolder, LibraryTrack, ScanReport, TrackDetails};
pub use player::{Player, PlayerState, PlayerStatus, QueueTrack, RepeatMode};

use nsh_core::prelude::*;

#[native_module("musico-nshm")]
fn native(registry: &mut Registry) {
    registry.class::<Player>().class::<Library>();
}
