/**
 * The words of the tour and the how-tos, and nothing else. No React here, so
 * rewording a step, adding a how-to or dropping one is a change to this file
 * alone.
 *
 * House rules for the words: a step is one short title and one or two
 * sentences. A how-to is one to three steps. Say what to tap and what happens,
 * in the words that are on the button.
 */

/**
 * The screens a step can be on. The first three are all Trip: the path or
 * whichever look is open, the calendar at one day (which is the day list), and
 * the calendar with days side by side. "path" is for a step that only makes
 * sense on the path itself.
 */
export const AREAS = [
  "trip",
  "plan",
  "calendar",
  "outfits",
  "packing",
  "todos",
  "path",
  "bookings",
  "map",
] as const;
export type Area = (typeof AREAS)[number];

/**
 * Every control the guide can point at. A screen marks one by adding
 * `data-tour="<name>"` to it. Where two layouts each have the control (the
 * bar at the bottom of a phone, the one at the top elsewhere) both carry the
 * name and the one on screen is used.
 *
 * A marker that is missing breaks nothing: the step shows without a pointer.
 * So a screen can be rebuilt first and marked again afterwards.
 */
export const MARKERS = [
  /** Trip, Outfits and Packing: the bar at the bottom of a phone, at the top elsewhere. */
  "nav-areas",
  /** What opens the menu Help is in: the title on a phone, else the trip's name. */
  "help",
  /** The plus in a day's free time, in the day list. */
  "plan-add",
  /** The + on Trip: type, say or paste, or pick what to do. */
  "plan-paste",
  /** A plan in its day. Moving it is inside. */
  "plan-move",
  /** How far it is to bed, at the end of a day. */
  "plan-back",
  /** The view button at the top of Trip: Path, Calendar, Map and Bookings. */
  "plan-view",
  /** The two magnifiers beside them, or at the bottom of a phone. */
  "plan-zoom",
  /** The strip of little pictures under the path: the trip in order. */
  "path-strip",
  /** The first ticket on Bookings. */
  "booking-ticket",
  /** "Paste a confirmation" above the tickets. */
  "bookings-paste",
  /** "Add this trip to my calendar" under the day list. */
  "plan-calendar",
  /** The + on Outfits. */
  "outfits-add",
  /** The View button there: every day, or one. */
  "outfits-view",
  /** A look on its shelf, which a tap puts on the figure. */
  "outfit-figure",
  /** An empty hanger: a plan with nothing to wear yet. */
  "outfit-undressed",
  /** A bag among all of them, which a tap opens. */
  "bag",
  /** "See what to bring", while the packing list has only begun. */
  "what-to-bring",
  /** The + on Packing. */
  "packing-add",
  /** The View button at the top of Packing. */
  "packing-views",
  /** The + on To-dos. */
  "todo-add",
] as const;
export type Marker = (typeof MARKERS)[number];

export type Step = {
  title: string;
  body: string;
  /** The control this step points at. Left out, the step stands by itself. */
  target?: Marker;
  /** The area to be in for this step. The guide goes there by itself. */
  area?: Area;
};

export type Guide = {
  id: string;
  title: string;
  /** One line under the title in the Help list. */
  summary: string;
  /**
   * What else somebody might type to find it, in their words and not the
   * app's: “luggage” for bags. The most telling first, because it counts most.
   * The title and the summary count anyway.
   */
  also: string;
  /** Where Help files it: under a part of the app, or what works everywhere. */
  group: "trip" | "outfits" | "packing" | "todos" | "anywhere";
  steps: Step[];
};

/** The walk-through itself: the three places, the first thing to do in each, then Help, back on the trip. */
export const TOUR: Guide = {
  id: "tour",
  title: "Take the tour",
  summary: "About 30 seconds",
  also: "start begin new tutorial introduction guide learn basics",
  group: "anywhere",
  steps: [
    {
      target: "nav-areas",
      area: "trip",
      title: "Your three places",
      body: "Trip has your plans, Outfits what you’ll wear, and Packing what you’ll bring.",
    },
    {
      target: "plan-paste",
      area: "trip",
      title: "Say it, and it’s planned",
      body: "Type it or say it in your own words, like “Dinner Friday at 7”. Not sure yet? End it with a question mark.",
    },
    {
      target: "outfits-add",
      area: "outfits",
      title: "Add an outfit",
      body: "Dress the figure for a plan. What you put on goes on the packing list by itself.",
    },
    {
      target: "packing-add",
      area: "packing",
      title: "Empty your head here",
      body: "Type several things at once, like “3 socks, charger, toothbrush”. They’re sorted for you.",
    },
    {
      target: "help",
      area: "trip",
      title: "Help is in this menu",
      body: "Help and how-tos shows how to do anything, whenever you want. To-dos and settings are here, too.",
    },
  ],
};

/** Only offered where the app has what it takes to send reminders. */
export const REMINDERS = "reminders";

