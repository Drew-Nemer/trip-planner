import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { frost } from "@/components/kit/day/frost";
import { LookAgain } from "@/features/accounts/look-again";
import { lookAgain } from "@/features/accounts/sign-in";
import { TicketPaper } from "@/features/bookings/ticket-paper";
import { SceneLoading } from "@/features/first-look/scene-loading";
import { ScenePage, SceneTitle } from "@/features/first-look/scene-page";
import { addGmailFinds, checkGmail } from "@/features/gmail/actions";
import { KeepChecked } from "@/features/gmail/checked";
import { FoundBookings } from "@/features/gmail/found-bookings";
import {
  GMAIL_CHECK,
  GMAIL_PATH,
  passFor,
  readCheck,
} from "@/features/gmail/google";
import {
  plansToOffer,
  readBookingEmails,
  type Unread,
} from "@/features/gmail/search";
import { wayBack } from "@/features/gmail/way-back";
import type { Scene } from "@/features/pictures/scenery";
import { sceneOfTrip } from "@/features/pictures/trip-scenery";
import { unbookedFor, withItsPlan } from "@/features/still-open/unbooked";
import { ticket } from "@/features/support/objects";
import {
  ScenePage as NotePage,
  SCENE_BUTTON,
  SCENE_QUIET,
} from "@/features/support/scene-page";
import { getTrip } from "@/features/trips/queries";
import { eachDay } from "@/lib/dates";
import { db, unwrap } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "From your Gmail" };

type Answer = Promise<{ code?: string; state?: string; again?: string }>;

const PANEL = cn(frost("open"), "rounded-[1.625rem] p-3");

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
    <Suspense fallback={<Looking />}>
      <Finds answer={searchParams} />
    </Suspense>
  );
}

/** Blank tickets where the found ones will lie. */
function Looking() {
  return (
    <SceneLoading>
      <SceneTitle size="small">Looking through your booking emails…</SceneTitle>
      <div
        aria-hidden
        className={cn(PANEL, "mt-4 flex animate-pulse flex-col gap-2.5")}
      >
        {["first", "second", "third"].map((ticket) => (
          <TicketPaper
            key={ticket}
            className="h-18.5 [--stub:3.25rem] lg:[--stub:3.25rem]"
            stub={null}
          >
            <span className="flex-1" />
          </TicketPaper>
        ))}
      </div>
    </SceneLoading>
  );
}

/** What came of the check when there is nothing to add, and the way back. */
function Note({
  title,
  scene,
  back,
  onAgain,
  unread = [],
  children,
}: {
  title: string;
  scene?: Scene;
  /** The trip. Without one it leads to the start. */
  back?: string;
  /** Asks Google once more, when that may help. */
  onAgain?: () => Promise<void>;
  unread?: Unread[];
  children: ReactNode;
}) {
  return (
    <NotePage
      scene={scene}
      objects={unread.length > 0 ? [] : [{ picture: ticket, width: 210 }]}
      title={title}
      actions={
        <>
          {onAgain && (
            <ActionButton action={onAgain} className={SCENE_BUTTON}>
              Try again
            </ActionButton>
          )}
          <Link
            href={back ?? "/"}
            className={onAgain ? SCENE_QUIET : SCENE_BUTTON}
          >
            {back ? "Back to your trip" : "Back to the start"}
          </Link>
        </>
      }
    >
      {children}
      <CouldNotRead unread={unread} />
    </NotePage>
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
    <section className={cn(PANEL, "mt-4 px-4 text-left text-sm font-medium")}>
      <h2 className="text-base font-bold">
        {one
          ? "One booking email couldn’t be read"
          : `${unread.length} booking emails couldn’t be read`}
      </h2>
      <ul className="mt-1.5 space-y-1.5">
        {unread.slice(0, MOST_NAMED).map((email, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, shown once
          <li key={at} className="as-typed break-words">
            <span className="font-bold">{email.sender}</span>
            {email.subject && `: ${email.subject}`}
          </li>
        ))}
      </ul>
      {unread.length > MOST_NAMED && (
        <p className="mt-1.5">and {unread.length - MOST_NAMED} more</p>
      )}
      <p className="mt-1.5 text-muted-foreground">
        {one ? "If it’s" : "If one is"} for this trip, copy the email, then tap
        the plus on your trip and paste it.
      </p>
    </section>
  );
}

