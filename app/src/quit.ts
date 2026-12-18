// Quitting Musico stops its music, also when musicod plays it and would
// outlive the app.
import { Application } from "nsh/desktop";
import type { Player } from "musico-nshm";

export function quit(player: Player) {
  if (player.shared) player.pause();
  Application.quit();
}
