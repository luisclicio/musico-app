// The app's logo: its mark (the monogram) on the accent, and the name as
// outlines of the Figtree the app ships (.ui-studio/wordmark.py). Both
// are SVGs tinted from theme tokens, so they follow the cover's colour.
import { Image, token, View } from "nsh";
import mark from "./brand/mark.svg";
import wordmark from "./brand/wordmark.svg";

/** The wordmark's width over its height. */
const RATIO = 3099 / 738;

/** The mark on its accent tile; with `name`, the wordmark beside it. */
export function Brand(props: { name?: boolean }) {
  return (
    <View class="flex-row items-center gap-2.5" accessibilityLabel="Musico" role="image">
      <View class="size-7 items-center justify-center rounded-(--radius-sm) bg-primary">
        <Image src={mark} accessibilityElementsHidden style={{ width: 16, height: 16, tintColor: token("primary-foreground") as string }} />
      </View>
      {props.name ? (
        <Image
          src={wordmark}
          accessibilityElementsHidden
          style={{ width: Math.round(17 * RATIO), height: 17, tintColor: token("sidebar-foreground") as string }}
        />
      ) : null}
    </View>
  );
}
