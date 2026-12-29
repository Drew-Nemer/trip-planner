"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@/components/kit/toast-store";
import { CoachMark, type Note, StepActions } from "./coach-mark";
import { type Guide as GuideWords, type Step, TOUR, WELCOME } from "./guides";
import { onHelpAsked } from "./help-button";
import { HelpPanel } from "./help-panel";
import { isIn, placeOf, stepHref } from "./place";
import { hasSeen, markSeen } from "./seen";
import { bringIntoView, findTarget, isOccupied, isOffScreen } from "./target";

/** A beat after a trip opens before the tour is offered, so the page is there first. */
const OFFER_AFTER_MS = 900;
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
 * offers the tour the first time a trip is opened on a device, opens Help
 * when any Help button asks, and walks a tour or a how-to one step at a time,
 * moving to the right area and pointing at the control each step names.
 *
 * It knows nothing about any screen. A screen only marks its controls (see
 * `MARKERS`), and the words live in `guides.ts`.
 */
export function Guide() {
  const pathname = usePathname();
  const router = useRouter();
  const place = useMemo(() => placeOf(pathname), [pathname]);
  const spaceKey = place?.spaceKey ?? null;
  const tripId = place?.tripId ?? null;
  const area = place?.area ?? null;

  const [helpOpen, setHelpOpen] = useState(false);
  const [offering, setOffering] = useState(false);
  const [run, setRun] = useState<{ guide: GuideWords; index: number } | null>(
    null,
  );
  // The step on screen, once its control is found or it has stopped waiting.
  const [shown, setShown] = useState<{
    step: Step;
    target: HTMLElement | null;
  } | null>(null);

  useEffect(() => onHelpAsked(() => setHelpOpen(true)), []);

  // The first time one of a trip's areas is opened on this device, offer the
  // tour. Whatever the answer, it is never offered again. Someone who is
  // already doing something is left alone and asked on the next page instead.
  useEffect(() => {
    if (area === null || hasSeen(TOUR.id)) return;
    let busy = false;
    const began = () => {
      busy = true;
    };
    window.addEventListener("pointerdown", began, true);
    window.addEventListener("keydown", began, true);
    const timer = setTimeout(() => {
      if (!busy && !isOccupied()) setOffering(true);
    }, OFFER_AFTER_MS);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", began, true);
      window.removeEventListener("keydown", began, true);
    };
  }, [area]);

  const start = (guide: GuideWords) => {
    markSeen(TOUR.id);
    setOffering(false);
    setHelpOpen(false);
    setRun({ guide, index: 0 });
  };
  const stop = () => {
    markSeen(TOUR.id);
    setOffering(false);
    setRun(null);
  };

  // Each step: go to its area, wait for its control, bring it into view.
  const step = run ? run.guide.steps[run.index] : null;
  useEffect(() => {
    // A note already up for this step stays up while its screen arrives, so a
    // slow connection never makes it blink off and on again.
    setShown((was) => (step && was?.step === step ? was : null));
    if (!step) return;
    const show = (target: HTMLElement | null) => {
      if (target) bringIntoView(target);
      setShown({ step, target });
    };

    const home =
      step.area && spaceKey && tripId
        ? stepHref(step.area, spaceKey, tripId)
        : null;
    if (home && step.area && !isIn(step.area, area)) {
      router.push(home);
      // This runs again when the address changes. If it never does, say with
      // no signal, the step is still shown, just without its pointer.
      const stuck = setTimeout(() => show(null), PATIENCE_MS);
      return () => clearTimeout(stuck);
    }

    // One look is open, or the looks are a carousel: the shelves are the same
    // page, so this goes on below.
    const showing = new URLSearchParams(window.location.search);
    if (home && (showing.has("look") || showing.has("view"))) router.push(home);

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
  }, [step, area, spaceKey, tripId, router]);

  let note: Note | null = null;
  if (offering) {
    note = {
      eyebrow: "Welcome",
      title: WELCOME.title,
      body: WELCOME.body,
      target: null,
      actions: (
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              stop();
              toast(WELCOME.declined);
            }}
          >
            {WELCOME.decline}
          </button>
          <button
            type="button"
            data-primary
            className="btn btn-primary"
            onClick={() => start(TOUR)}
          >
            {WELCOME.accept}
          </button>
        </div>
      ),
    };
  } else if (run && shown && shown.step === step) {
    const { guide, index } = run;
    const count = guide.steps.length;
    note = {
      eyebrow: guide.title,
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
          onPick={start}
          onClose={() => setHelpOpen(false)}
        />
      )}
      {(offering || run) && <CoachMark note={note} onClose={stop} />}
    </>
  );
}
