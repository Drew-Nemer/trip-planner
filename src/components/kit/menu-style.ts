// The app's look for anything that drops down or pops up from a tool. Kept
// in one place so a Filter menu, a row's menu and a right-click menu match.

/** The floating panel: wide enough to read, with the app's soft corners. */
export const MENU_PANEL = "w-64 rounded-2xl p-1.5";

/** A line of a menu: tall enough for a thumb, tighter with a mouse. */
export const MENU_ROW =
  "min-h-11 cursor-pointer gap-2.5 px-3 text-[15px] sm:min-h-9 sm:text-sm";

/** A line that carries a tick or a dot in front of its words. */
export const MENU_MARKED_ROW =
  "min-h-11 cursor-pointer gap-2.5 pr-3 pl-9 text-[15px] sm:min-h-9 sm:text-sm [&>span:first-child]:left-3";
