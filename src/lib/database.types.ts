// Row shapes for the tables in supabase/migrations. Kept by hand so the
// category and status columns are typed as the exact values the database's
// check constraints allow, which the generated types widen to `string`.

export type ActivityCategory =
  | "travel"
  | "lodging"
  | "food"
  | "activity"
  | "photo"
  | "downtime"
  | "other";
export type ActivityStatus = "idea" | "planned" | "booked" | "done" | "skipped";
/** How a plan is reached. Labels and icons are in the travel feature. */
export type TravelMode =
  | "drive"
  | "ride"
  | "shuttle"
  | "bus"
  | "train"
  | "plane"
  | "ferry"
  | "walk";
export type PackingCategory =
  | "clothing"
  | "shoes"
  | "accessories"
  | "beauty"
  | "toiletries"
  | "health"
  | "electronics"
  | "documents"
  | "gear"
  | "other";

export type Space = {
  id: string;
  access_key: string;
  name: string;
  /** Keys, the alarm, who to call: what a pet sitter needs to know. */
  sitter_notes: string | null;
  /** Off hides pets on every trip. The pets and their lists are kept. */
  pets_on: boolean;
  /** Where trips start from: an address or a town, as typed. */
  home: string | null;
  home_lat: number | null;
  home_lon: number | null;
  /** The address the point was looked up for; no point means not found. */
  home_located_as: string | null;
  created_at: string;
};

/** A Google account a space is saved to, so its owner can sign back in. */
export type SpaceAccount = {
  space_id: string;
  user_id: string;
  email: string;
  /** Which person of the household the account is, once they have said. */
  person_id: string | null;
  created_at: string;
};

/** How a person's figure is drawn. Every part is optional. */
export type Avatar = {
  skin?: string;
  build?: string;
  hair?: { style?: string; color?: string };
};

export type PersonSex = "female" | "male" | "other";

export type Person = {
  id: string;
  space_id: string;
  name: string;
  avatar: Avatar | null;
  /** Optional, and kept instead of an age so it never goes out of date. */
  birth_year: number | null;
  /** Optional. */
  sex: PersonSex | null;
  created_at: string;
};

export type Trip = {
  id: string;
  space_id: string;
  name: string;
  start_date: string;
  end_date: string;
  notes: string | null;
  /** How long getting ready takes before going out, for "get ready from" times. */
  get_ready_minutes: number;
  /** The usual way of getting around on this trip. */
  travel_mode: TravelMode;
  /** Set while the household is packing to go home, null for the way out. */
  repacking_since: string | null;
  /** Off leaves pets out of this one trip. */
  pets_on: boolean;
  /** The scenery picked by hand, for a trip without stops. See `landsOf`. */
  scenery: string | null;
  created_at: string;
};

/** A place the trip passes through. It lasts until the next stop's arrival. */
export type Stop = {
  id: string;
  space_id: string;
  trip_id: string;
  place: string;
  arrive_on: string;
  /** The scenery picked by hand. Empty, the app picks. See `landsOf`. */
  scenery: string | null;
  created_at: string;
};

