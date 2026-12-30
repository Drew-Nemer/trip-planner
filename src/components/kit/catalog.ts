// Every element that was asked for on 2026-12-28, in the order of the request:
// what it is for in this app, where it is used, when to reach for something
// else, and where it stands. The gallery page at /kit is drawn from this
// list, and a test checks that each file named here exists.

/** Where an element stood when the kit was started, and where it is now. */
export type Verdict =
  /** The app already had it and it does its job. */
  | "had"
  /** The app had something for this; the kit replaces or extends it. */
  | "improved"
  /** The app had nothing for this; it is built now. */
  | "new"
  /** Still being built or drawn. It shows here once it is in. */
  | "waiting"
  /** It does not earn a place. The entry says what does the job. */
  | "left-out";

export type KitEntry = {
  /** Its anchor on the gallery page. */
  id: string;
  /** The word it was asked for by. */
  asked: string;
  /** What the kit calls it. */
  name: string;
  verdict: Verdict;
  /** What it is for in this app, in one sentence. */
  purpose: string;
  /** The screens and flows that use it. */
  usedIn: string[];
  /** When to pick something else, and what. */
  instead: string;
  /** Where it lives. Empty until it is built. */
  files: string[];
  /** Anything still open. */
  note?: string;
};

export const VERDICT_WORDS: Record<Verdict, string> = {
  had: "Already had",
  improved: "Had, now better",
  new: "Was missing, now built",
  waiting: "Still to come",
  "left-out": "Left out",
};

