//! Musico's engine, with no UI and no nsh dependency: the player's rules
//! ([`playback`]), the thread that runs them ([`engine`]) and the audio
//! backends ([`backend::Clock`] for tests, [`audio::Output`] for the sound card).

pub mod audio;
pub mod backend;
#[cfg(unix)]
pub mod daemon;
pub mod engine;
pub mod library;
pub mod log;
#[cfg(target_os = "linux")]
pub mod mpris;
pub mod playback;

pub use backend::Backend;
pub use engine::{Engine, Remote};
pub use playback::{Command, Repeat, State, Status, Track};