/** The how-tos, in the order Help lists them inside each group. */
export const HOW_TOS: Guide[] = [
  {
    id: "add-plan",
    title: "Add a plan",
    summary: "Type it the way you’d say it",
    also: "new event activity reservation restaurant dinner lunch create type dictate microphone schedule",
    group: "trip",
    steps: [
      {
        target: "plan-paste",
        area: "trip",
        title: "Tap here and type or say it",
        body: "What, which day, what time: “Dinner Friday at 7”. Leave one out, and it asks you. The buttons under it show what was read. Tap one to change it.",
      },
      {
        target: "plan-add",
        area: "plan",
        title: "Or tap the plus in free time",
        body: "You see it when Calendar is zoomed all the way in to one day. The day and time are picked for you.",
      },
      {
        area: "plan",
        title: "Know more already?",
        body: "Tap the plan in its day. Where it is, a booking number, a website, notes. All optional.",
      },
    ],
  },
  {
    id: "one-or-several",
    title: "One plan or several?",
    summary: "What counts as one plan",
    also: "event split combine merge separate steps routine",
    group: "trip",
    steps: [
      {
        target: "plan-paste",
        area: "trip",
        title: "Small steps can stay together",
        body: "“Wake up, get ready, get breakfast” is fine as one plan. It gets a short name, and the steps are kept in its note.",
      },
      {
        area: "trip",
        title: "A new time makes a new plan",
        body: "So does another day, or a ride somewhere. Say them all in one go, and you get a list to look over before anything is saved.",
      },
      {
        area: "trip",
        title: "It’s one after all?",
        body: "Tap Keep as one plan under the list, where it’s offered. Or leave a line out. Both ways are fine, it’s your trip.",
      },
    ],
  },
  {
    id: "tell-it",
    title: "Say several things at once",
    summary: "Plans, outfits, packing, or a question",
    also: "voice dictate dictation microphone speak talk ai assistant ask change",
    group: "trip",
    steps: [
      {
        target: "plan-paste",
        area: "trip",
        title: "Tap here and just tell it",
        body: "Type it, or use your keyboard’s microphone: “Dinner Friday at 7, wearing the black dress. Move the ski lesson to Saturday. Pack my wool hat.”",
      },
      {
        area: "trip",
        title: "Look it over, then save",
        body: "You get a short list, and nothing is saved yet. Tap an answer where it asks, and leave out what’s wrong. One Undo takes all of it back.",
      },
      {
        area: "trip",
        title: "Or ask it something",
        body: "“What’s left to pack?” “When do we leave for dinner?” “What’s the plan for Saturday?” The answer comes from what’s on your trip.",
      },
    ],
  },
  {
    id: "paste",
    title: "Paste a confirmation",
    summary: "A booking email becomes plans",
    also: "import flight email booking airline train hotel ticket reservation screenshot photo picture pdf gmail forward copy",
    group: "trip",
    steps: [
      {
        target: "plan-paste",
        area: "trip",
        title: "Copy it, then tap here",
        body: "Copy the whole email or page. Hold a finger in the line, then tap Paste. Only have a screenshot? The picture button in the line reads it, right on your phone.",
      },
      {
        area: "trip",
        title: "Check the name and the day",
        body: "It reads the booking for you. Fix anything it got wrong, then tap Add. Several in one email? Each gets its own ticket, and the X leaves one out.",
      },
      {
        area: "trip",
        title: "Is it in your Gmail?",
        body: "If you see Check my Gmail in Bookings, tap it. It finds this trip’s booking emails, and you look before anything is added.",
      },
    ],
  },
  {
    id: "not-booked",
    title: "Finish a plan later",
    summary: "What the ticket with a question mark means",
    also: "unbooked book reservation missing red warning",
    group: "trip",
    steps: [
      {
        area: "trip",
        title: "A ticket with a question mark?",
        body: "That plan isn’t booked, or misses a time. Tap it, then Not booked yet, and add the email or a picture. No need takes the mark away.",
      },
      {
        target: "plan-paste",
        area: "trip",
        title: "See all of them in one list",
        body: "Tap here, then Settle what’s open. What’s missing altogether comes first, like a way home or a bed for the night.",
      },
    ],
  },
  {
    id: "maybe",
    title: "Keep a maybe",
    summary: "Hold a few options, decide later",
    also: "option undecided choice backup vote either or",
    group: "trip",
    steps: [
      {
        target: "plan-add",
        area: "plan",
        title: "End it with a question mark",
        body: "“Sushi?” waits as a maybe at the end of that day. Add as many options as you like.",
      },
      {
        area: "plan",
        title: "Tap it, then Pick this",
        body: "The one you pick becomes a plan in the day. The others stay as backups.",
      },
    ],
  },
  {
    id: "ideas",
    title: "Keep ideas until you know when",
    summary: "A place for “we should do that”",
    also: "wish wishlist someday bucket save place no date without unscheduled",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "plan",
        title: "Tap here, then Ideas",
        body: "Type anything you’d like to do, like ice skating. It waits there without a day. After that, the trip’s menu has a line Ideas on every page.",
      },
      {
        area: "plan",
        title: "Tap an idea to see where it fits",
        body: "The first places are free time in your days. Tap one, or pick a day yourself. You can also drag the idea onto a day.",
      },
      {
        area: "plan",
        title: "Changed your mind?",
        body: "Tap the plan, then the three dots, then Take it off this day. It waits with your ideas again, and you can undo it.",
      },
    ],
  },
  {
    id: "stay",
    title: "Add where you’re staying",
    summary: "Check-in, check-out and the booking",
    also: "hotel lodge lodging airbnb motel room house cabin accommodation where sleep address wifi door code",
    group: "trip",
    steps: [
      {
        target: "plan-paste",
        area: "trip",
        title: "Say where, and until when",
        body: "“Pine Lodge Friday to Sunday” gives check-in and check-out at once, no hour needed. No bed or house beside it? Tap the picture and choose Stay.",
      },
      {
        area: "trip",
        title: "Tap it for all there is to know",
        body: "Check-in and check-out, the address, phone, website and your notes, like the wifi or a door code. Tap a line to change it, or Add for what isn’t there yet.",
      },
      {
        area: "trip",
        title: "Is it booked?",
        body: "Say so there, with the number if you have one. Or paste the confirmation with the plus, and it fills in this stay.",
      },
    ],
  },
  {
    id: "open-plan",
    title: "Open a plan",
    summary: "Its times, outfit, map and booking",
    also: "event details edit change notes note address website phone",
    group: "trip",
    steps: [
      {
        target: "plan-move",
        area: "plan",
        title: "Tap any plan",
        body: "A tap opens the plan itself, in every view. Tap a line in it to change just that: the day and time, the outfit, the booking or the place. Its name, too.",
      },
      {
        area: "plan",
        title: "Tap a piece once it’s packed",
        body: "A red edge means it isn’t in a bag yet. Tapping it again takes it back out.",
      },
      {
        area: "plan",
        title: "Tap Add for what isn’t there yet",
        body: "It’s the last line, for a note, a picture or how you get there. Everything saves itself, and you can undo it.",
      },
    ],
  },
  {
    id: "move-plan",
    title: "Change a plan’s day or time",
    summary: "Two taps, and you can undo it",
    also: "move reschedule another date hour edit wrong earlier later drag",
    group: "trip",
    steps: [
      {
        target: "plan-move",
        area: "plan",
        title: "Tap the plan, then its day and time",
        body: "Pick the day, turn the wheel for the time, and tap Done. You can undo it.",
      },
      {
        target: "plan-paste",
        area: "trip",
        title: "Or say what’s different",
        body: "Tap here, then Change a plan, and pick it. Say only the new part, like “Sunday at 2” or “an hour later”.",
      },
    ],
  },
  {
    id: "running-late",
    title: "Running late",
    summary: "See what still works, and move the rest",
    also: "delay delayed behind schedule traffic",
    group: "trip",
    steps: [
      {
        area: "plan",
        title: "Tap Running late? on the day itself",
        body: "It’s there while you’re at a plan, or nearly due at one, with more still to come. On a phone’s path it says Late? Say how late you are.",
      },
      {
        area: "plan",
        title: "See what still works",
        body: "One tap moves the rest of the day, and you can undo it. Anything booked stays put: you see when you’d be there, and can call them.",
      },
    ],
  },
  {
    id: "arrivals",
    title: "Let it mark when you arrive",
    summary: "Check-in and check-out, too",
    also: "location gps checked in tracking privacy automatic",
    group: "trip",
    steps: [
      {
        target: "help",
        title: "Tap here, then Profile",
        body: "Further down that page, open Location and turn it on. Your phone asks next: allow it while you use the app.",
      },
      {
        title: "Then it says so by itself",
        body: "Undo is right there. Far from your next plan, it tells you to leave sooner. It only looks while the app is open, and where you are stays on this phone.",
      },
    ],
  },
  {
    id: "skip-plan",
    title: "Skip a plan, or do it later",
    summary: "For when the day went another way",
    also: "cancel cancelled missed postpone reschedule done over",
    group: "trip",
    steps: [
      {
        target: "plan-move",
        area: "plan",
        title: "Tap a plan that is over",
        body: "Skipped it keeps it in its place, faded. Reschedule gives it a new day and time. You can undo both.",
      },
    ],
  },
  {
    id: "delete-plan",
    title: "Delete a plan",
    summary: "And get it back if you didn’t mean to",
    also: "remove erase bring back trash cancel undo restore mistake accident",
    group: "trip",
    steps: [
      {
        target: "plan-move",
        area: "plan",
        title: "Tap the plan, then the three dots",
        body: "Delete is in there. Didn’t mean to? Tap Undo in the dark strip before you tap anything else, and the plan is back.",
      },
      {
        area: "plan",
        title: "Want it back later?",
        body: "For 30 days it waits here, at the end of its day, under Deleted. Tap Bring back, and it returns to its time, with its outfit.",
      },
    ],
  },
  {
    id: "getting-around",
    title: "Say how you get around",
    summary: "By car, shuttle, train or on foot, and how far it is",
    also: "drive driving transport travel uber taxi bus walk walking distance miles minutes leave by",
    group: "trip",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Tap here, then Trip settings",
        body: "Under Getting around, pick how you usually travel. Travel times and “leave by” are worked out this way.",
      },
      {
        area: "plan",
        title: "One plan is different?",
        body: "Tap it, then Add, then Getting there. There you can also say how long it takes and when to leave.",
      },
      {
        area: "plan",
        title: "How far is it?",
        body: "A day says it between two plans, and a plan you tap says it beside Directions. Both need a place. “About” means it’s worked out from the map.",
      },
    ],
  },
  {
    id: "back-to-stay",
    title: "Get back to where you’re staying",
    summary: "How far it is, and the way there",
    also: "hotel directions navigate map route maps home base distance",
    group: "trip",
    steps: [
      {
        target: "plan-back",
        area: "plan",
        title: "Each day ends where you sleep",
        body: "So you never add a plan for that. Tap the time beside it for directions from your last plan.",
      },
      {
        area: "plan",
        title: "Going back in between?",
        body: "Tap the plan you come from. It says how far back it is. Tap Add, then The way back, and it stands right after it.",
      },
      {
        area: "plan",
        title: "Something happens there?",
        body: "Open that plan, then its place. Likely places stand first, then the hotel, home and places you’ve used. A new one can be a name, an address or a pasted map link.",
      },
    ],
  },
  {
    id: "plan-outfit",
    title: "Wear an outfit to a plan",
    summary: "Or keep a few to choose from",
    also: "choose clothes dress wear look",
    group: "trip",
    steps: [
      {
        target: "plan-move",
        area: "plan",
        title: "Tap the plan, then the hanger",
        body: "Tap one of your outfits to wear it, or New outfit to dress the figure for it. The arrow at the top brings you back to the plan.",
      },
    ],
  },
  {
    id: "calendar-view",
    title: "See the trip in four ways",
    summary: "As a path, a calendar, a map or tickets",
    also: "view layout week month zoom switch schedule timeline swipe",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "trip",
        title: "Tap here and pick a picture",
        body: "Path strings your plans along a trail, Calendar lines them up by the hour, Map shows where they are, and Bookings has your tickets.",
      },
      {
        target: "plan-zoom",
        area: "calendar",
        title: "Zoom out, zoom in",
        body: "The minus shows more days and the plus shows fewer. All the way in, you get your days as a list. Swipe sideways there for the next day.",
      },
      {
        area: "calendar",
        title: "Tap a free hour to add a plan",
        body: "The day and time are filled in, so a name is enough. If you type a time, like “Museum 2pm”, that one counts.",
      },
    ],
  },
  {
    id: "one-day",
    title: "Go from day to day",
    summary: "One day on the screen, with what you’ll wear",
    also: "today tomorrow next previous swipe agenda daily",
    group: "trip",
    steps: [
      {
        target: "plan-zoom",
        area: "path",
        title: "Tap a day’s sign, or the plus",
        body: "Each day is a scene of its own. Swipe sideways for the next one, or tap its name at the top.",
      },
      {
        area: "path",
        title: "Tap a plan to open it",
        body: "On a phone, slide the pictures at the bottom: the name at the top and what you’re wearing go with the one in the middle. Tap Outfit to change clothes.",
      },
      {
        area: "path",
        title: "See what can’t wait",
        body: "When it’s time to leave or to check in, a card at the bottom says so. The black button does it, and the one beside it puts it off.",
      },
    ],
  },
  {
    id: "walk-path",
    title: "Walk through the trip",
    summary: "What’s next, and what you’ll wear there",
    also: "path road trail whole overview now building figure",
    group: "trip",
    steps: [
      {
        target: "plan-zoom",
        area: "path",
        title: "Step back with the minus",
        body: "The whole trip reads from the top down then. The day named at the bottom takes you on. Tap a building and you walk there, and its plan opens.",
      },
      {
        target: "path-strip",
        area: "path",
        title: "Slide the little pictures",
        body: "They’re your whole trip in order. Slide them and you walk along the road, changing clothes on the way. During the trip, Now brings you back.",
      },
      {
        area: "path",
        title: "Tap whoever walks there",
        body: "The plan they’re at opens, and the line with the hanger changes what they wear. You can also drag them along the road.",
      },
    ],
  },
  {
    id: "map",
    title: "See where everything is",
    summary: "Your plans on a map, and the way between",
    also: "pin location route distance play address",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "trip",
        title: "Tap here, then Map",
        body: "Every plan with a place gets a pin. Tap a pin to open its plan. The minus shows the whole trip, the plus one day.",
      },
      {
        area: "map",
        title: "Press Play, or slide the strip",
        body: "You see the day go by from place to place, in what you’ll wear there. Tap a picture in the strip to go to that stop.",
      },
      {
        area: "map",
        title: "Is a plan missing?",
        body: "A note over the strip counts the ones without a place. Tap it and say where each one is, and it gets a pin.",
      },
    ],
  },
  {
    id: "scenery",
    title: "Change the scenery",
    summary: "Mountains, a beach, a city",
    also: "background theme picture wallpaper snow landscape color",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "path",
        title: "Tap here, then a postcard",
        body: "It’s under the pictures, and you see it behind the menu at once. Match my plans lets the app choose again.",
      },
    ],
  },
  {
    id: "one-kind",
    title: "See only one kind of plan",
    summary: "Just the food, or just the travel",
    also: "filter hide show category restaurant only",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "plan",
        title: "Tap here",
        body: "Then pick a kind under the pictures, like Food. The button changes to remind you, and All brings every plan back.",
      },
      {
        area: "plan",
        title: "Outfits have a switch there, too",
        body: "Turn it off to see only the plans. The calendar has the same switch.",
      },
    ],
  },
  {
    id: "bookings",
    title: "Show a ticket at the desk",
    summary: "Every booking number in one place",
    also: "booking number confirmation code reservation barcode qr boarding pass flight train hotel",
    group: "trip",
    steps: [
      {
        target: "plan-view",
        area: "trip",
        title: "Tap here, then Bookings",
        body: "Tickets, stays and tables, in the order you need them. What isn’t booked yet stands in between.",
      },
      {
        target: "booking-ticket",
        area: "bookings",
        title: "Tap a ticket to open it",
        body: "When, where and the way there. A tap on the booking number copies it. For a code to scan, tap Edit, then the booking, and Add a picture of the ticket.",
      },
      {
        target: "bookings-paste",
        area: "bookings",
        title: "Tap here for a new one",
        body: "Copy the email first. Paste a confirmation turns it into a ticket. For a plan that’s already here, tap it, then Add the booking.",
      },
    ],
  },
  {
    id: "day-check",
    title: "Check nothing is missing",
    summary: "Until the day you leave",
    also: "mistake problem overlap conflict wrong warning forgot check",
    group: "trip",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Tap here, then Things to check",
        body: "A night with no bed, two plans at once, no ticket number. Tap what to change, or tap It’s fine.",
      },
    ],
  },
  {
    id: "pets",
    title: "Leave the pets with a sitter",
    summary: "Send what they need, in one message",
    also: "dog cat animal sitter feeding vet",
    group: "trip",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Tap here, then Pets",
        body: "It’s in the menu once a pet is in your Profile. Tap a pet to say what it needs.",
      },
      {
        area: "trip",
        title: "Send the sitter the list",
        body: "On that page, tap the paper plane at the top, then Copy or Send. The link to your trip is never in it.",
      },
      {
        area: "trip",
        title: "Is one of them coming along?",
        body: "Tap that pet and say so, or pick Not this trip. The sitter’s list is only for the ones who stay.",
      },
    ],
  },
  {
    id: "stops",
    title: "Add another stop",
    summary: "For a trip to more than one place",
    also: "destination city place multiple second road trip",
    group: "trip",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Open this menu, then Trip settings",
        body: "Tap Add a stop, then say where it is and the day you get there. You change or remove one in the same place.",
      },
    ],
  },
  {
    id: "calendar",
    title: "Add the trip to your own calendar",
    summary: "It keeps itself up to date",
    also: "google apple ical iphone subscribe sync export",
    group: "trip",
    steps: [
      {
        target: "plan-calendar",
        area: "plan",
        title: "Tap Add this trip to my calendar",
        body: "It says what will happen, then opens the Calendar app. Choose Subscribe there once, and it follows every change.",
      },
    ],
  },
  {
    id: "trip-settings",
    title: "Change the trip’s name or dates",
    summary: "Both are in Trip settings",
    also: "rename date cover edit whole vacation delete",
    group: "trip",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Tap here, then Trip settings",
        body: "Change what you like and tap Save. Deleting the trip is in there as well, and it asks first.",
      },
    ],
  },
  {
    id: "build-outfit",
    title: "Build an outfit",
    summary: "Say what it’s for, then dress the figure",
    also: "clothes clothing dress shoes jewelry makeup wig accessories wear create new look closet",
    group: "outfits",
    steps: [
      {
        target: "outfits-add",
        area: "outfits",
        title: "Start an outfit",
        body: "Tap here, pick the day and the plan it’s for, or no plan, and tap Dress it. A name is optional: it goes by its plan until you give it one.",
      },
      {
        target: "outfit-figure",
        area: "outfits",
        title: "Tap an outfit to dress it",
        body: "Then tap the black plus at the top and type, like “black turtleneck”. It’s on the figure and the packing list at once.",
      },
      {
        area: "outfits",
        title: "Try pieces on",
        body: "Tap a part of the figure, like the legs, to see what else fits there. Swipe across it to flip through. Undo takes back the last change.",
      },
    ],
  },
  {
    id: "undressed",
    title: "See which plans need an outfit",
    summary: "And choose one on the spot",
    also: "empty missing hanger no clothes nothing to wear",
    group: "outfits",
    steps: [
      {
        target: "outfit-undressed",
        area: "outfits",
        title: "Look for an empty hanger",
        body: "Each one is a plan with nothing to wear yet. Tap it to pick an outfit you already have, or to start a new one.",
      },
    ],
  },
  {
    id: "change-outfit",
    title: "Change an outfit",
    summary: "Its pieces, name, plans and notes",
    also: "look clothes color edit swap shoes remove take off delete rename piece garment",
    group: "outfits",
    steps: [
      {
        target: "outfit-figure",
        area: "outfits",
        title: "Tap the outfit",
        body: "Tap or drag clothes on and off. Tap its name at the top for its plans and notes. Delete is behind the three dots there.",
      },
      {
        area: "outfits",
        title: "Change one piece",
        body: "Tap it on the figure, then Change beside its name. There you change things like its color or length. The pencil gives it a name of its own.",
      },
      {
        area: "outfits",
        title: "Take it off one plan",
        body: "Tap the outfit’s name at the top, then the three dots, then Not for that plan. The outfit stays, and you can undo it.",
      },
    ],
  },
  {
    id: "move-look",
    title: "Move an outfit to another day",
    summary: "Drag it there, and you can undo it",
    also: "look drag swap reschedule change",
    group: "outfits",
    steps: [
      {
        target: "outfit-figure",
        area: "outfits",
        title: "Drag the outfit to where it goes",
        body: "With a finger, hold it a moment first. Drop it on another day, or on a plan’s hanger to wear it there.",
      },
      {
        area: "outfits",
        title: "Or do it without dragging",
        body: "Tap the outfit, then its name at the top. Under Worn to, pick another day, a plan, or a time of day.",
      },
    ],
  },
  {
    id: "lock-look",
    title: "Keep a finished outfit as it is",
    summary: "Lock it, so nothing changes by accident",
    also: "look padlock accident freeze finish protect",
    group: "outfits",
    steps: [
      {
        target: "outfit-figure",
        area: "outfits",
        title: "Open it, then tap Lock",
        body: "It’s the brass padlock by the feet. Nothing goes on or comes off until you tap it again. Once everything is packed, it locks by itself.",
      },
    ],
  },
  {
    id: "swipe-looks",
    title: "Swipe through your outfits",
    summary: "One at a time, in the place you’ll wear it",
    also: "look carousel browse flip gallery all",
    group: "outfits",
    steps: [
      {
        target: "outfits-view",
        area: "outfits",
        title: "Choose Carousel here",
        body: "Swipe for the next outfit, or tap one in the row at the bottom. Tap the figure to change what’s worn, or a face at the top for someone else’s outfits.",
      },
    ],
  },
  {
    id: "pack-look",
    title: "Pack an outfit while you dress",
    summary: "Into the small suitcase beside the figure",
    also: "look clothes suitcase bag",
    group: "outfits",
    steps: [
      {
        target: "outfit-figure",
        area: "outfits",
        title: "Open it, then tap the suitcase",
        body: "It stands by the feet. Tap a piece to put it in, or “Pack all”, or drag pieces onto it. The last one shuts the suitcase and locks the outfit.",
      },
    ],
  },
  {
    id: "look-without-plan",
    title: "Add an outfit with no plan",
    summary: "Anywhere between getting up and bed",
    also: "look extra comfy pajamas sleep lounge",
    group: "outfits",
    steps: [
      {
        target: "outfits-view",
        area: "outfits",
        title: "Open one day",
        body: "Choose One day here, or tap a day’s name. The shelves become its morning, afternoon and evening.",
      },
      {
        area: "outfits",
        title: "Tap the plus on a shelf",
        body: "The outfit goes there, with no plan needed. To move it earlier or later, open it and tap its name at the top.",
      },
    ],
  },
  {
    id: "what-to-bring",
    title: "See what to bring",
    summary: "A list for your plans and the weather",
    also: "pack packing suggest suggestions list ideas weather checklist start essentials forgot forgotten missing",
    group: "packing",
    steps: [
      {
        target: "what-to-bring",
        area: "packing",
        title: "While your list is short",
        body: "Tap See what to bring on this page. It goes by your plans, the weather and how long you stay.",
      },
      {
        area: "packing",
        title: "Cross off, then add the rest",
        body: "The X takes a thing out. The button at the bottom adds all the rest at once, and Undo takes it back. Or tap things one by one.",
      },
      {
        area: "packing",
        title: "Forgot anything?",
        body: "It asks once more when five or fewer things are left to pack. Tap a picture to add it.",
      },
    ],
  },
  {
    id: "pack-fast",
    title: "Add things fast",
    summary: "Several at once, sorted for you",
    also: "pack packing item list toiletries medicine charger dictate type new",
    group: "packing",
    steps: [
      {
        target: "packing-add",
        area: "packing",
        title: "Tap here and type several",
        body: "Commas split them and numbers count them: “3 socks, charger, toothbrush”. By the box you say whose: “Each of us” gives everyone their own.",
      },
      {
        area: "packing",
        title: "Check where it goes",
        body: "The bag named by the box is a guess: a toothbrush goes in your toiletry bag. Tap it to choose another one.",
      },
      {
        area: "packing",
        title: "Or tap what this trip asks for",
        body: "Under the box are ideas for your weather and plans. A cross says not this trip. Lists, the first in that row, has ready-made ones, like Snow day.",
      },
    ],
  },
  {
    id: "swipe-to-pack",
    title: "Tap or slide to pack",
    summary: "Into the bag, and out again",
    also: "packing check tick off unpack take out undo mark done edit rename delete item",
    group: "packing",
    steps: [
      {
        target: "bag",
        area: "packing",
        title: "Tap a bag",
        body: "What’s in it shows right below, and under that what’s left to pack. Tap the bag again to close it.",
      },
      {
        area: "packing",
        title: "Tap a thing to pack it",
        body: "It goes in the bag you tapped. Tap Clothing, or another pile in the bag, to see each thing in it. Tap one there to take it out again. Undo puts it back.",
      },
      {
        area: "packing",
        title: "Tap Edit to change it",
        body: "It stands beside Undo after a tap. Change its name or its bag there, or delete it. Resting your finger on the thing, or a right-click, opens the same.",
      },
    ],
  },
  {
    id: "packing-list",
    title: "See it all as a list",
    summary: "By kind, by bag or by outfit",
    also: "checklist view sort group category item wearing",
    group: "packing",
    steps: [
      {
        target: "packing-views",
        area: "packing",
        title: "Tap here, then List",
        body: "Group by sorts it by kind, bag or person. By outfit shows each one with its own things.",
      },
      {
        area: "packing",
        title: "Swipe right to pack",
        body: "Swipe left to take it out. That’s for a phone or tablet. Tapping its box does the same everywhere.",
      },
      {
        area: "packing",
        title: "What you wear on the way",
        body: "The outfit for your ride there lies apart, under Wearing it there, and isn’t counted. Would you rather pack a piece? Tap it and pick a bag.",
      },
    ],
  },
  {
    id: "bags",
    title: "Put things in bags",
    summary: "One at a time, or several in one go",
    also: "suitcase luggage carry-on backpack purse tote duffel garment pocket pouch move change",
    group: "packing",
    steps: [
      {
        target: "bag",
        area: "packing",
        title: "Start with all your bags",
        body: "Tap a bag, then each thing that goes in it, or drag a thing onto a bag. Add a bag saves one for every trip. A small bag can lie in a suitcase: tap the suitcase.",
      },
      {
        target: "packing-views",
        area: "packing",
        title: "Tap here, then Pick several things",
        body: "Tap everything that goes in the same bag.",
      },
      {
        area: "packing",
        title: "Tap Move to…",
        body: "Pick a bag and a pocket. “Mark them packed too” ticks them off, because a tick means it’s in the bag.",
      },
    ],
  },
  {
    id: "hide-packed",
    title: "Hide what’s packed",
    summary: "See only what’s left",
    also: "filter left still to pack remaining unpacked",
    group: "packing",
    steps: [
      {
        target: "packing-views",
        area: "packing",
        title: "Tap here, then Show",
        body: "Pick Left to pack. A red dot on this button means some things are hidden. Everything shows them again.",
      },
    ],
  },
  {
    id: "repack",
    title: "Repack for the way home",
    summary: "The same list with fresh ticks",
    also: "return going back leave unpack souvenir",
    group: "packing",
    steps: [
      {
        target: "packing-views",
        area: "packing",
        title: "Tap here, then Pack to go home",
        body: "It’s there once the trip has begun. You get fresh ticks for the same list. The day before you leave, it also stands beside the count.",
      },
      {
        area: "packing",
        title: "Switch back whenever you like",
        body: "The same button brings back the way there. What you ticked for it is still ticked, and so is what you’ve packed to go home.",
      },
      {
        target: "packing-add",
        area: "packing",
        title: "Add what you got there",
        body: "Souvenirs and gifts go on the list for going home only. You can add them as soon as the trip starts.",
      },
    ],
  },
  {
    id: "check-out",
    title: "Leave nothing behind",
    summary: "The evening before, and the last look round",
    also: "checkout forgot forget hotel room souvenir last day leaving",
    group: "packing",
    steps: [
      {
        area: "plan",
        title: "The evening before, tap Pack up",
        body: "It’s beside “Check out” in your list of days. Tap The rest is packed, and what you need in the morning stays out.",
      },
      {
        area: "plan",
        title: "Before you go, tap each room",
        body: "Its light goes out once you’ve looked. Tap a room’s name to see each thing in it, or tap Everything’s in to be done at once.",
      },
      {
        area: "plan",
        title: "Take the souvenirs, too",
        body: "Tap Souvenir and type it in, like “Mug for Mom”. When everything’s in and you’re traveling on, Directions and your ticket are right there.",
      },
    ],
  },
  {
    id: "todos",
    title: "Keep a to-do list",
    summary: "What to sort out before you go",
    also: "todo task checklist reminder errand before due",
    group: "todos",
    steps: [
      {
        target: "help",
        area: "trip",
        title: "Tap here, then To-dos",
        body: "What to sort out before you go, in one list for the whole trip.",
      },
      {
        target: "todo-add",
        area: "todos",
        title: "Add one in a few words",
        body: "Like “Book the dog sitter Friday”. The day is when it’s due. Tap it on the list to say who does it.",
      },
    ],
  },
  {
    id: "looks-like",
    title: "Change how someone looks",
    summary: "Build, skin, hair and name",
    also: "avatar body character figure profile person skin tone",
    group: "anywhere",
    steps: [
      {
        target: "help",
        title: "Tap here, then Profile",
        body: "On your list of trips, Profile is right there. Tap the person you want to change.",
      },
      {
        title: "Swipe, slide and tap",
        body: "Swipe the figure for another build, slide the color for the skin, and tap the hair for other hair. The name is under the feet. It all saves itself.",
      },
    ],
  },
  {
    id: "home-screen",
    title: "Put it on your Home Screen",
    summary: "Open it like any app on an iPhone",
    also: "install download app icon shortcut add iphone",
    group: "anywhere",
    steps: [
      {
        target: "help",
        title: "Open your trips page in Safari",
        body: "In a trip, tap the title at the top, then All trips. Save that page, so the icon always opens on your trips.",
      },
      {
        title: "Tap Share",
        body: "The square with an arrow. If you don’t see it, open Safari’s own menu beside the address and it’s in there.",
      },
      {
        title: "Choose Add to Home Screen",
        body: "Then open your trip once from the new icon while you have signal, so it’s saved on the phone.",
      },
    ],
  },
  {
    id: REMINDERS,
    title: "Get told when it’s time to go",
    summary: "Reminders on your iPhone, if you want",
    also: "notification alert alarm push notify remind bell",
    group: "anywhere",
    steps: [
      {
        target: "help",
        title: "Tap here, then Profile",
        body: "Do this on your iPhone, in the app on your Home Screen. Further down that page, open Reminders and tap Turn on reminders.",
      },
      {
        title: "Lock your phone for the test",
        body: "If your iPhone asks, tap Allow, then lock it. A test arrives about 20 seconds later. If it doesn’t, that page says what to check.",
      },
      {
        title: "Pick what you want to hear",
        body: "Time to leave, the evening before, time to get ready. They need a signal, so use Clock to wake up, and Health for medicine you can’t miss.",
      },
    ],
  },
  {
    id: "no-signal",
    title: "Use it with no signal",
    summary: "What still works, and what waits",
    also: "offline wifi internet connection service airplane reception",
    group: "anywhere",
    steps: [
      {
        title: "Your whole trip is saved here",
        body: "Open it once while you’re connected. After that its days, outfits, bags and photos open on this device without a signal.",
      },
      {
        title: "Packing waits for a signal",
        body: "Tick things and put them in bags as usual, and tick at checkout. It’s sent once you’re connected. Other changes need a signal: the app says so and keeps your words.",
      },
    ],
  },
  {
    id: "invite",
    title: "Plan with someone",
    summary: "Add them and send one link",
    also: "share friend partner boyfriend girlfriend family together link join people person",
    group: "anywhere",
    steps: [
      {
        target: "help",
        title: "Tap Invite someone",
        body: "In a trip, it’s in the menu: tap the title at the top of a phone, or the trip’s name on a bigger screen.",
      },
      {
        title: "Add a name, then send the link",
        body: "Tap Send the link, or Copy the invite on a computer. Whoever opens it taps their own name and is in.",
      },
      {
        title: "Only for people coming along",
        body: "The link opens all your trips, not just this one, and anyone who has it can change them.",
      },
    ],
  },
];