export const KIT: KitEntry[] = [
  {
    id: "controls",
    asked: "Buttons",
    name: "Button, tool, tag and ViewPanel",
    verdict: "had",
    purpose:
      "Four kinds of control with four looks, so a thing that does something never looks like a thing that only says something.",
    usedIn: ["Everywhere"],
    instead:
      "One black button per screen for the main action; every other action is a plain tool. A tag is never tappable. A filter is one tool that opens a menu. A layout is changed with one View button that opens small pictures, never with a row of toggles on the page.",
    files: ["src/app/globals.css", "src/components/kit/view-panel.tsx"],
    note: "These are classes in the theme. The kit's pieces are built from them.",
  },
  {
    id: "board",
    asked: "Board view",
    name: "The trip as a board",
    verdict: "waiting",
    purpose:
      "The whole trip as a path you travel, with a picture card for each stop and a marker that is a person.",
    usedIn: ["Plan and Overview: one of the choices in the View button"],
    instead:
      "Comparing days or changing many plans is quicker in the list or the calendar.",
    files: [],
  },
  {
    id: "accordion",
    asked: "Accordions",
    name: "Fold",
    verdict: "new",
    purpose:
      "Folds a group of rows under its heading, so a long list shows what matters now.",
    usedIn: [
      "Packing: a bag and its pockets, and the Packed group that sinks to the bottom",
      "Overview on a trip day: Earlier today",
      "Help: the list of how-tos",
      "Trip settings",
    ],
    instead:
      "To open one row where it stands, use the motion kit's ExpandRow. For the details of one thing, use the sheet or the side panel. Never fold what the screen exists to show, and never put a fold inside a fold.",
    files: ["src/components/kit/fold.tsx", "src/components/ui/accordion.tsx"],
  },
  {
    id: "color-picker",
    asked: "Color picker",
    name: "SwatchPicker",
    verdict: "new",
    purpose:
      "Picks one color from a short set in one tap: a person's color, a bag's, a piece's.",
    usedIn: [
      "Profile: each person's color",
      "Bags: a bag's color",
      "Outfits: a piece's color when its name does not say it",
    ],
    instead:
      "A free color wheel is left out: it is slow and gives colors that clash with the page. Skin tone is a continuous range, picked in the avatar editor. Colors for kinds of plan and packing groups are fixed by the icon set and are not picked.",
    files: [
      "src/components/kit/swatch-picker.tsx",
      "src/components/kit/swatches.ts",
    ],
  },
  {
    id: "carousel",
    asked: "Carousels",
    name: "Rail",
    verdict: "new",
    purpose:
      "A row that slides sideways and clicks into place, for browsing a few things in order.",
    usedIn: [
      "Plan and Overview: the days of the trip",
      "Outfits: a day's looks",
      "Dressing: the tray of pieces",
      "Empty states: a row of suggestions",
    ],
    instead:
      "Things people compare go in a grid or a table, where all of them show at once. A rail never moves by itself. It uses the browser's own scrolling, so no carousel package is added.",
    files: ["src/components/kit/rail.tsx"],
  },
  {
    id: "banner",
    asked: "Banners",
    name: "Banner",
    verdict: "improved",
    purpose:
      "One line of news about the whole screen that stays until it stops being true.",
    usedIn: [
      "Everywhere: no signal",
      "Overview: the trip starts tomorrow, things are in no bag",
      "Plan: bookings found in email",
      "Safari: add the app to the Home Screen",
    ],
    instead:
      "When something worked, use a toast, which leaves by itself. A problem with one row is said on that row. Teaching is a coach mark. One banner per screen, under the title.",
    files: ["src/components/kit/banner.tsx"],
    note: "The app had two one-off strips (no signal, a failed save). They can move to this one piece.",
  },
  {
    id: "progress",
    asked: "Progress indicators",
    name: "ProgressBar and ProgressRing",
    verdict: "improved",
    purpose:
      "Says how far along in words and one thin teal line, or a small ring where space is tight.",
    usedIn: [
      "Packing: 4 of 18 packed, and a ring on each bag",
      "Overview: one line per area",
      "The Packing tab and the day strip: a ring",
    ],
    instead:
      "Steps of a walkthrough use the guided tour's step marker. Waiting uses skeleton rows. A busy button changes its own words (Moving…). Never a percentage, and never a bar and a ring for the same number.",
    files: [
      "src/components/kit/progress.tsx",
      "src/components/ui/progress.tsx",
    ],
    note: "Packing drew its own bar. A count that should roll wraps its number in the motion kit's RollingNumber.",
  },
  {
    id: "side-navigation",
    asked: "Side navigation",
    name: "AreaNav",
    verdict: "had",
    purpose:
      "On a tablet or computer, moves between the four areas and switches trips.",
    usedIn: ["Every trip page from tablet width up"],
    instead:
      "A phone uses the floating bar at the bottom. There is one way to move around per screen size, never two.",
    files: ["src/features/navigation/trip-nav.tsx"],
    note: "A slimmer menu and one side panel are planned for the computer layout.",
  },
  {
    id: "skeleton",
    asked: "Skeleton",
    name: "SkeletonRows",
    verdict: "improved",
    purpose:
      "Gray shapes the size of the rows that are coming, so nothing jumps when they arrive.",
    usedIn: [
      "Every list while it loads: Packing, Plan, Overview",
      "A photo while it loads",
    ],
    instead:
      "A button that is working says so in its own words. Never a spinner that fills the screen. The real title and toolbar show at once, above the gray rows.",
    files: [
      "src/components/kit/skeleton-rows.tsx",
      "src/components/ui/skeleton.tsx",
    ],
    note: "The one loading page drew plain blocks by hand.",
  },
  {
    id: "stepper",
    asked: "Steppers",
    name: "Stepper",
    verdict: "new",
    purpose:
      "Sets how many of something: minus, the number, plus. The number can be typed.",
    usedIn: [
      "Packing: how many, in an item's details",
      "A trip: how many nights, how many people",
    ],
    instead:
      "A list row shows ×3 after the name and has no stepper. A value along a range is a slider. The steps of a walkthrough (2 of 4, Back, Next) are the guided tour's StepActions.",
    files: ["src/components/kit/stepper.tsx", "src/components/kit/count.ts"],
  },
  {
    id: "status-dot",
    asked: "Status dots",
    name: "Status and StatusDot",
    verdict: "new",
    purpose:
      "Shows where one thing stands at a glance: done, now, still to do, not started, maybe.",
    usedIn: [
      "Plan: Booked, Maybe",
      "The day strip: which day still needs something",
      "Packing: a bag with things left",
      "Overview on a trip day: Now",
    ],
    instead:
      "Where there is room, a tag with a word reads faster. A count is a number, not a dot. A dot is never the only clue: it always has a word beside it or behind it for screen readers.",
    files: ["src/components/kit/status-dot.tsx"],
  },
  {
    id: "top-bar",
    asked: "Top navigation bar",
    name: "TitleBar",
    verdict: "improved",
    purpose:
      "The one line at the top of every page: the page's name, one fact such as the countdown, the View button, and “more”.",
    usedIn: ["Every page"],
    instead:
      "No second row of tools under it, and at most three tools on a phone. An action that belongs to one row lives on that row. Choices used less often go in “more”.",
    files: [
      "src/components/kit/view-panel.tsx",
      "src/components/kit/tool-menu.tsx",
    ],
    note: "The tools are built. The bar that holds them on every page is still to come.",
  },
  {
    id: "coach-mark",
    asked: "Coaching marks",
    name: "CoachMark and the Help panel",
    verdict: "new",
    purpose:
      "Points at one real control and says what it does, once, at the moment it helps.",
    usedIn: [
      "The first visit to each screen: one mark",
      "Help: “Show me how” for each how-to",
    ],
    instead:
      "An empty state should teach first. A tooltip names an icon. A banner carries news. Never a set of slides to swipe through.",
    files: [
      "src/features/guide/coach-mark.tsx",
      "src/features/guide/help-panel.tsx",
    ],
    note: "Add a new note to the list in src/features/guide/guides.ts.",
  },
  {
    id: "context-menu",
    asked: "Context menu",
    name: "RowMenu",
    verdict: "new",
    purpose:
      "Everything one thing can do, on a right-click with a mouse or press and hold on a phone.",
    usedIn: [
      "A packing item, a plan, an outfit, a bag: edit, move, duplicate, delete",
    ],
    instead:
      "The gesture is a shortcut and never the only way: the same list sits behind a “more” button people can see. Actions for the whole page go in the toolbar.",
    files: [
      "src/components/kit/tool-menu.tsx",
      "src/components/ui/context-menu.tsx",
    ],
  },
  {
    id: "dialog",
    asked: "Dialogs",
    name: "RemoveButton and ConfirmButton",
    verdict: "improved",
    purpose:
      "Deletes without a pop-up. What can come back goes at once, with Undo. What cannot takes a second tap.",
    usedIn: [
      "RemoveButton: a to-do, a plan, a thing to pack",
      "ConfirmButton: a person, a bag, a whole trip",
    ],
    instead:
      "Never a pop-up in the middle of the screen that asks whether you are sure. Details and forms open in the sheet or the side panel.",
    files: [
      "src/components/remove-button.tsx",
      "src/components/confirm-button.tsx",
    ],
    note: "The question stands where the tap was, and with a lot at stake the answer is never under the same thumb.",
  },
  {
    id: "overlay",
    asked: "Full screen overlay",
    name: "Overlay",
    verdict: "new",
    purpose:
      "Gives one task the whole screen for a moment, then hands it back.",
    usedIn: [
      "A photo seen large",
      "The map on a phone",
      "Checking a pasted confirmation before it is added",
    ],
    instead:
      "Details of one thing open in the sheet, which leaves the list in view. Never an overlay on an overlay. A task that deserves its own address, like dressing the figure, is a page.",
    files: ["src/components/kit/overlay.tsx", "src/components/ui/dialog.tsx"],
  },
  {
    id: "dropdown-menu",
    asked: "Dropdown menu",
    name: "ToolMenu",
    verdict: "improved",
    purpose:
      "A tool that opens a short list: Filter, Sort, “more”. A drop-down on a computer, a sheet on a phone, from one list.",
    usedIn: [
      "The toolbar of every page",
      "The trip switcher",
      "Add to calendar: Apple or Google",
    ],
    instead:
      "Two to five choices that should always show are a view switch or chips. A long list that needs a search is a picker.",
    files: [
      "src/components/kit/tool-menu.tsx",
      "src/components/ui/dropdown-menu.tsx",
    ],
    note: "The menu had plain lines only. It now has ticked lines and one-of-several lines, and names what is on.",
  },
  {
    id: "navigation-menu",
    asked: "Navigation menu",
    name: "No separate piece",
    verdict: "left-out",
    purpose:
      "As a ready-made element this is a website header with panels that fly out, made for marketing sites.",
    usedIn: [],
    instead:
      "Moving around this app is already the bottom bar, the side menu and the “more” menu. A fourth way would be a second place to look.",
    files: [],
  },
  {
    id: "popover",
    asked: "Popover",
    name: "Popover",
    verdict: "new",
    purpose:
      "A small floating box tied to the thing it changes, on a computer.",
    usedIn: [
      "The coach mark's box",
      "Who a new item is for, at the end of the add row",
      "Editing one cell of the packing table",
    ],
    instead:
      "On a phone the same choice opens a sheet. A list of actions is a drop-down menu. A name for an icon is a tooltip.",
    files: ["src/components/ui/popover.tsx"],
  },
  {
    id: "toast",
    asked: "Toast",
    name: "toast(), toastUndo() and Toaster",
    verdict: "improved",
    purpose:
      "Says what the app just did and offers Undo, which waits for the next tap.",
    usedIn: [
      "After every move, pack, add and delete",
      "A save that did not work: Retry",
    ],
    instead:
      "News that stays true is a banner. A tick needs no toast: the tick is the answer. One at a time, never a pile.",
    files: [
      "src/components/kit/toast.tsx",
      "src/components/kit/toast-store.ts",
    ],
    note: "toastUndo() adds up quick ones of a kind: “3 packed”, and one Undo takes back all three. It stands just above the menu, and at the head of the page while a panel, a drawer or a line to type in is open down there. Back and closing a panel leave it standing.",
  },
  {
    id: "tooltip",
    asked: "Tooltips",
    name: "IconButton",
    verdict: "new",
    purpose:
      "Names an icon-only button when the pointer rests on it, and for screen readers.",
    usedIn: [
      "Toolbar tools on a computer",
      "Row actions that appear under the pointer",
      "The icons of the side rail",
    ],
    instead:
      "A phone has no tooltip, so an icon alone must be one people already know, or it keeps its word. A tooltip never holds something you need to read or a how-to.",
    files: [
      "src/components/kit/icon-button.tsx",
      "src/components/ui/tooltip.tsx",
    ],
  },
  {
    id: "avatar",
    asked: "Avatar",
    name: "PersonAvatar",
    verdict: "improved",
    purpose: "Shows whose something is, as a small round face.",
    usedIn: [
      "Packing rows and the people filter",
      "Outfits: whose look",
      "Profile, and the sitter for a pet",
    ],
    instead:
      "Where there is room, a tag with the name reads faster. A pet uses its animal icon in the same round frame.",
    files: [
      "src/components/kit/person-avatar.tsx",
      "src/components/ui/avatar.tsx",
    ],
    note: "It shows the person's initial until they have a drawn face.",
  },
  {
    id: "icon",
    asked: "Icon",
    name: "The app's icon set",
    verdict: "had",
    purpose:
      "One set of icons for areas, kinds of plan, packing groups, clothes and pets, with a soft color each.",
    usedIn: ["Everywhere"],
    instead:
      "An icon replaces a word only when its meaning is obvious. The four areas keep their words. An icon-only button goes through IconButton, so it always has a name.",
    files: ["src/components/icons.tsx"],
  },
  {
    id: "logo",
    asked: "Logo",
    name: "Not drawn yet",
    verdict: "waiting",
    purpose:
      "The app's mark: the Home Screen icon, the launch picture, the sign-in page.",
    usedIn: ["Home Screen", "Sign-in", "The top of the side menu"],
    instead:
      "Inside the app the trip's name is the title, so a logo is not repeated on every page.",
    files: [],
    note: "The app still carries the starter icon.",
  },
  {
    id: "photo",
    asked: "Photos",
    name: "Photo and PhotoGrid",
    verdict: "new",
    purpose:
      "Shows a picture somebody added, holding its shape while it loads and saying so if it cannot be shown.",
    usedIn: ["Outfits: inspiration pictures", "Plan: photo spots and places"],
    instead:
      "Clothes are drawn by the figure, a category is an icon, a person is an avatar. No stock pictures for decoration.",
    files: ["src/components/kit/photo.tsx"],
  },
  {
    id: "frost",
    asked: "Frosted surface",
    name: "frost",
    verdict: "new",
    purpose:
      "What floats on the scenery: the strip on top, the bar at the bottom, trays and tiles. The scenery shows through and the words stay easy to read.",
    usedIn: ["The day screen", "Every screen that stands on scenery"],
    instead:
      "Lists and long reading go on a plain card. Red and teal words need the thicker kinds, “words” or “open”. A stop on the path is paper, not glass.",
    files: ["src/components/kit/day/frost.ts"],
    note: "Devices that ask for less see-through get plain white. An evening or night scene adds more white by itself.",
  },
  {
    id: "stop-card",
    asked: "Picture card for a stop",
    name: "StopCard",
    verdict: "new",
    purpose:
      "One stop of the day on the path: a picture, the time and the name. It shows what is undecided and which pieces are still to pack.",
    usedIn: ["The day screen", "The whole trip as a path"],
    instead:
      "Where many plans are compared or edited, use the list or the calendar. The card is for seeing the day.",
    files: ["src/components/kit/day/stop-card.tsx"],
    note: "Your own photo wins over the drawn scene. There are fourteen scenes; a plan with none shows its icon.",
  },
  {
    id: "piece-tile",
    asked: "Tile for a piece of clothing",
    name: "PieceTile, HangerRail, ChoiceCard and Padlock",
    verdict: "new",
    purpose:
      "The pieces of the outfit beside the figure, each marked while it is still to pack, a rail of hangers with what could be worn instead, the choices A, B and C of one look, and the padlock that keeps a finished look as it is.",
    usedIn: ["The day screen", "An opened plan", "The dressing room"],
    instead:
      "Things that are not worn go in the packing list as rows. More than about ten choices need search or groups before a rail.",
    files: [
      "src/components/kit/day/piece-tile.tsx",
      "src/components/kit/day/hanger-rail.tsx",
      "src/components/kit/day/choice-card.tsx",
      "src/components/kit/day/padlock.tsx",
    ],
    note: "The tile shows the garment’s own drawing. The first hanger takes the piece off. Pull a piece up off the rail to carry it; accessories can be worn together.",
  },
  {
    id: "packing-tone",
    asked: "Still to pack, calm or urgent",
    name: "PackingTone",
    verdict: "new",
    purpose:
      "Keeps “to pack” gray while a trip is far off, and turns it red from seven days before it starts. The words and the number stay the same.",
    usedIn: [
      "Once around a trip, so Packing, Outfits, the path and the day agree",
    ],
    instead:
      "Red for a mistake or for deleting is always red. Never decide the color on a single page.",
    files: [
      "src/components/kit/day/packing-tone.tsx",
      "src/lib/packing-urgent.ts",
    ],
    note: "It stays red through the trip, for packing to go home, and is gray again when the trip is over. A screen’s own mark follows with var(--to-pack, var(--hot)).",
  },
  {
    id: "name-plate",
    asked: "Name on a shelf",
    name: "NamePlate",
    verdict: "new",
    purpose:
      "Says which look stands on the shelf above it: the look’s name, or its plan’s when it has none.",
    usedIn: ["Outfits: the wardrobe with every look by day"],
    instead:
      "A look in the lid of a bag has its name on its own card. The look above the plate is what opens, never the plate.",
    files: ["src/components/kit/day/name-plate.tsx"],
  },
  {
    id: "bag",
    asked: "Suitcase with its count",
    name: "BagCount",
    verdict: "new",
    purpose:
      "How much is packed, on the thing it is packed in. Pieces can be dropped on it, and a tap opens the packing list.",
    usedIn: ["The day screen", "Dressing"],
    instead:
      "On the packing page itself the progress line says it. Never both on one screen.",
    files: ["src/components/kit/day/bag-count.tsx"],
  },
  {
    id: "pack-shelf",
    asked: "Shelf of what is left to pack",
    name: "PackShelf, ShelfThing and PackCount",
    verdict: "new",
    purpose:
      "The things still waiting to go into the bag, under one count with a mark for each thing. A tap packs it, or it is dragged into the bag.",
    usedIn: ["Packing"],
    instead:
      "Anything packed lies in the bag, not here. For reading, sorting or editing many things, use the list.",
    files: [
      "src/components/kit/day/pack-shelf.tsx",
      "src/components/kit/day/pack-count.tsx",
    ],
    note: "Past 24 things the marks become one plain line. The count is the only one on the screen.",
  },
  {
    id: "look-card",
    asked: "Small card for a look",
    name: "LookCard and LookRow",
    verdict: "new",
    purpose:
      "The looks a bag holds, each with small pictures of what is still to pack. A look that is all in has no mark. A tap shows only that look’s things.",
    usedIn: ["Packing: in the lid of the open bag"],
    instead:
      "A stop of the day is the larger picture card, with its time. A look opened to change it is the figure itself.",
    files: ["src/components/kit/day/look-card.tsx"],
  },
  {
    id: "motion",
    asked: "Moving effects",
    name: "MoveBoard, Trail, LeanCard, SlidingSegments, RollingNumber, ExpandRow, Dock, SwipeRow, SlideTile, DragArea, DropSpot, the flights and SendButton",
    verdict: "new",
    purpose:
      "Movement that answers a touch: plans you drag to another day, a line that draws itself down the day, a card that leans, a count that rolls, a row that opens where it stands, a dock, swipe and hold, clothes that fly between the rail, her and the bag, and a paper plane that sends.",
    usedIn: [
      "Outfits and the View panel: the sliding highlight",
      "Packing: swipe a row to pack it, drag a thing onto a bag, the count that rolls",
      "Plan: a row that opens in place, moving a plan to another day, the line down the day",
      "Dressing: drag and drop, the light where a piece goes, and the flight to her, to its hanger or into the bag",
      "Pets: sending the sitter's list",
    ],
    instead:
      "Nothing moves by itself, nothing loops, and with Reduce Motion on things change in place. Every gesture has a visible control that does the same by tap.",
    files: [
      "src/components/kit/motion/index.ts",
      "src/components/kit/motion/drag.tsx",
      "src/components/kit/motion/slide-tile.tsx",
      "src/components/kit/motion/flights.ts",
      "src/components/kit/motion/motion.module.css",
    ],
  },
];
