"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/kit/toast-store";
import { CoachMark, type Note, StepActions } from "./coach-mark";
import { type Guide as GuideWords, type Step, TOUR, WELCOME } from "./guides";
import { onHelpAsked } from "./help-button";
import { HelpPanel } from "./help-panel";
import { forgetMove, movedHere, noteMove, type Run } from "./move";
import { isIn, placeOf, stepHref } from "./place";
import { hasSeen, markSeen } from "./seen";
import { bringIntoView, canOfferTour, findTarget, isOffScreen } from "./target";
import { TourOffer } from "./tour-offer";

/** How often a trip is asked whether the tour can be offered on it yet. */
const OFFER_CHECK_MS = 900;
/** How long a step waits for its page before it shows without a pointer. */
const PATIENCE_MS = 4000;
/**
 * How long it waits for its control once the page is there. A trip may have
 * none yet, say no bags. One that comes later still gets the pointer.
 */
const PATIENCE_ARRIVED_MS = 1500;
/** The same for a step that moves nobody: its control is there already, or it isn't. */
const PATIENCE_IN_PLACE_MS = 400;
/** How often a step checks that its control is still where it was. */
const CHECK_EVERY_MS = 150;

/**
 * The guide, mounted once for the whole household. It does three things:
 * offers the tour once a trip has its first plan, opens Help
 * when any Help button asks, and walks a tour or a how-to one step at a time,
 * moving to the right area and pointing at the control each step names.
 *
 * It knows nothing about any screen. A screen only marks its controls (see
 * `MARKERS`), and the words live in `guides.ts`.
 */
export function Guide({ without }: { without: string[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const place = useMemo(() => placeOf(pathname), [pathname]);
  const spaceKey = place?.spaceKey ?? null;
  const tripId = place?.tripId ?? null;
  const area = place?.area ?? null;

  const [helpOpen, setHelpOpen] = useState(false);
  const [offering, setOffering] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  // The step on screen, once its control is found or it has stopped waiting.
  const [shown, setShown] = useState<{
    step: Step;
    target: HTMLElement | null;
  } | null>(null);

  useEffect(() => onHelpAsked(() => setHelpOpen(true)), []);

  // The step that opened this page, when the page was loaded as a whole. It
  // has been where it wanted to go, so it is shown here, wherever that is.
  const landed = useRef<Step>(null);
  useEffect(() => {
    const moved = movedHere();
    if (!moved) return;
    landed.current = moved.guide.steps[moved.index];
    setRun(moved);
  }, []);
  // The step that is on its way to another page. The address can change a
  // moment before the page is loaded as a whole, so what it noted down stays
  // until the next step.
  const moving = useRef<Step>(null);

  // Offer the tour until it is answered once on this device. The line is
  // there only while the page has room for it, so it comes and goes with it.
  useEffect(() => {
    if (area !== "trip" || hasSeen(TOUR.id)) return;
    const asking = setInterval(
      () => setOffering(!hasSeen(TOUR.id) && canOfferTour()),
      OFFER_CHECK_MS,
    );
    return () => {
      clearInterval(asking);
      setOffering(false);
    };
  }, [area]);

  const start = (guide: GuideWords) => {
    markSeen(TOUR.id);
    setOffering(false);
    setHelpOpen(false);
    landed.current = null;
    setRun({ guide, index: 0 });
  };
  const stop = () => {
    markSeen(TOUR.id);
    setOffering(false);
    forgetMove();
    setRun(null);
  };

  // Each step: go to its area, wait for its control, bring it into view.
  const step = run ? run.guide.steps[run.index] : null;
  useEffect(() => {
    if (step && step !== landed.current) landed.current = null;
    // A note already up for this step stays up while its screen arrives, so a
    // slow connection never makes it blink off and on again.
    setShown((was) => (step && was?.step === step ? was : null));
    if (!step) return;
    const show = (target: HTMLElement | null) => {
      if (target) bringIntoView(target);
      setShown({ step, target });
    };

    const home =
      step.area && spaceKey && tripId && !landed.current
        ? stepHref(step.area, spaceKey, tripId)
        : null;
    if (home && step.area && !isIn(step.area, area)) {
      if (run) noteMove(run, home);
      moving.current = step;
      router.push(home);
      // This runs again when the address changes. If it never does, the step
      // is still shown, just without its pointer.
      const stuck = setTimeout(() => show(null), PATIENCE_MS);
      return () => clearTimeout(stuck);
    }

    if (!landed.current && step !== moving.current) forgetMove();

    // One look is open, or the looks are a carousel: the shelves are the same
    // page, so this goes on below.
    const showing = new URLSearchParams(window.location.search);
    if (run && home && (showing.has("look") || showing.has("view"))) {
      noteMove(run, home);
      moving.current = step;
      router.push(home);
    }

    const marker = step.target;
    if (!marker) {
      show(null);
      return;
    }
    // Keep looking for as long as the step is up: the control may arrive
    // late on a slow connection, or be redrawn when the page refreshes.
    const since = Date.now();
    const patience = step.area ? PATIENCE_ARRIVED_MS : PATIENCE_IN_PLACE_MS;
    let pointingAt: HTMLElement | null | undefined;
    const check = () => {
      const found = findTarget(marker);
      const stillPatient = Date.now() - since < patience;
      if (!found && pointingAt === undefined && stillPatient) return;
      if (found !== pointingAt) {
        pointingAt = found;
        show(found);
      } else if (found && isOffScreen(found)) {
        // The page moved under the note, say when something above it loaded
        // late. A note must never point at something that cannot be seen.
        bringIntoView(found);
      }
    };
    check();
    const checking = setInterval(check, CHECK_EVERY_MS);
    return () => clearInterval(checking);
  }, [run, step, area, spaceKey, tripId, router]);

  let note: Note | null = null;
  if (run && shown && shown.step === step) {
    const { guide, index } = run;
    const count = guide.steps.length;
    note = {
      guide: guide.title,
      title: shown.step.title,
      body: shown.step.body,
      target: shown.target,
      actions: (
        <StepActions
          index={index}
          count={count}
          onBack={() => setRun({ guide, index: index - 1 })}
          onNext={() =>
            index + 1 < count ? setRun({ guide, index: index + 1 }) : stop()
          }
        />
      ),
    };
  }

  return (
    <>
      {helpOpen && (
        <HelpPanel
          area={area}
          tripOpen={tripId !== null}
          without={without}
          onPick={start}
          onClose={() => setHelpOpen(false)}
        />
      )}
      {offering && (
        <TourOffer
          onAccept={() => start(TOUR)}
          onDecline={() => {
            stop();
            toast(WELCOME.declined);
          }}
        />
      )}
      {run && <CoachMark note={note} onClose={stop} />}
    </>
  );
}
