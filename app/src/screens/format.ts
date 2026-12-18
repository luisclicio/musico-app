// How times and counts read on screen.

/** `m:ss`. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A length in minutes, or hours and minutes. */
export function total(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** "1 faixa", "12 faixas". */
export function count(n: number): string {
  return `${n} ${n === 1 ? "faixa" : "faixas"}`;
}