export type Activity = {
  id: string;
  space_id: string;
  trip_id: string;
  title: string;
  category: ActivityCategory;
  status: ActivityStatus;
  day: string;
  start_time: string | null;
  end_time: string | null;
  end_day: string | null;
  location: string | null;
  url: string | null;
  phone: string | null;
  confirmation: string | null;
  cost: number | null;
  notes: string | null;
  /** Where it is on the map, once looked up. */
  lat: number | null;
  lon: number | null;
  /** The search that `lat` and `lon` answer, kept even when nothing was found. */
  located_as: string | null;
  /** How this plan is reached, when it differs from the trip's usual way. */
  travel_mode: TravelMode | null;
  /** The journey there in minutes, as locked in by the traveller. */
  travel_minutes: number | null;
  /** When to set off, as locked in by the traveller. */
  leave_at: string | null;
  /** Time to spare on top of the journey, or null for what suits the way. */
  spare_minutes: number | null;
  /** What it takes to get in: a lift ticket, a pass, ID. */
  entry: string | null;
  /** Whether that is in hand. */
  entry_ready: boolean;
  /** Who goes, or null for everyone. Read it with `goersIn`. */
  goers: string[] | null;
  /** An idea on the shelf above the days, not on its day yet. */
  on_shelf: boolean;
  /** Where a plan with no time stands, in minutes. Only `byTime` reads it. */
  place_at: number | null;
  /** Where a journey ends, when `location` is where it leaves from. */
  arrives_at: string | null;
  /**
   * It happens where they are staying, or at home. The address is then read
   * from there, by `fillPlaces`, and never kept with the plan.
   */
  goes_to: "stay" | "home" | null;
  /** What a skipped plan was before. */
  skipped_from: Exclude<ActivityStatus, "skipped"> | null;
  /** The last day the booking can be cancelled for free, and the hour if known. */
  cancel_day: string | null;
  cancel_time: string | null;
  created_at: string;
};

/** The drive between two points, each written "lat,lon". */
export type TravelLeg = {
  space_id: string;
  origin: string;
  destination: string;
  minutes: number;
  meters: number;
  /**
   * The shape of the road, for drawing it on the map: an encoded polyline
   * with five decimals. Null until somebody looked at it there.
   */
  path: string | null;
  created_at: string;
};

/** Where a piece is worn, head to toe. Labels are in the outfits feature. */
export type GarmentSlot =
  | "beauty"
  | "layer"
  | "dress"
  | "top"
  | "bottom"
  | "under"
  | "shoes"
  | "bag"
  | "accessory"
  | "extra";

export type PackingItem = {
  id: string;
  space_id: string;
  trip_id: string;
  name: string;
  category: PackingCategory;
  person_id: string | null;
  /** The bag it is in, or is meant for. Null is "not in a bag yet". */
  bag_id: string | null;
  /** That bag's name, kept in step with `bag_id` for readers that only show it. */
  bag: string | null;
  /** The pocket or compartment of the bag, when someone says. */
  pocket: string | null;
  /** Facts only some kinds of item have. Read through `detailsOf`. */
  details: Record<string, unknown>;
  /** As written on the label: "M", "8", "32x30". */
  size: string | null;
  /** Set only when the name alone does not say where it is worn. */
  slot: GarmentSlot | null;
  /**
   * What someone changed about how it is drawn, such as its neckline or
   * colour. Null when its name says it all. `croquis/details.ts` reads it.
   */
  look: Record<string, string> | null;
  quantity: number;
  /** Ticked for the way out. Going home has its own tick, below. */
  packed: boolean;
  packed_at: string | null;
  /** How it was accounted for on the way home. Null is "not yet". */
  home: "packed" | "used_up" | "left" | "worn" | null;
  home_at: string | null;
  /** Got on the trip: only on the list for going home. */
  home_only: boolean;
  created_at: string;
  /**
   * Not saved: they have it on when they leave, so nobody packs it. Read
   * through `isToPack`. `listPackingItems` says it, from the outfits.
   */
  wearing?: true;
};

/** A bag the household owns. It lives on between trips. */
export type Bag = {
  id: string;
  space_id: string;
  /** Null means the bag is shared. */
  person_id: string | null;
  name: string;
  /** One of the app's kinds of bag; see the packing feature. */
  kind: string;
  /** One of the app's named colours, or null for plain. */
  color: string | null;
  /** Pocket names, in the order they are shown. */
  pockets: string[];
  created_at: string;
};

/** A bag that is coming on a trip. */
export type TripBag = {
  trip_id: string;
  bag_id: string;
  space_id: string;
  /** The bag it lies in on this trip, or null when it goes by itself. */
  inside: string | null;
  created_at: string;
};

