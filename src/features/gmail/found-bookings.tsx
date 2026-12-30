"use client";

import { useRouter } from "next/navigation";
import { SeveralBookings } from "@/features/add-plan/several-bookings";
import type { Found, ToSave } from "@/features/confirmations/again";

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
  onAdd: (plans: ToSave[]) => Promise<unknown>;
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
