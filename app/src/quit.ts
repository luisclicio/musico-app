// Quitting Musico. musicod exits with its last client, and the music with it;
// with another client open (the terminal, the window) it plays on.
import { Application } from "nsh/desktop";
import type { Player } from "musico-nshm";
import { update } from "./updates";

export function quit(player: Player) {
  // An update installs as the app quits: musicod goes too, so the next start
  // runs the new one.
  if (update().kind === "waiting") player.retireDaemon(true);
  Application.quit();
}