/**
 * Something ticked off on a day of leaving a place. Exactly one of `place`,
 * `item_id` and `plan_id` (with its `step`) is set; see the leaving feature.
 */
export type LeavingTick = {
  id: string;
  space_id: string;
  trip_id: string;
  leave_on: string;
  /** A spot in the room that was looked at. */
  place: string | null;
  /** A thing that is back in the bag, on a move in the middle of a trip. */
  item_id: string | null;
  plan_id: string | null;
  /** How far along that plan's journey they are. */
  step: string | null;
  created_at: string;
};

export type Todo = {
  id: string;
  space_id: string;
  trip_id: string;
  title: string;
  person_id: string | null;
  due_date: string | null;
  done: boolean;
  done_at: string | null;
  notes: string | null;
  created_at: string;
};

export type TimeOfDay =
  | "morning"
  | "daytime"
  | "afternoon"
  | "evening"
  | "travel";

export type OutfitRow = {
  id: string;
  space_id: string;
  trip_id: string;
  /** What someone called it, if they did. Screens show `Outfit.name`. */
  name: string | null;
  person_id: string | null;
  /** When it is worn, for a look that goes with a day more than with one plan. */
  day: string | null;
  time_of_day: TimeOfDay | null;
  /** Its place among that day's plans, in minutes after midnight. Never shown. */
  day_place: number | null;
  /** How many choices it has, 1 to 3: A, B and C. */
  choice_count: number;
  /** The choice picked for the day, or null while A counts. */
  chosen_choice: number | null;
  /** Closed by hand. Ask `isLocked`, which also counts a packed look. */
  locked: boolean;
  styling: string | null;
  inspo: string | null;
  notes: string | null;
  created_at: string;
};

/**
 * An outfit as the app shows it. `name` always says something: the name it
 * was given or, without one, the plan it is for or its main pieces.
 */
export type Outfit = OutfitRow & {
  name: string;
  /** The name someone gave it. */
  own_name: string | null;
  /** Its main pieces, "Black turtleneck, Wide-leg jeans". */
  look: string | null;
};

export type OutfitItem = {
  outfit_id: string;
  packing_item_id: string;
  space_id: string;
  /** Drawing choices a person corrected for this piece, or null. */
  cut: Record<string, string> | null;
  /** The choices it is worn in, 1 for A. Null means all of them. */
  choices: number[] | null;
};

export type OutfitActivity = {
  outfit_id: string;
  activity_id: string;
  space_id: string;
};

export type PetKind =
  | "cat"
  | "dog"
  | "rabbit"
  | "small"
  | "bird"
  | "fish"
  | "reptile"
  | "other";
/** A pet's two standing lists: left out for a sitter, or packed to come along. */
export type PetList = "sitter" | "travel";
/** What happens to a pet on one trip. */
export type PetCare = "sitter" | "along" | "skip";

/** A pet belongs to the household, so it is there on every trip. */
export type Pet = {
  id: string;
  space_id: string;
  name: string;
  kind: PetKind;
  feeding: string | null;
  medication: string | null;
  vet: string | null;
  notes: string | null;
  /** On a trip where nobody has said. Empty is with a sitter. */
  usual_care?: PetCare | null;
  created_at: string;
};

export type PetItem = {
  id: string;
  space_id: string;
  pet_id: string;
  name: string;
  list: PetList;
  created_at: string;
};

/** No row for a pet on a trip means a sitter looks after it. */
export type TripPet = {
  trip_id: string;
  pet_id: string;
  space_id: string;
  care: PetCare;
};

/** A row means the thing is ready for that trip. */
export type TripPetCheck = {
  trip_id: string;
  pet_item_id: string;
  space_id: string;
  checked_at: string;
};

/** A problem with the plan that somebody has looked at and is happy with. */
export type QuietCheck = {
  trip_id: string;
  space_id: string;
  /** The finding's `key`. */
  key: string;
  created_at: string;
};

