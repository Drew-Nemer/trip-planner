"use client";

import {
  ArrowUpRight,
  Check,
  ListChecks,
  LocateFixed,
  type LucideIcon,
  Map as MapIcon,
  MapPin,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { Hanger, Suitcase } from "@/components/icons";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import {
  currentToast,
  dismissToast,
  toast,
  toastUndo,
} from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { sendForm } from "@/components/send-form";
import { PACK_WITHIN } from "@/features/board/stops";
import { choose, REFUSED_WORDS, turnOn } from "@/features/here/choice";
import { openRunningLate } from "@/features/late/open";
import type { Reach } from "@/features/leaving/taps";
import { openTripChecks } from "@/features/navigation/trip-settings";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import { addStop, deleteStop } from "@/features/stops/actions";
import { setTodoDone } from "@/features/todos/actions";
import type { Trip } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { NeedPicture } from "./need-picture";
import { type Need, type NeedAct, pileOf, roundOf, setAside } from "./needs";
import styles from "./needs.module.css";
import { keepAside, useAside } from "./use-aside";
import { useCardSwipe, type Way } from "./use-card-swipe";

/**
 * What stands at the foot of the page, so notices stand above it: the cards or
 * the closet's rail, and on a phone the row of the day's plans, alone or with
 * a card on top.
 */
const ROOM = { pile: "9rem", row: "10.75rem", both: "16.25rem" };

const ICONS: Record<NeedAct["does"], LucideIcon> = {
  place: MapPin,
  pack: Check,
  todo: Check,
  say: Check,
  locate: LocateFixed,
  map: MapIcon,
  open: ArrowUpRight,
  go: Suitcase,
  check: ListChecks,
};
const iconOf = ({ act, picture }: Need): LucideIcon =>
  (act.does === "open" && act.view === "outfits") || picture.of === "weather"
    ? Hanger
    : ICONS[act.does];

/** Whether the black button settles the card, or opens what does. */
const finishes = ({ act }: Need) =>
  act.does === "pack" || act.does === "todo" || act.does === "say";

/**
 * What needs her: on a computer up to three things side by side, on a phone
 * only what can't wait, on one slim card above the row of the day's plans. The
 * black button does it and Later puts it off, and so does a swipe to the right
 * and to the left. Nothing asks to confirm, everything can be undone, and with
 * nothing left the cards are gone and the day has the room.
 */
export function NeedsPile({
  spaceKey,
  trip,
  needs,
  today,
  sideBySide,
  isAway,
  onPack,
  onSay,
}: {
  spaceKey: string;
  trip: Pick<Trip, "id" | "start_date">;
  /** The soonest first. */
  needs: Need[];
  today: string;
  sideBySide: boolean;
  /** She is being dressed: the closet's rail is where the pile was. */
  isAway: boolean;
  /** Gives back what undoes it. */
  onPack: (itemId: string) => () => void;
  onSay: (reach: Reach) => void;
}) {
  const aside = useAside(trip.id);
  // Settled here, until the page has heard of it.
  const [settled, setSettled] = useState<readonly string[]>([]);
  const [flown, setFlown] = useState<{ need: Need; way: Way; dx: number }>();
  const calm = useReducedMotion();
  const openPlan = useOpenPlan();
  const section = useRef<HTMLElement>(null);
  const refocus = useRef(false);
  const putOff = useRef<number>(undefined);

  const pile = pileOf(
    needs.filter(({ id }) => !settled.includes(id)),
    aside,
    today,
  );
  const [begun, setBegun] = useState<readonly string[]>([]);
  const [undone, setUndone] = useState<readonly string[]>([]);
  const round = roundOf(pile, begun, aside, today, undone);
  if (round.begun.join() !== begun.join()) setBegun(round.begun);
  if (undone.length > 0 && round.begun === undone) setUndone([]);
  const shown = round.cards;
  const top = pile[0]?.id;
  const isThere = shown.length > 0;
  // A question can be left alone, so it is nothing to do.
  const due = shown.filter(({ once }) => !once).length;

  useEffect(() => {
    // One that comes up again later, unticked elsewhere, shows again.
    setSettled((before) => {
      const waiting = before.filter((id) => needs.some((one) => one.id === id));
      return waiting.length === before.length ? before : waiting;
    });
  }, [needs]);

  useEffect(() => {
    if (sideBySide && !isThere && !isAway) return;
    const page = document.documentElement.style;
    page.setProperty(
      "--tray",
      ROOM[sideBySide || isAway ? "pile" : isThere ? "both" : "row"],
    );
    return () => {
      page.removeProperty("--tray");
    };
  }, [isThere, isAway, sideBySide]);

  // With the keyboard, on to the next card.
  useEffect(() => {
    if (!refocus.current || !top) return;
    refocus.current = false;
    section.current
      ?.querySelector<HTMLElement>("[data-main]")
      ?.focus({ preventScroll: true });
  }, [top]);

  const settle = (id: string) => setSettled((before) => [...before, id]);
  /** Every Undo calls this: the cards are to be what they are now. */
  const asNow = () => setUndone(round.begun);
  const bringBack = (id: string) => {
    asNow();
    setSettled((before) => before.filter((one) => one !== id));
  };

  function fly(need: Need, way: Way, dx: number) {
    if (!calm && !sideBySide) setFlown({ need, way, dx });
  }

  function later(need: Need, dx = 0) {
    const { act, id, once } = need;
    if (act.does === "locate") {
      choose("off");
      fly(need, "left", dx);
      toast("Stays off. It’s in Settings on your profile", {
        action: {
          label: "Undo",
          onClick: () => {
            asNow();
            choose(null);
          },
        },
      });
      return;
    }
    const gone = !!once || pile.length === 1;
    keepAside(trip.id, setAside(aside, id, { today, gone }));
    fly(need, "left", dx);
    // Not there yet: what does that do to the rest of the day?
    if (act.does === "say" && act.step === "here" && openRunningLate()) return;
    const words = once
      ? "Won’t ask again"
      : gone
        ? "Put off until tomorrow"
        : "Put at the back of the pile";
    putOff.current = toast(act.does === "open" && once ? "Put away" : words, {
      action: {
        label: "Undo",
        onClick: () => {
          asNow();
          keepAside(trip.id, aside);
        },
      },
    });
  }

  function finish(need: Need, dx = 0) {
    const { act, id, title } = need;
    if (act.does === "pack") {
      const { piece } = act;
      const undo = onPack(piece.id);
      toastUndo({
        kind: "packed",
        words: (count) =>
          count === 1 ? `${piece.name}: packed` : `${count} packed`,
        undo: () => {
          asNow();
          undo();
        },
      });
    } else if (act.does === "say") {
      const { plan: planId, step, day, words } = act;
      const say = (reached: boolean) => onSay({ day, planId, step, reached });
      say(true);
      toastUndo({
        kind: id,
        words: () => words,
        undo: () => {
          asNow();
          say(false);
        },
      });
    } else if (act.does === "todo") {
      settle(id);
      const setDone = (done: boolean) =>
        saved(() => setTodoDone(spaceKey, act.id, done));
      toastUndo({
        kind: "todo-done",
        words: (count) => (count === 1 ? `${title}: done` : `${count} done`),
        undo: () => {
          bringBack(id);
          return setDone(false);
        },
      });
      const notice = currentToast()?.id;
      void setDone(true).then((worked) => {
        if (worked) return;
        bringBack(id);
        dismissToast(notice);
      });
    } else {
      return;
    }
    fly(need, "right", dx);
  }

  /** What the black button does, for the ones that are not a link. */
  function act(need: Need, dx = 0) {
    // Not over what opens now.
    if (!finishes(need) && putOff.current) dismissToast(putOff.current);
    if (need.act.does === "open") {
      openPlan(need.act.plan, need.act.view);
      if (need.once) {
        keepAside(trip.id, setAside(aside, need.id, { today, gone: true }));
      }
    } else if (need.act.does === "locate") void locate();
    else if (need.act.does === "check") openTripChecks();
    else finish(need, dx);
  }

  /** The phone asks now, and the card stays until it has an answer. */
  async function locate() {
    if (await turnOn()) {
      toast("Location is on", {
        action: { label: "Undo", onClick: () => choose("off") },
      });
    } else toast(REFUSED_WORDS);
  }

  async function addPlace(need: Need, place: string) {
    const form = new FormData();
    form.set("place", place);
    form.set("arrive_on", trip.start_date);
    return saved(async () => {
      const result = await sendForm(
        addStop.bind(null, spaceKey, trip.id),
        form,
      );
      // Thrown, so the box keeps what was typed and says it did not save.
      if (!result.ok) throw new Error(result.error);
      settle(need.id);
      const added = result.stop?.id;
      toast(`Going to ${place}`, {
        action: added
          ? {
              label: "Undo",
              onClick: async () => {
                bringBack(need.id);
                await saved(() => deleteStop(spaceKey, added));
              },
            }
          : undefined,
      });
    });
  }

  const farOff = daysBetween(today, trip.start_date) > PACK_WITHIN;
  if (!isThere && !flown) return null;
  return (
    <section
      ref={section}
      aria-label={due > 0 ? `${due} to do` : "Right now"}
      data-pile={isThere ? shown.length : undefined}
      data-foot={isThere ? "row" : undefined}
      data-away={isAway ? "" : undefined}
      inert={isAway}
      className={styles.pile}
      onClickCapture={({ detail }) => {
        // Pressed with a key, not with a finger or a mouse.
        refocus.current = detail === 0;
      }}
    >
      {isThere && (
        <>
          <ul className={styles.cards}>
            {shown.map((need, index) => (
              <li
                key={need.id}
                className={styles.slot}
                inert={index > 0 && !sideBySide}
              >
                <Card
                  need={need}
                  canSwipe={!sideBySide}
                  onAct={(dx) => act(need, dx)}
                  onLater={(dx) => later(need, dx)}
                  onPlace={(place) => addPlace(need, place)}
                />
              </li>
            ))}
          </ul>
          {/* One card says it all by itself. */}
          {due > 1 && sideBySide && (
            <span
              aria-hidden
              className={styles.tag}
              data-calm={farOff ? "" : undefined}
            >
              {due} to do
            </span>
          )}
        </>
      )}
      {flown && (
        <div
          key={`${flown.need.id}-${flown.way}`}
          aria-hidden
          inert
          className={styles.flown}
          data-way={flown.way}
          style={{ "--from": `${flown.dx}px` } as CSSProperties}
          onAnimationEnd={() => setFlown(undefined)}
        >
          <Card need={flown.need} way={flown.way} />
        </div>
      )}
    </section>
  );
}

const nothing = () => {};

/** One card. With `way` it only lies there, on its way out. */
function Card({
  need,
  way,
  canSwipe = false,
  onAct = nothing,
  onLater = nothing,
  onPlace,
}: {
  need: Need;
  way?: Way;
  canSwipe?: boolean;
  /** Told how far the card had been slid, if it was. */
  onAct?: (dx: number) => void;
  onLater?: (dx: number) => void;
  onPlace?: (place: string) => Promise<boolean>;
}) {
  const card = useRef<HTMLElement>(null);
  const main = useRef<HTMLAnchorElement>(null);
  const { act, title, line, button, picture, once: notNow = "Later" } = need;
  const isPlace = act.does === "place";
  const swipe = useCardSwipe({
    card,
    right: !isPlace,
    onSwipe: (to, dx) => {
      if (to === "left") onLater(dx);
      // A link is followed the way a tap on it is.
      else if (main.current) main.current.click();
      else onAct(dx);
    },
  });
  const Icon = iconOf(need);
  const words = (
    <>
      <Icon aria-hidden />
      <span>{button}</span>
    </>
  );
  const mainButton = {
    "data-main": "",
    className: cn("press", styles.button, styles.main),
  };
  const putOff = (
    <button
      type="button"
      aria-label={`${notNow}: ${title}`}
      className={cn("press", styles.button, styles.notNow)}
      onClick={() => onLater(0)}
    >
      <span>{notNow}</span>
      <X aria-hidden />
    </button>
  );
  return (
    <article
      ref={card}
      className={cn("glass", styles.card)}
      data-way={way}
      data-does={finishes(need) ? "finish" : "open"}
      data-place={isPlace ? "" : undefined}
      {...(canSwipe && swipe)}
    >
      <span className={styles.tint} />
      <span aria-hidden className={styles.picture}>
        <NeedPicture picture={picture} />
      </span>
      <div className={styles.words}>
        <h3 className={styles.title}>{title}</h3>
        {line && <p className={styles.line}>{line}</p>}
        {isPlace ? (
          <>
            {putOff}
            {onPlace && <PlaceForm button={button} onPlace={onPlace} />}
          </>
        ) : (
          <div className={styles.buttons}>
            {putOff}
            {act.does === "map" ? (
              <a
                ref={main}
                href={act.href}
                target="_blank"
                rel="noreferrer"
                {...mainButton}
              >
                {words}
              </a>
            ) : act.does === "go" ? (
              <Link ref={main} href={act.href} {...mainButton}>
                {words}
              </Link>
            ) : (
              <button
                type="button"
                aria-label={finishes(need) ? `${button}: ${title}` : undefined}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  onAct(0);
                }}
                {...mainButton}
              >
                {words}
              </button>
            )}
          </div>
        )}
      </div>
      <span aria-hidden className={styles.told}>
        <span>{words}</span>
        <span>{notNow}</span>
      </span>
    </article>
  );
}

function PlaceForm({
  button,
  onPlace,
}: {
  button: string;
  onPlace: (place: string) => Promise<boolean>;
}) {
  const [place, setPlace] = useState("");
  const [pending, startTransition] = useTransition();
  const typed = place.trim();
  return (
    <form
      className={styles.buttons}
      onSubmit={(event) => {
        event.preventDefault();
        if (typed && !pending) {
          startTransition(async () => {
            await onPlace(typed);
          });
        }
      }}
    >
      <input
        value={place}
        onChange={(event) => setPlace(event.target.value)}
        maxLength={120}
        aria-label="Where are you going?"
        placeholder="A town or a park"
        autoComplete="off"
        enterKeyHint="done"
        className={styles.input}
      />
      <button
        type="submit"
        disabled={pending || !typed}
        className={cn("press", styles.button, styles.main)}
      >
        {button}
      </button>
    </form>
  );
}