/** What Help calls each group, in the order it lists them. */
export const GROUPS: { group: Guide["group"]; label: string }[] = [
  { group: "trip", label: "Trip" },
  { group: "outfits", label: "Outfits" },
  { group: "packing", label: "Packing" },
  { group: "todos", label: "To-dos" },
  { group: "anywhere", label: "Anywhere" },
];

/** The part of the app a screen belongs to. */
function groupOf(area: Area): Guide["group"] {
  switch (area) {
    case "plan":
    case "calendar":
    case "path":
    case "bookings":
    case "map":
      return "trip";
    default:
      return area;
  }
}

/** A how-to that only makes sense with a trip open: it has a step in an area. */
export const needsTrip = (guide: Guide) =>
  guide.steps.some((step) => step.area !== undefined);

/**
 * The Help list for someone standing in `area`: that area's how-tos first,
 * under "On this screen", then the rest group by group. With no trip open
 * only the how-tos that work anywhere are listed. `without` names the ones
 * for something this copy of the app doesn't have.
 */
export function helpList(
  area: Area | null,
  tripOpen: boolean,
  without: string[] = [],
): { label: string; guides: Guide[] }[] {
  const offered = HOW_TOS.filter(
    (guide) => (tripOpen || !needsTrip(guide)) && !without.includes(guide.id),
  );
  const group = area && groupOf(area);
  const here = offered.filter((guide) => guide.group === group);
  const sections = GROUPS.filter((section) => section.group !== group).map(
    ({ group, label }) => ({
      label,
      guides: offered.filter((guide) => guide.group === group),
    }),
  );
  return [{ label: "On this screen", guides: here }, ...sections].filter(
    (section) => section.guides.length > 0,
  );
}
