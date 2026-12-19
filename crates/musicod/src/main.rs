//! `musicod`: Musico's player as a service. Clients (the window, the
//! terminal) start it on demand and talk to it over a Unix socket; see
//! `musico_core::daemon` for the protocol.
//!
//! `musicod [--socket PATH] [--silent]`: `--silent` plays on a clock instead
//! of the sound card (tests, trying the protocol). It exits after 5 minutes
//! with no client and nothing playing.

use std::{path::PathBuf, process::ExitCode};

use musico_core::{
    audio,
    backend::{AnyBackend, Clock},
    daemon,
};

fn main() -> ExitCode {
    let mut socket = daemon::socket_path();
    let mut silent = false;
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--socket" => match args.next() {
                Some(p) => socket = PathBuf::from(p),
                None => return usage(),
            },
            "--silent" => silent = true,
            _ => return usage(),
        }
    }
    let listener = match daemon::bind(&socket) {
        Ok(l) => l,
        Err(e) => {
            eprintln!("musicod: {}: {e}", socket.display());
            return ExitCode::FAILURE;
        }
    };
    daemon::serve(
        listener,
        move || if silent { AnyBackend::Clock(Clock::default()) } else { AnyBackend::Output(audio::Output::default()) },
        true,
        daemon::IDLE_EXIT,
        daemon::settings_path(),
    );
    ExitCode::SUCCESS
}

fn usage() -> ExitCode {
    eprintln!("usage: musicod [--socket PATH] [--silent]");
    ExitCode::from(2)
}
