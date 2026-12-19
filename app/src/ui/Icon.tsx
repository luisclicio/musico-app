// The app's one icon family: Lucide (ISC, see icons/LICENSE), drawn from SVG
// and tinted from a theme token. Never a text character or an emoji.
import { Image, token, type Tokens } from "nsh";
import check from "./icons/check.svg";
import chevronDown from "./icons/chevron-down.svg";
import chevronLeft from "./icons/chevron-left.svg";
import chevronRight from "./icons/chevron-right.svg";
import disc3 from "./icons/disc-3.svg";
import download from "./icons/download.svg";
import ellipsis from "./icons/ellipsis.svg";
import folder from "./icons/folder.svg";
import folderOpen from "./icons/folder-open.svg";
import folderPlus from "./icons/folder-plus.svg";
import heart from "./icons/heart.svg";
import heartFilled from "./icons/heart-filled.svg";
import listEnd from "./icons/list-end.svg";
import listMusic from "./icons/list-music.svg";
import listOrdered from "./icons/list-ordered.svg";
import listPlus from "./icons/list-plus.svg";
import loaderCircle from "./icons/loader-circle.svg";
import music from "./icons/music.svg";
import pause from "./icons/pause.svg";
import pauseFilled from "./icons/pause-filled.svg";
import pencil from "./icons/pencil.svg";
import play from "./icons/play.svg";
import playFilled from "./icons/play-filled.svg";
import plus from "./icons/plus.svg";
import refreshCw from "./icons/refresh-cw.svg";
import repeat from "./icons/repeat.svg";
import repeat1 from "./icons/repeat-1.svg";
import search from "./icons/search.svg";
import settings from "./icons/settings.svg";
import shuffle from "./icons/shuffle.svg";
import skipBack from "./icons/skip-back.svg";
import skipForward from "./icons/skip-forward.svg";
import trash2 from "./icons/trash-2.svg";
import volume1 from "./icons/volume-1.svg";
import volume2 from "./icons/volume-2.svg";
import volumeX from "./icons/volume-x.svg";
import x from "./icons/x.svg";
import minus from "./icons/minus.svg";
import square from "./icons/square.svg";
import copy from "./icons/copy.svg";
import info from "./icons/info.svg";
import monitor from "./icons/monitor.svg";
import moon from "./icons/moon.svg";
import sun from "./icons/sun.svg";
import gripVertical from "./icons/grip-vertical.svg";
import listStart from "./icons/list-start.svg";
import chevronUp from "./icons/chevron-up.svg";
import maximize2 from "./icons/maximize-2.svg";

const icons = {
  "check": check,
  "chevron-down": chevronDown,
  "chevron-left": chevronLeft,
  "chevron-right": chevronRight,
  "disc-3": disc3,
  "ellipsis": ellipsis,
  "folder": folder,
  "folder-open": folderOpen,
  "folder-plus": folderPlus,
  "heart": heart,
  "heart-filled": heartFilled,
  "list-end": listEnd,
  "list-music": listMusic,
  "list-ordered": listOrdered,
  "list-plus": listPlus,
  "loader-circle": loaderCircle,
  "music": music,
  "pause": pause,
  "pause-filled": pauseFilled,
  "pencil": pencil,
  "play": play,
  "play-filled": playFilled,
  "plus": plus,
  "refresh-cw": refreshCw,
  download,
  "repeat": repeat,
  "repeat-1": repeat1,
  "search": search,
  "settings": settings,
  "shuffle": shuffle,
  "skip-back": skipBack,
  "skip-forward": skipForward,
  "trash-2": trash2,
  "volume-1": volume1,
  "volume-2": volume2,
  "volume-x": volumeX,
  "x": x,
  "minus": minus,
  "square": square,
  "copy": copy,
  "info": info,
  "monitor": monitor,
  "moon": moon,
  "sun": sun,
  "grip-vertical": gripVertical,
  "list-start": listStart,
  "chevron-up": chevronUp,
  "maximize-2": maximize2,
};

export type IconName = keyof typeof icons;

/** Icon sizes, in points: 14 in dense rows, 16 by default, 20 in the player bar, 24 for its main button. */
export type IconSize = 14 | 16 | 20 | 24;

/**
 * An icon tinted with a theme color (`tone`, default `foreground`). It is
 * decorative: the control holding it carries the accessible name.
 */
export function Icon(props: { name: IconName; size?: IconSize; tone?: keyof Tokens }) {
  return (
    <Image
      src={icons[props.name]}
      accessibilityElementsHidden
      style={{
        width: props.size ?? 16,
        height: props.size ?? 16,
        tintColor: token(props.tone ?? "foreground") as string,
      }}
    />
  );
}
