//! MPRIS on the session bus (`org.mpris.MediaPlayer2.musico`): the desktop's
//! media keys, Plasma's and GNOME's media controls and `playerctl` see what
//! plays and drive the engine.
//!
//! zbus is async and `mpris_server::Player` is not `Send`, so it lives on a
//! thread of its own, under zbus's `block_on`. The engine's sink pushes each
//! state into a channel that thread drains; commands go back through a
//! [`Remote`]. Volume is the app's (it keeps the level and the mute), so it is
//! not offered here.

use std::{thread, time::Duration};

use async_channel::{Receiver, Sender};
use mpris_server::{LoopStatus, Metadata, PlaybackStatus, Player, Time, TrackId};

use crate::{Command, Remote, Repeat, State, Status};

/// Feeds the MPRIS thread the engine's states. Dropping it ends the thread.
pub struct Mpris {
    states: Sender<State>,
}

impl Mpris {
    /// Starts the thread; without a session bus it logs and does nothing.
    pub fn spawn(remote: Remote) -> Mpris {
        let (states, inbox) = async_channel::unbounded();
        let spawned = thread::Builder::new()
            .name("musico-mpris".into())
            .spawn(move || mpris_server::zbus::block_on(serve(remote, inbox)));
        if let Err(e) = spawned {
            crate::log!("MPRIS thread: {e}");
        }
        Mpris { states }
    }

    /// The engine's latest state.
    pub fn update(&self, state: &State) {
        let _ = self.states.try_send(state.clone());
    }
}

async fn serve(remote: Remote, inbox: Receiver<State>) {
    let built = Player::builder("musico")
        .identity("Musico")
        .desktop_entry("dev.musico.app")
        .can_play(true)
        .can_pause(true)
        .can_go_next(true)
        .can_go_previous(true)
        .can_seek(true)
        .can_control(true)
        .build()
        .await;
    let player = match built {
        Ok(p) => p,
        Err(e) => return crate::log!("MPRIS unavailable: {e}"),
    };

    let r = remote.clone();
    player.connect_play_pause(move |_| r.send(Command::Toggle));
    let r = remote.clone();
    player.connect_play(move |_| r.send(Command::Play));
    let r = remote.clone();
    player.connect_pause(move |_| r.send(Command::Pause));
    let r = remote.clone();
    player.connect_stop(move |_| r.send(Command::Pause));
    let r = remote.clone();
    player.connect_next(move |_| {
        crate::log!("MPRIS: next");
        r.send(Command::Next)
    });
    let r = remote.clone();
    player.connect_previous(move |_| {
        crate::log!("MPRIS: previous");
        r.send(Command::Previous)
    });
    let r = remote.clone();
    player.connect_seek(move |p, offset| {
        let to = (p.position().as_micros() + offset.as_micros()).max(0);
        r.send(Command::Seek(Duration::from_micros(to as u64)));
    });
    let r = remote.clone();
    player.connect_set_position(move |_, _, at| r.send(Command::Seek(Duration::from_micros(at.as_micros().max(0) as u64))));
    let r = remote.clone();
    player.connect_set_shuffle(move |_, on| r.send(Command::SetShuffle(on)));
    let r = remote.clone();
    player.connect_set_loop_status(move |_, status| {
        r.send(Command::SetRepeat(match status {
            LoopStatus::None => Repeat::Off,
            LoopStatus::Track => Repeat::One,
            LoopStatus::Playlist => Repeat::All,
        }))
    });

    let updates = async {
        let mut last: Option<State> = None;
        while let Ok(mut state) = inbox.recv().await {
            // Only the newest state counts.
            while let Ok(newer) = inbox.try_recv() {
                state = newer;
            }
            publish(&player, last.as_ref(), &state).await;
            last = Some(state);
        }
    };
    futures_lite::future::or(player.run(), updates).await;
}

fn micros(d: Duration) -> Time {
    Time::from_micros(d.as_micros() as i64)
}

async fn publish(player: &Player, last: Option<&State>, s: &State) {
    let changed = |f: fn(&State) -> bool| last.is_none_or(|l| f(l) != f(s));
    if last.is_none_or(|l| l.status != s.status) {
        let status = match s.status {
            Status::Playing => PlaybackStatus::Playing,
            Status::Paused => PlaybackStatus::Paused,
            _ => PlaybackStatus::Stopped,
        };
        let _ = player.set_playback_status(status).await;
    }
    if last.is_none_or(|l| l.path != s.path || l.title != s.title || l.duration != s.duration || l.cover != s.cover) {
        let mut meta = Metadata::builder()
            .trackid(track_id(s))
            .title(s.title.clone())
            .length(micros(s.duration));
        if !s.artist.is_empty() {
            meta = meta.artist([s.artist.clone()]);
        }
        if let Some(cover) = &s.cover {
            meta = meta.art_url(format!("file://{}", cover.display()));
        }
        let _ = player.set_metadata(meta.build()).await;
    }
    if changed(|s| s.shuffle) {
        let _ = player.set_shuffle(s.shuffle).await;
    }
    if last.is_none_or(|l| l.repeat != s.repeat) {
        let status = match s.repeat {
            Repeat::Off => LoopStatus::None,
            Repeat::One => LoopStatus::Track,
            Repeat::All => LoopStatus::Playlist,
        };
        let _ = player.set_loop_status(status).await;
    }
    if last.is_none_or(|l| l.index.is_some() != s.index.is_some()) {
        let _ = player.set_can_go_next(s.index.is_some()).await;
        let _ = player.set_can_go_previous(s.index.is_some()).await;
    }
    // The position is read when asked for; a jump (a seek, a new track) is
    // signalled, so clients don't have to poll.
    player.set_position(micros(s.position));
    if let Some(l) = last {
        let expected = l.position + Duration::from_millis(1500);
        if l.path != s.path || s.position + Duration::from_millis(500) < l.position || s.position > expected {
            let _ = player.seeked(micros(s.position)).await;
        }
    }
}

fn track_id(s: &State) -> TrackId {
    match s.index {
        Some(i) => TrackId::try_from(format!("/dev/musico/track/{i}")).unwrap_or(TrackId::NO_TRACK),
        None => TrackId::NO_TRACK,
    }
}
