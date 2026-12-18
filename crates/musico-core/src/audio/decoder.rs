//! Reading audio files with symphonia: their tags and length ([`probe`]) and
//! their samples as interleaved stereo `f32` ([`Decoder`]).

use std::{fs::File, path::Path, sync::OnceLock, time::Duration};

use symphonia::core::{
    codecs::{
        audio::{AudioDecoder, AudioDecoderOptions},
        registry::CodecRegistry,
    },
    errors::Error as SymError,
    formats::{FormatOptions, FormatReader, SeekMode, SeekTo, TrackType, probe::Hint},
    io::MediaSourceStream,
    meta::{MetadataOptions, StandardTag, StandardVisualKey},
    units::Time,
};

use crate::playback::Track;

/// Symphonia's codecs plus Opus (libopus), which symphonia lacks.
fn codecs() -> &'static CodecRegistry {
    static CODECS: OnceLock<CodecRegistry> = OnceLock::new();
    CODECS.get_or_init(|| {
        let mut registry = CodecRegistry::new();
        symphonia::default::register_enabled_codecs(&mut registry);
        registry.register_audio_decoder::<symphonia_adapter_libopus::OpusDecoder>();
        registry
    })
}

/// Every decoded frame has two samples.
pub const CHANNELS: usize = 2;

fn open(path: &Path) -> Result<Box<dyn FormatReader>, String> {
    let file = File::open(path).map_err(|e| format!("{}: {e}", path.display()))?;
    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    symphonia::default::get_probe()
        .probe(&hint, mss, FormatOptions::default(), MetadataOptions::default())
        .map_err(|e| format!("{}: {e}", path.display()))
}

/// The track a file holds: its tags (the file name when it has no title) and length.
pub fn probe(path: &Path) -> Result<Track, String> {
    probe_with_cover(path).map(|(t, _)| t)
}

/// [`probe`], plus the picture embedded in the file (its front cover when it
/// names one).
pub fn probe_with_cover(path: &Path) -> Result<(Track, Option<Box<[u8]>>), String> {
    let mut format = open(path)?;
    let mut title = None;
    let mut artist = None;
    let mut cover = None;
    if let Some(rev) = format.metadata().skip_to_latest() {
        for tag in &rev.media.tags {
            match &tag.std {
                Some(StandardTag::TrackTitle(s)) => title = Some(s.to_string()),
                Some(StandardTag::Artist(s)) => artist = Some(s.to_string()),
                _ => {}
            }
        }
        let front = rev.media.visuals.iter().find(|v| v.usage == Some(StandardVisualKey::FrontCover));
        cover = front.or(rev.media.visuals.first()).map(|v| v.data.clone());
    }
    let track = format.default_track(TrackType::Audio).ok_or_else(|| format!("{}: no audio", path.display()))?;
    // A codec with no decoder here is refused now, not mid-queue.
    let params = track.codec_params.as_ref().and_then(|p| p.audio()).ok_or_else(|| format!("{}: unknown codec", path.display()))?;
    codecs()
        .make_audio_decoder(params, &AudioDecoderOptions::default())
        .map_err(|e| format!("{}: {e}", path.display()))?;
    let duration = match (track.time_base, track.duration) {
        (Some(tb), Some(d)) => tb.calc_duration(d).map(|t| Duration::from_secs_f64(t.as_secs_f64().max(0.0))),
        _ => None,
    }
    .unwrap_or_default();
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    let track = Track { path: path.to_owned(), title: title.filter(|t| !t.trim().is_empty()).unwrap_or(stem), artist: artist.unwrap_or_default(), duration, cover: None };
    Ok((track, cover))
}

/// What a file says about itself, for a details view: the tags the
/// library does not keep and the stream's format. A value the file does not
/// state is empty or 0.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Details {
    pub album: String,
    pub year: String,
    pub genre: String,
    /// The container, from the extension: `MP3`, `FLAC`, `OPUS`…
    pub format: String,
    pub sample_rate: u32,
    pub channels: u32,
    /// Bits per sample, for lossless formats.
    pub bits: u32,
    /// The file's average bitrate, in kbit/s.
    pub bitrate: u32,
    /// In bytes.
    pub size: u64,
}

/// [`Details`] of the file at `path`.
pub fn details(path: &Path) -> Result<Details, String> {
    let mut format = open(path)?;
    let mut d = Details {
        format: path.extension().map(|e| e.to_string_lossy().to_uppercase()).unwrap_or_default(),
        size: std::fs::metadata(path).map(|m| m.len()).unwrap_or(0),
        ..Details::default()
    };
    if let Some(rev) = format.metadata().skip_to_latest() {
        for tag in &rev.media.tags {
            match &tag.std {
                Some(StandardTag::Album(s)) => d.album = s.to_string(),
                Some(StandardTag::Genre(s)) => d.genre = s.to_string(),
                Some(StandardTag::RecordingYear(y) | StandardTag::ReleaseYear(y)) if d.year.is_empty() => d.year = y.to_string(),
                // A date's year: its first four characters.
                Some(StandardTag::RecordingDate(s) | StandardTag::ReleaseDate(s)) if d.year.is_empty() => {
                    d.year = s.chars().take(4).collect()
                }
                _ => {}
            }
        }
    }
    let track = format.default_track(TrackType::Audio).ok_or_else(|| format!("{}: no audio", path.display()))?;
    if let Some(p) = track.codec_params.as_ref().and_then(|p| p.audio()) {
        d.sample_rate = p.sample_rate.unwrap_or(0);
        d.channels = p.channels.as_ref().map(|c| c.count() as u32).unwrap_or(0);
        d.bits = p.bits_per_sample.unwrap_or(0);
    }
    let secs = match (track.time_base, track.duration) {
        (Some(tb), Some(n)) => tb.calc_duration(n).map(|t| t.as_secs_f64()).unwrap_or(0.0),
        _ => 0.0,
    };
    if secs > 0.0 {
        d.bitrate = (d.size as f64 * 8.0 / secs / 1000.0).round() as u32;
    }
    Ok(d)
}