/** One picture kept with a plan. Lists read when it changed, never the picture. */
export type PlanPhoto = {
  activity_id: string;
  /** What the plan looks like, or its ticket. A plan can have one of each. */
  kind: "photo" | "ticket";
  space_id: string;
  trip_id: string;
  /** The bytes, written the way Postgres does: `\x` and then hex. */
  picture: string;
  type: "image/jpeg" | "image/webp" | "image/png";
  /** One from an email never replaces one that was added. */
  source: "added" | "email";
  changed_at: string;
  /** When it was taken off, or its plan was deleted. */
  left_at: string | null;
};

/** What was said about a plan before it was deleted, such as "We're here". */
export type SaidThen = Pick<LeavingTick, "leave_on" | "step" | "created_at">;

/** A plan that was deleted, and everything it needs to come back. */
export type DeletedPlan = {
  /** The id the plan had, and gets again. */
  id: string;
  space_id: string;
  trip_id: string;
  /** What was said about it is in here too, when there was any. */
  plan: Omit<Activity, "space_id"> & { said?: SaidThen[] };
  /** The outfits that were picked for it. */
  outfits: string[];
  deleted_at: string;
};

/** Columns the database fills in when an insert leaves them out. */
type Table<Row, Defaulted extends keyof Row> = {
  Row: Row;
  Insert: Omit<Row, Defaulted> & Partial<Pick<Row, Defaulted>>;
  Update: Partial<Row>;
  Relationships: [];
};

type Generated = "id" | "created_at";

/** A phone that asked for reminders, in one household. */
export type PushDevice = {
  id: string;
  space_id: string;
  /** Where its browser takes messages, and the keys that seal them. */
  endpoint: string;
  p256dh: string;
  auth: string;
  kinds: ReminderKind[];
  /** Whose phone it is, when somebody has said. */
  person_id: string | null;
  /** The zone it was in when last opened. */
  time_zone: string | null;
  tested_at: string | null;
  seen_at: string;
  /** When its browser said the address no longer works. */
  gone_at: string | null;
  created_at: string;
};

/**
 * "leave": ten minutes before leaving. "evening": the evening before.
 * "ready": ten minutes before getting dressed for a plan with a look.
 */
export type ReminderKind = "leave" | "evening" | "ready";

/** One thing to say at one moment. The database sends it when it is due. */
export type Reminder = {
  id: string;
  space_id: string;
  trip_id: string;
  activity_id: string;
  kind: ReminderKind;
  send_at: string;
  useless_after: string;
  title: string;
  body: string;
  /** The page a tap opens, inside the household. */
  path: string;
  claimed_at: string | null;
  claimed_by: string | null;
  tries: number;
  sent_at: string | null;
  failed_at: string | null;
  created_at: string;
};

/** A copy of the household, kept in case something has to come back. */
export type SpaceSnapshot = {
  id: string;
  space_id: string;
  taken_at: string;
  reason: string;
  data: unknown;
};

