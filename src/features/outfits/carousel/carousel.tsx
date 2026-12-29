"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  type MouseEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { DARK_SCENE, frost } from "@/components/kit/day";
import { SheetPanel } from "@/components/sheet";
import { AddAnything } from "@/features/add-plan/add-anything";
import { TitleStrip } from "@/features/navigation/title-strip";
import type { MenuProps } from "@/features/navigation/trip-menus";
import { Keep } from "@/features/navigation/trip-place";
import { ViewButton } from "@/features/schedule/view-button";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { CHOICE_LETTERS } from "../choices";
import { carouselHref, EVERYONE, shelvesHref } from "../wardrobe/hrefs";
import { ToPack } from "../wardrobe/to-pack";
import { viewChoices } from "../wardrobe/view-choices";
import styles from "./carousel.module.css";
import { FADE_MS } from "./glide";
import { LookRow } from "./look-row";
import { Scene, type Showing } from "./scene";
import { placeNamed, type SlideInPlace } from "./slides";
import { useGlide } from "./use-glide";
import { type Face, Whose } from "./whose";

/**
 * Every look of the trip, one at a time, in the place it is worn. A swipe,
 * the arrows or the row at the bottom go to the next one, and what is behind
 * her goes along. A tap on her opens the look on the stage, to change it.
 */
