// The playing cover as a light behind a surface: enlarged and blurred. Linux
// draws no backdrop blur, so this blurs the cover itself (`filter`), under a
// scrim in the surface's own colour that keeps the text on top legible.
import { computed, Image, reduceMotion, View, windowSize } from "nsh";
import { duration } from "./motion";

/**
 * `page`: the whole surface, the cover filling it (the now-playing page).
 * `glow`: a soft light from the cover at the start edge (the player bar).
 * Without a cover the light is the theme's accent, so the effect is always there.
 */
export function Ambient(props: { path?: string; variant: "page" | "glow"; scrim: "stage" | "player" }) {
  // The image is made again (and fades in again) only when the path changes.
  const path = computed(() => props.path);
  const page = () => props.variant === "page";
  const light = () => {
    if (!page()) return { position: "absolute" as const, left: -60, top: -90, width: 260, height: 260, filter: "blur(60px)", opacity: 0.35 };
    const { width, height } = windowSize();
    const side = Math.max(width, height) * 0.9;
    return { position: "absolute" as const, left: -side * 0.2, top: -side * 0.25, width: side, height: side, filter: "blur(90px)", opacity: 0.8 };
  };
  return (
    <View class="absolute inset-0 overflow-hidden" style={{ pointerEvents: "none" }} accessibilityElementsHidden>
      {path() ? (
        <Image
          src={`file://${path()}`}
          fadeDuration={reduceMotion() ? 0 : duration.slow}
          style={{ ...light(), objectFit: "cover", borderRadius: 9999 }}
        />
      ) : (
        <View class="bg-primary" style={{ ...light(), borderRadius: 9999 }} />
      )}
      {page() ? <View class={`absolute inset-0 ${props.scrim === "stage" ? "bg-stage" : "bg-player"}`} style={{ opacity: 0.7 }} /> : null}
    </View>
  );
}