async function Finds({ answer }: { answer: Answer }) {
  const { code, state } = await answer;
  const check = readCheck((await cookies()).get(GMAIL_CHECK)?.value);
  if (!check) {
    // A phone can leave the cookies out when it comes straight from Google.
    const asked = new URLSearchParams(await answer);
    const next = code && state && lookAgain(asked, 1);
    if (next) {
      return (
        <>
          <Looking />
          <LookAgain at={`${GMAIL_PATH}?${next}`} />
        </>
      );
    }
    return (
      <Note title="This check has run out">
        Open your trip and choose “Check my Gmail” again.
      </Note>
    );
  }
  const { spaceKey, tripId, planId, page } = check;
  const onAgain = checkGmail.bind(null, spaceKey, tripId, { planId, page });
  const [back, trip, scene] = await Promise.all([
    wayBack(check),
    getTrip(check.spaceKey, check.tripId),
    sceneOfTrip(check.spaceKey, check.tripId),
  ]);
  if (!code || state !== check.state) {
    return (
      <Note
        title="Gmail wasn’t checked"
        scene={scene}
        back={back}
        onAgain={onAgain}
      >
        Nothing was read and nothing changed. You can also paste a booking email
        behind the plus.
      </Note>
    );
  }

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
      <Note
        title="Gmail couldn’t be read just now"
        scene={scene}
        back={back}
        onAgain={onAgain}
      >
        Nothing changed. You can also paste a booking email behind the plus.
      </Note>
    );
  }

  const onThePlan = unwrap(
    await db(check.spaceKey)
      .from("activities")
      .select("*")
      .eq("trip_id", trip.id),
  );
  const { fresh, already } = plansToOffer(
    found.plans,
    around,
    onThePlan.filter(({ confirmation }) => confirmation !== null),
  );
  if (fresh.length === 0) {
    return (
      <Note
        title="No new bookings found"
        scene={scene}
        back={back}
        unread={found.unread}
      >
        <KeepChecked tripId={tripId} />
        {already > 0
          ? `The ${already === 1 ? "booking" : `${already} bookings`} in your Gmail for these days ${already === 1 ? "is" : "are"} already on the plan.`
          : `${found.emails} booking ${found.emails === 1 ? "email was" : "emails were"} looked at, and none is for this trip’s days.`}
      </Note>
    );
  }

  // The plan takes eight at a time; the rest turn up on the next check. The
  // one she looked for comes first.
  const offered = fresh
    .map((read) => {
      const plan = unbookedFor(onThePlan, read, check.planId);
      return { read, isIt: plan !== null && plan.id === check.planId };
    })
    .toSorted((a, b) => Number(b.isIt) - Number(a.isIt))
    .slice(0, 8)
    .map(({ read }) => withItsPlan(onThePlan, read, check.planId));
  return (
    <ScenePage scene={scene}>
      <SceneTitle size="small">From your Gmail</SceneTitle>
      {fresh.length > offered.length && (
        <p className="mt-1 text-center font-semibold text-pretty">
          The first {offered.length} of {fresh.length}. Check again after these
          for the rest.
        </p>
      )}
      <section
        className={cn(
          PANEL,
          "mt-4 flex flex-col gap-2.5 [--stick:calc(env(safe-area-inset-bottom)+0.625rem)]",
        )}
      >
        <FoundBookings
          bookings={offered}
          days={eachDay(trip.start_date, trip.end_date)}
          back={back}
          onAdd={addGmailFinds.bind(null, spaceKey, tripId, { planId, page })}
        />
      </section>
      <CouldNotRead unread={found.unread} />
      <KeepChecked tripId={tripId} />
    </ScenePage>
  );
}
