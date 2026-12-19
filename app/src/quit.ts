// Quitting Musico stops its music, also when musicod plays it and would
// outlive the app.
import { Application } from "nsh/desktop";
import type { Player } from "musico-nshm";
import { update } from "./updates";

export function quit(player: Player) {
  if (player.shared) player.pause();
  // An update installs as the app quits: musicod goes too, so the next start
  // runs the new one.
  if (update().kind === "waiting") player.retireDaemon(true);
  Application.quit();
}
