import closetHigh from "./pictures/closet-1.webp";
import closetMiddle from "./pictures/closet-2.webp";
import closetLow from "./pictures/closet-3.webp";
import closetTop from "./pictures/closet-top.webp";
import curtainLeft from "./pictures/curtain-left.webp";
import curtainRight from "./pictures/curtain-right.webp";
import floor from "./pictures/floor.webp";
import lockClosed from "./pictures/lock-closed.webp";
import lockOpen from "./pictures/lock-open.webp";
import podium from "./pictures/podium.webp";
import mountains from "./pictures/view-mountains.webp";
import wall from "./pictures/wall.png";
import frame from "./pictures/window.webp";

// Our own drawings: the dressing room in layers, so it fits any screen. The
// window's frame, the curtains and the podium keep their shape; the wallpaper
// and the floor go on as far as they are needed. Imported rather than put in
// `public/`, so the app keeps them for when there is no signal.
export const ROOM = {
  wall: wall.src,
  floor: floor.src,
  frame: frame.src,
  podium: podium.src,
  curtainLeft: curtainLeft.src,
  curtainRight: curtainRight.src,
  closet: [closetHigh.src, closetMiddle.src, closetLow.src],
  closetTop: closetTop.src,
} as const;

/** The brass padlock: a look that is ready, and one that can be changed. */
export const LOCK = { closed: lockClosed.src, open: lockOpen.src } as const;

/** What can be seen through the window. */
export const VIEWS = { mountains: mountains.src } as const;