export type Database = {
  public: {
    Tables: {
      spaces: Table<
        Space,
        | Generated
        | "sitter_notes"
        | "pets_on"
        | "home"
        | "home_lat"
        | "home_lon"
        | "home_located_as"
      >;
      space_accounts: Table<
        SpaceAccount,
        "user_id" | "email" | "person_id" | "created_at"
      >;
      people: Table<Person, Generated | "avatar" | "birth_year" | "sex">;
      trips: Table<
        Trip,
        | Generated
        | "notes"
        | "get_ready_minutes"
        | "travel_mode"
        | "repacking_since"
        | "pets_on"
        | "scenery"
      >;
      stops: Table<Stop, Generated | "scenery">;
      activities: Table<
        Activity,
        | Generated
        | "category"
        | "status"
        | "start_time"
        | "end_time"
        | "end_day"
        | "location"
        | "url"
        | "phone"
        | "confirmation"
        | "cost"
        | "notes"
        | "lat"
        | "lon"
        | "located_as"
        | "travel_mode"
        | "travel_minutes"
        | "leave_at"
        | "spare_minutes"
        | "entry"
        | "entry_ready"
        | "goers"
        | "on_shelf"
        | "place_at"
        | "arrives_at"
        | "goes_to"
        | "skipped_from"
        | "cancel_day"
        | "cancel_time"
      >;
      travel_legs: Table<TravelLeg, "created_at" | "path">;
      quiet_checks: Table<QuietCheck, "created_at">;
      packing_items: Table<
        PackingItem,
        | Generated
        | "category"
        | "person_id"
        | "bag_id"
        | "bag"
        | "pocket"
        | "details"
        | "size"
        | "slot"
        | "look"
        | "quantity"
        | "packed"
        | "packed_at"
        | "home"
        | "home_at"
        | "home_only"
      >;
      bags: Table<Bag, Generated | "person_id" | "kind" | "color" | "pockets">;
      trip_bags: Table<TripBag, "created_at" | "inside">;
      leaving_ticks: Table<
        LeavingTick,
        Generated | "place" | "item_id" | "plan_id" | "step"
      >;
      todos: Table<
        Todo,
        Generated | "person_id" | "due_date" | "done" | "done_at" | "notes"
      >;
      outfits: Table<
        OutfitRow,
        | Generated
        | "name"
        | "person_id"
        | "day"
        | "time_of_day"
        | "day_place"
        | "choice_count"
        | "chosen_choice"
        | "locked"
        | "styling"
        | "inspo"
        | "notes"
      >;
      outfit_items: Table<OutfitItem, "cut" | "choices">;
      outfit_activities: Table<OutfitActivity, never>;
      pets: Table<
        Pet,
        Generated | "kind" | "feeding" | "medication" | "vet" | "notes"
      >;
      pet_items: Table<PetItem, Generated>;
      trip_pets: Table<TripPet, never>;
      trip_pet_checks: Table<TripPetCheck, "checked_at">;
      space_snapshots: Table<
        SpaceSnapshot,
        "id" | "taken_at" | "reason" | "data"
      >;
      plan_photos: Table<
        PlanPhoto,
        "kind" | "source" | "changed_at" | "left_at"
      >;
      deleted_plans: Table<DeletedPlan, "outfits" | "deleted_at">;
      push_devices: Table<
        PushDevice,
        | Generated
        | "kinds"
        | "person_id"
        | "time_zone"
        | "tested_at"
        | "seen_at"
        | "gone_at"
      >;
      reminders: Table<
        Reminder,
        | Generated
        | "body"
        | "claimed_at"
        | "claimed_by"
        | "tries"
        | "sent_at"
        | "failed_at"
      >;
    };
    Views: Record<never, never>;
    Functions: {
      export_space: { Args: Record<never, never>; Returns: unknown };
      take_snapshot: { Args: { reason?: string }; Returns: string | null };
      add_from_copy: { Args: { tables: object }; Returns: unknown };
      restore_space: { Args: { data: object }; Returns: unknown };
      save_outfit_choices: {
        Args: {
          for_outfit: string;
          count_before: number;
          new_count: number;
          new_chosen: number | null;
          pieces: { packing_item_id: string; choices: number[] | null }[];
          gone: string[];
        };
        Returns: boolean;
      };
      /** What to send, against a code that works once. Null without one. */
      claim_reminders: { Args: { batch: string }; Returns: unknown };
      settle_reminders: {
        Args: {
          batch: string;
          sent: string[];
          again: string[];
          failed: string[];
          gone: string[];
        };
        Returns: undefined;
      };
      /** Whether someone is a tester of the app. Null for everyone else. */
      recording: { Args: { person: string | null }; Returns: unknown };
      record_steps: {
        Args: { person: string | null; steps: object[] };
        Returns: boolean;
      };
      set_recording: {
        Args: { person: string | null; is_on: boolean };
        Returns: undefined;
      };
      forget_steps: { Args: { person: string | null }; Returns: undefined };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
