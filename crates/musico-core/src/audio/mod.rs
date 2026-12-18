//! Real audio: decoding with symphonia and output with cpal.

pub mod decoder;
pub mod output;
pub mod scan;
#[cfg(test)]
pub(crate) mod wav;

pub use decoder::{Decoder, Details, details, probe, probe_with_cover};
pub use output::Output;
pub use scan::{audio_files, is_audio, scan};
