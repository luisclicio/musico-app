//! Real audio: decoding with symphonia and output with cpal.

pub mod decoder;
pub mod output;
pub mod scan;
#[cfg(test)]
mod wav;

pub use decoder::{Decoder, probe};
pub use output::Output;
pub use scan::scan;
