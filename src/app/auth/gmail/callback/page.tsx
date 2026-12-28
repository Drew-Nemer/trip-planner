import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { PasteConfirmation } from "@/features/confirmations/paste-confirmation";
import { addGmailFinds } from "@/features/gmail/actions";
import { GMAIL_CHECK, passFor, readCheck } from "@/features/gmail/google";
import {
  plansToOffer,
  readBookingEmails,
  type Unread,
} from "@/features/gmail/search";
import { getTrip } from "@/features/trips/queries";
import { APP_NAME } from "@/lib/app";
import { db, unwrap } from "@/lib/db";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "From your Gmail" };

type Answer = Promise<{ code?: string; state?: string }>;

/**
 * Where Google sends her back to after "Check my Gmail". Reads her likely
 * booking emails once, shows the plans found for her to keep or leave out,
 * and holds on to nothing else.
 */
export default function GmailFindsPage({
  searchParams,
}: {
  searchParams: Answer;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <p className="eyebrow">{APP_NAME}</p>
      <h1 className="mt-1 font-display text-4xl">From your Gmail</h1>
      <div className="mt-6">
        <Suspense
          fallback={
            <p aria-live="polite" className="text-muted-foreground">
              Looking through your booking emails…
            </p>
          }
        >
          <Finds answer={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

function Note({
  title,
  back,
  children,
}: {
  title: string;
  back: string;
  children: ReactNode;
}) {
  return (
    <>
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-muted-foreground">{children}</p>
      <Link href={back} className="btn btn-primary mt-5">
        {back === "/" ? "Back to the start" : "Back to the plan"}
      </Link>
    </>
  );
}

/** The most unread emails named; the rest are counted. */
const MOST_NAMED = 5;

/**
 * Booking emails that could not be read, by sender and subject, so that
 * none goes missing without a word. Nothing else of them is shown or kept.
 */
function CouldNotRead({ unread }: { unread: Unread[] }) {
  if (unread.length === 0) return null;
  const one = unread.length === 1;
  return (
    <section className="mt-8 border-t border-line pt-5">
      <h2 className="font-medium">
        {one
          ? "One booking email couldn’t be read"
          : `${unread.length} booking emails couldn’t be read`}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {one ? "If it is" : "If one is"} for this trip, open it in your mail,
        copy it, and paste it on the plan.
      </p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {unread.slice(0, MOST_NAMED).map((email, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, shown once
          <li key={at} className="as-typed break-words">
            <span className="font-medium">{email.sender}</span>
            {email.subject && `: ${email.subject}`}
          </li>
        ))}
      </ul>
      {unread.length > MOST_NAMED && (
        <p className="mt-2 text-sm text-muted-foreground">
          and {unread.length - MOST_NAMED} more
        </p>
      )}
    </section>
  );
}

async function Finds({ answer }: { answer: Answer }) {
  const { code, state } = await answer;
  const check = readCheck((await cookies()).get(GMAIL_CHECK)?.value);
  if (!check) {
    return (
      <Note title="This check has run out" back="/">
        Open your trip and choose “Check my Gmail” again.
      </Note>
    );
  }
  const back = routes.trip(check.spaceKey, check.tripId);
  if (!code || state !== check.state) {
    return (
      <Note title="Gmail wasn’t checked" back={back}>
        Nothing was read and nothing changed. You can try again from the plan,
        or paste a confirmation there instead.
      </Note>
    );
  }

  const trip = await getTrip(check.spaceKey, check.tripId);
  const around = { from: trip.start_date, to: trip.end_date };
  const found = await (async () => {
    try {
      const pass = await passFor(code, check);
      return pass ? await readBookingEmails(pass, around) : null;
    } catch (fault) {
      // The fault only; never an email or the pass.
      console.error(fault instanceof Error ? fault.message : "Gmail fault");
      return null;
    }
  })();
  if (!found) {
    return (
      <Note title="Gmail couldn’t be read just now" back={back}>
        Nothing changed. Try “Check my Gmail” again from the plan, or paste the
        confirmation there instead.
      </Note>
    );
  }

  const onThePlan = unwrap(
    await db(check.spaceKey)
      .from("activities")
      .select("confirmation, day, category, title, start_time")
      .eq("trip_id", trip.id)
      .not("confirmation", "is", null),
  );
  const { fresh, already } = plansToOffer(found.plans, around, onThePlan);
  if (fresh.length === 0) {
    return (
      <>
        <Note title="No new bookings found" back={back}>
          {already > 0
            ? `The ${already === 1 ? "booking" : `${already} bookings`} in your Gmail for these days ${already === 1 ? "is" : "are"} already on the plan.`
            : `${found.emails} booking ${found.emails === 1 ? "email was" : "emails were"} looked at, and none is for this trip’s days. If you have one, paste it on the plan instead.`}
        </Note>
        <CouldNotRead unread={found.unread} />
      </>
    );
  }

  // The plan takes eight at a time; the rest turn up on the next check.
  const offered = fresh.slice(0, 8);
  return (
    <>
      {fresh.length > offered.length && (
        <p className="mb-4 text-sm text-muted-foreground">
          {fresh.length} were found. Here are the first {offered.length}; check
          again after adding these for the rest.
        </p>
      )}
      <PasteConfirmation
        around={around}
        found={{ source: "your Gmail", plans: offered }}
        onAdd={addGmailFinds.bind(null, check.spaceKey, check.tripId)}
      />
      <p className="mt-6 text-sm text-muted-foreground">
        <Link href={back} className="underline underline-offset-2">
          Back to the plan without adding
        </Link>
      </p>
      <CouldNotRead unread={found.unread} />
    </>
  );
}