export function Carousel({
  slides,
  opensOn,
  faces,
  who,
  menu,
}: {
  /** At least one. */
  slides: SlideInPlace[];
  /** Where to start when the address does not name one of them. */
  opensOn: number;
  /** Everybody in the household who can be looked at. */
  faces: Face[];
  /** Whose looks they are: a person's id, `EVERYONE`, or nobody by name. */
  who: string | null;
  /** The trip's own menu, behind the title. */
  menu: MenuProps;
}) {
  const { spaceKey, tripId } = menu;
  const stage = useRef<HTMLElement>(null);
  const [showing, setShowing] = useState<Showing>({});
  /** The place whose look is being chosen, by its key. */
  const [choosing, setChoosing] = useState<string | null>(null);
  // The address says where to be, and is kept up to date below. Coming back
  // here, only the browser knows it: what the server read is from before.
  const search = useSearchParams();
  const named = placeNamed(slides, search.get("at"));
  const place = named >= 0 ? named : opensOn;
  const glide = useGlide(stage, {
    of: slides,
    opensOn: place,
    onTurn: (by) => turn(by),
  });
  const { rest, near, leaving } = glide;

  // The looks changed: another person's, or one that was just chosen.
  const [known, setKnown] = useState(slides);
  if (known !== slides) {
    setKnown(slides);
    glide.show(place);
    // One was just chosen for it.
    if (!slides.some((one) => one.key === choosing && one.chooser)) {
      setChoosing(null);
    }
  }

  const slide = slides[near] ?? slides[0];
  const several = slide.dressed.find(({ choices }) => choices.length > 1);
  const chosen = several && (showing[several.outfitId] ?? several.counts);

  function choose(choice: number) {
    if (!several || choice < 0 || choice >= several.choices.length) return;
    setShowing({ ...showing, [several.outfitId]: choice });
  }
  const turn = (by: 1 | -1) => chosen !== undefined && choose(chosen + by);

  // The address says where she is, so that going back returns here.
  const { key } = slides[rest] ?? slides[0];
  useEffect(() => {
    const isHere = search.get("view") === "carousel";
    if (!isHere || search.get("at") === key) return;
    const query = new URLSearchParams(search);
    query.set("at", key);
    window.history.replaceState(null, "", `?${query}`);
  }, [key, search]);

  // Whoever got to her by the keyboard stays on the one in the middle.
  useLayoutEffect(() => {
    const held = document.activeElement?.closest('[data-is="look"]');
    if (!held || !stage.current?.contains(held)) return;
    stage.current
      .querySelector<HTMLElement>(
        `[data-is="look"][data-at="${rest}"] :is(a, button)`,
      )
      ?.focus({ preventScroll: true });
  }, [rest]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    const isElsewhere =
      target instanceof Element &&
      target.closest("input, textarea, select, dialog, [role=menu]");
    if (isElsewhere || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const to: Record<string, () => void> = {
      ArrowLeft: () => glide.step(-1),
      ArrowRight: () => glide.step(1),
      ArrowUp: () => turn(-1),
      ArrowDown: () => turn(1),
      Home: () => glide.goTo(0),
      End: () => glide.goTo(slides.length - 1),
    };
    if (!to[event.key] || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    to[event.key]();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** A tap on a look at the side goes there; the end of a swipe does nothing. */
  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const look = event.target.closest<HTMLElement>('[data-is="look"]');
    if (!look) return;
    const at = Number(look.dataset.at);
    if (!glide.hasSwiped() && at === rest && at === near) return;
    event.preventDefault();
    event.stopPropagation();
    if (!glide.hasSwiped()) glide.goTo(at);
  };

  const nextTo = (at: number, which: "before" | "after") =>
    slides[at] && {
      name: slides[at].title,
      label: `The look ${which}, ${slides[at].title}, ${slides[at].when}`,
      onPick: () => glide.goTo(at),
    };
  const toChoose = slides.find((one) => one.key === choosing);
  const [first] = slide.dressed;
  const day = slide.day ?? slides.find((one) => one.day)?.day ?? "";
  const person = who === EVERYONE ? null : who;
  const toPack = slide.dressed.flatMap((one) => one.toPack);
  const scene = { slides, showing, spaceKey, tripId, onChoose: setChoosing };

  return (
    <div className={slide.light === "evening" ? DARK_SCENE : undefined}>
      <Keep
        tripId={tripId}
        // Only someone who was asked for: the first person is just a guess.
        who={search.get("who") === person ? person : null}
        days={slides[rest]?.day ?? undefined}
      />
      <TitleStrip
        menu={menu}
        title={slide.title}
        below={<span className="min-w-0 truncate">{slide.when}</span>}
        beside={slide.when}
        turn={{
          before: nextTo(near - 1, "before"),
          after: nextTo(near + 1, "after"),
          onlyNames: true,
        }}
        tools={
          <>
            {faces.length > 1 && who && (
              <Whose
                faces={faces}
                shown={who}
                hrefFor={(to) =>
                  carouselHref(spaceKey, tripId, { who: to, at: slide.key })
                }
              />
            )}
            <ViewButton
              tour="outfits-view"
              current="carousel"
              choices={viewChoices({
                look: first
                  ? routes.outfit(spaceKey, tripId, first.outfitId)
                  : null,
                carousel: carouselHref(spaceKey, tripId, {
                  who,
                  at: slide.key,
                }),
                all: shelvesHref(spaceKey, tripId, { who: person }),
                day: shelvesHref(spaceKey, tripId, { who: person, day }),
              })}
            />
          </>
        }
        add={
          <AddAnything
            page="outfits"
            day={slide.day}
            who={who === EVERYONE ? undefined : (who ?? undefined)}
          />
        }
      />
      <section
        ref={stage}
        aria-label="Looks, one at a time"
        aria-roledescription="carousel"
        className={styles.stage}
        data-light={slide.light}
        data-turns={several ? "" : undefined}
        onClickCapture={onClickCapture}
      >
        <div className={styles.scene} {...glide.handlers}>
          <Scene middle={rest} {...scene} />
          {leaving !== null && (
            <Leaving key={leaving} onGone={glide.hasLeft}>
              <Scene middle={leaving} {...scene} />
            </Leaving>
          )}
        </div>
        <p aria-live="polite" className="sr-only">
          {[
            slide.title,
            slide.when,
            slide.dressed.length === 0 && "nothing chosen yet",
            toPack.length > 0 && `${toPack.length} to pack`,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
        {near > 0 && (
          <button
            type="button"
            className={cn(frost("button"), styles.arrow)}
            data-side="before"
            aria-label="The look before"
            onClick={() => glide.step(-1)}
          >
            <ChevronLeft className="size-6" aria-hidden />
          </button>
        )}
        {near < slides.length - 1 && (
          <button
            type="button"
            className={cn(frost("button"), styles.arrow)}
            data-side="after"
            aria-label="The look after"
            onClick={() => glide.step(1)}
          >
            <ChevronRight className="size-6" aria-hidden />
          </button>
        )}
        <ToPack
          pieces={toPack}
          size={40}
          className={styles.missing}
          countClassName={styles.howMany}
        />
        {several && (
          <fieldset
            className={cn(frost("bar"), styles.choices)}
            aria-label={`Choices for ${slide.title}`}
          >
            {several.choices.map((_, choice) => (
              <button
                key={CHOICE_LETTERS[choice]}
                type="button"
                className={styles.choice}
                aria-pressed={choice === chosen}
                aria-label={`Choice ${CHOICE_LETTERS[choice]}`}
                onClick={() => choose(choice)}
              >
                <span>{CHOICE_LETTERS[choice]}</span>
              </button>
            ))}
          </fieldset>
        )}
        <LookRow slides={slides} current={near} onPick={glide.goTo} />
      </section>
      {toChoose?.chooser && (
        <SheetPanel
          title={`For ${toChoose.title}`}
          onClose={() => setChoosing(null)}
        >
          {toChoose.chooser}
        </SheetPanel>
      )}
    </div>
  );
}

/** The look she was on, fading over the one that a jump goes to. */
function Leaving({
  onGone,
  children,
}: {
  onGone: () => void;
  children: React.ReactNode;
}) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fade = layer.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      fill: "forwards",
    });
    fade?.finished.then(onGone, () => {});
    return () => fade?.cancel();
  }, [onGone]);
  return (
    <div ref={layer} className={styles.leaving} data-leaving aria-hidden inert>
      {children}
    </div>
  );
}
