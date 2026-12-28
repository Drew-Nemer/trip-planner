import {
  BedDouble,
  Camera,
  Coffee,
  type LucideIcon,
  MapPin,
  Navigation,
  Ticket,
  Utensils,
} from "lucide-react";
import type { ActivityCategory, ActivityStatus } from "@/lib/database.types";

export const ACTIVITY_CATEGORIES: Record<
  ActivityCategory,
  { label: string; icon: LucideIcon; tint: string }
> = {
  travel: {
    label: "Travel",
    icon: Navigation,
    tint: "bg-sky-100 text-sky-800",
  },
  lodging: {
    label: "Stay",
    icon: BedDouble,
    tint: "bg-violet-100 text-violet-800",
  },
  food: {
    label: "Food",
    icon: Utensils,
    tint: "bg-orange-100 text-orange-800",
  },
  activity: {
    label: "Activity",
    icon: Ticket,
    tint: "bg-emerald-100 text-emerald-800",
  },
  photo: {
    label: "Photo spot",
    icon: Camera,
    tint: "bg-pink-100 text-pink-800",
  },
  downtime: {
    label: "Downtime",
    icon: Coffee,
    tint: "bg-amber-100 text-amber-800",
  },
  other: { label: "Other", icon: MapPin, tint: "bg-stone-200 text-stone-700" },
};

export const ACTIVITY_CATEGORY_VALUES = Object.keys(
  ACTIVITY_CATEGORIES,
) as ActivityCategory[];

export const ACTIVITY_STATUSES: Record<ActivityStatus, string> = {
  idea: "Maybe",
  planned: "Planned",
  booked: "Booked",
  done: "Done",
  skipped: "Skipped",
};

export const ACTIVITY_STATUS_VALUES = Object.keys(
  ACTIVITY_STATUSES,
) as ActivityStatus[];
