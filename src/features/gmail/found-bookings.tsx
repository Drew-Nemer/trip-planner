"use client";

import { useRouter } from "next/navigation";
import { SeveralBookings } from "@/features/add-plan/several-bookings";
import type { Found } from "@/features/confirmations/again";
import type { ReadPlan } from "@/features/confirmations/read";

/** What her Gmail had for this trip, as tickets to keep or leave out. */
export function FoundBookings({
  bookings,
  days,
  back,
  onAdd,
}: {
  bookings: Found[];
  days: string[];
  /** The trip they are for. */
  back: string;
  onAdd: (plans: ReadPlan[]) => Promise<unknown>;
}) {
  const router = useRouter();
  return (
    <SeveralBookings
      bookings={bookings}
      note={null}
      days={days}
      onAdd={onAdd}
      onLeave={() => router.push(back)}
    />
  );
}