/// A file being decoded.
pub struct Decoder {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn AudioDecoder>,
    track_id: u32,
    rate: u32,
    buf: Vec<f32>,
    /// Frames to drop after a seek that landed before its target.
    skip: u64,
}

impl Decoder {
    /// Opens `path` and moves to `start`.
    pub fn open(path: &Path, start: Duration) -> Result<Self, String> {
        let format = open(path)?;
        let track = format.default_track(TrackType::Audio).ok_or_else(|| format!("{}: no audio", path.display()))?;
        let params = track
            .codec_params
            .as_ref()
            .and_then(|p| p.audio())
            .ok_or_else(|| format!("{}: unknown codec", path.display()))?
            .clone();
        let rate = params.sample_rate.ok_or_else(|| format!("{}: unknown sample rate", path.display()))?;
        let track_id = track.id;
        let decoder = codecs()
            .make_audio_decoder(&params, &AudioDecoderOptions::default())
            .map_err(|e| format!("{}: {e}", path.display()))?;
        let mut this = Self { format, decoder, track_id, rate, buf: Vec::new(), skip: 0 };
        if !start.is_zero() {
            let time = Time::try_from_secs_f64(start.as_secs_f64()).unwrap_or(Time::ZERO);
            // A file that cannot seek plays from the start.
            if let Ok(seeked) = this.format.seek(SeekMode::Accurate, SeekTo::Time { time, track_id: Some(track_id) }) {
                this.decoder.reset();
                // Packets start before the target; drop the frames up to it.
                this.skip = (seeked.required_ts.get() - seeked.actual_ts.get()).max(0) as u64;
            }
        }
        Ok(this)
    }

    /// Frames per second.
    pub fn rate(&self) -> u32 {
        self.rate
    }

    /// The next decoded samples, interleaved stereo; `None` at the end.
    pub fn next_chunk(&mut self) -> Result<Option<&[f32]>, String> {
        loop {
            let packet = match self.format.next_packet() {
                Ok(Some(p)) => p,
                Ok(None) => return Ok(None),
                Err(SymError::IoError(e)) if e.kind() == std::io::ErrorKind::UnexpectedEof => return Ok(None),
                Err(e) => return Err(e.to_string()),
            };
            if packet.track_id != self.track_id {
                continue;
            }
            let audio = match self.decoder.decode(&packet) {
                Ok(a) => a,
                // A damaged packet is skipped, as players do.
                Err(SymError::DecodeError(_)) => continue,
                Err(e) => return Err(e.to_string()),
            };
            let channels = audio.spec().channels().count().max(1);
            let mut raw = vec![0f32; audio.samples_interleaved()];
            audio.copy_to_slice_interleaved(&mut raw);
            self.buf.clear();
            let drop = (self.skip as usize).min(raw.len() / channels);
            self.skip -= drop as u64;
            for frame in raw.chunks_exact(channels).skip(drop) {
                let (l, r) = if channels == 1 { (frame[0], frame[0]) } else { (frame[0], frame[1]) };
                self.buf.push(l);
                self.buf.push(r);
            }
            if self.buf.is_empty() {
                continue;
            }
            return Ok(Some(&self.buf));
        }
    }
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use super::super::wav::write as wav;

    fn dir() -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("musico-test-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn probe_reads_length_and_falls_back_to_the_file_name() {
        let path = dir().join("Maré Alta.wav");
        wav(&path, 44_100, 2, 1.5);
        let t = probe(&path).unwrap();
        assert_eq!(t.title, "Maré Alta");
        assert!((t.duration.as_secs_f64() - 1.5).abs() < 0.01, "{:?}", t.duration);
    }

    #[test]
    fn mono_is_decoded_as_stereo_and_every_frame_comes_out() {
        let path = dir().join("mono.wav");
        wav(&path, 22_050, 1, 0.5);
        let mut d = Decoder::open(&path, Duration::ZERO).unwrap();
        assert_eq!(d.rate(), 22_050);
        let mut samples = 0;
        while let Some(chunk) = d.next_chunk().unwrap() {
            samples += chunk.len();
        }
        assert_eq!(samples, 11_025 * CHANNELS);
    }

    #[test]
    fn opening_at_a_time_skips_what_comes_before() {
        let path = dir().join("seek.wav");
        wav(&path, 8_000, 2, 2.0);
        let mut d = Decoder::open(&path, Duration::from_secs(1)).unwrap();
        let mut samples = 0;
        while let Some(chunk) = d.next_chunk().unwrap() {
            samples += chunk.len();
        }
        let secs = samples as f64 / CHANNELS as f64 / 8_000.0;
        assert!((secs - 1.0).abs() < 0.1, "{secs} s left");
    }

    #[test]
    fn a_missing_file_is_an_error() {
        assert!(Decoder::open(Path::new("/nonexistent.flac"), Duration::ZERO).is_err());
    }

    #[test]
    fn details_tell_the_stream_format_and_size() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("tone.wav");
        wav(&path, 44_100, 2, 1.0);
        let d = details(&path).unwrap();
        assert_eq!((d.format.as_str(), d.sample_rate, d.channels, d.bits), ("WAV", 44_100, 2, 16));
        assert_eq!(d.size, std::fs::metadata(&path).unwrap().len());
        // 44.1 kHz × 2 channels × 16 bits ≈ 1411 kbit/s.
        assert!((1405..=1420).contains(&d.bitrate), "{}", d.bitrate);
    }
}
