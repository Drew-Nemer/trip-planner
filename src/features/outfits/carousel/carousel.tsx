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
import { AddAnything } from "@/features/add-plan/add-anything";
import { TitleStrip } from "@/features/navigation/title-strip";
import type { MenuProps } from "@/features/navigation/trip-menus";
import { Keep } from "@/features/navigation/trip-place";
import { stillToPack } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import { ViewButton } from "@/features/schedule/view-button";
import { noteInAddress } from "@/lib/address";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { CHOICE_LETTERS } from "../choices";
import { inShort } from "../in-short";
import {
  carouselHref,
  EVERYONE,
  shelvesHref,
  standId,
} from "../wardrobe/hrefs";
import { ToPack } from "../wardrobe/to-pack";
import { viewChoices } from "../wardrobe/view-choices";
import styles from "./carousel.module.css";
import { FADE_MS } from "./glide";
import { LookRow } from "./look-row";
import { Scene, type Showing } from "./scene";
import { placeNamed, type SlideInPlace } from "./slides";
import { useGlide } from "./use-glide";
import { type Face, Whose } from "./whose";

/** The names left and right of the title have room for this many letters. */
const BESIDE_LETTERS = 13;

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
  const { ticks } = useTicks(spaceKey);
  const stage = useRef<HTMLElement>(null);
  const [showing, setShowing] = useState<Showing>({});
  // Coming back here, the address knows where she was (see below), and what
  // the server read is from before.
  const search = useSearchParams();
  const named = placeNamed(slides, search.get("at"));
  const glide = useGlide(stage, {
    of: slides,
    opensOn: named >= 0 ? named : opensOn,
    onTurn: (by) => turn(by),
  });
  const { rest, near, leaving } = glide;

  // The looks changed: another person's, or one that was just chosen.
  const [known, setKnown] = useState(slides);
  if (known !== slides) {
    setKnown(slides);
    const same = placeNamed(slides, known[rest]?.key);
    glide.show(same >= 0 ? same : opensOn);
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: again when the page was read again
  useEffect(() => {
    const isHere = window.location.search.includes("view=carousel");
    if (isHere) noteInAddress({ at: key });
  }, [key, slides]);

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
      name: inShort(slides[at].title, BESIDE_LETTERS),
      label: `The outfit ${which}, ${slides[at].title}, ${slides[at].when}`,
      onPick: () => glide.goTo(at),
    };
  const [first] = slide.dressed;
  const day = slide.day ?? slides.find((one) => one.day)?.day ?? "";
  const person = who === EVERYONE ? null : who;
  // The other views open where she is.
  const here = {
    who: person,
    at: slide.key,
    stand: standId({ look: first?.outfitId ?? slide.started, plan: slide.key }),
  };
  // For the choice that is on her, as the stage counts it too.
  const toPack = stillToPack(
    slide.dressed.flatMap(
      ({ outfitId, counts, toPack }) => toPack[showing[outfitId] ?? counts],
    ),
    ticks,
    "out",
  );
  const scene = { slides, showing, spaceKey, tripId };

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
                all: shelvesHref(spaceKey, tripId, here),
                day: shelvesHref(spaceKey, tripId, { ...here, day }),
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
        aria-label="Outfits, one at a time"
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
            aria-label="The outfit before"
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
            aria-label="The outfit after"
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
        {slides.length > 1 && (
          <LookRow slides={slides} current={near} onPick={glide.goTo} />
        )}
      </section>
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
