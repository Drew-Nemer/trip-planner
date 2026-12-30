"use client";

import Link from "next/link";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import {
  DragArea,
  useCarried,
  useDragPiece,
  useDropTarget,
} from "@/components/kit/motion";
import { edgePush } from "@/components/kit/motion/logic";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";
import { cn } from "@/lib/utils";
import { moveLook } from "../actions";
import {
  type Carry,
  type CarryShelf,
  type CarryStand,
  movedWords,
  ontoPlan,
  placeAmong,
  type Spot,
} from "./carry";
import { standId } from "./hrefs";
import styles from "./wardrobe.module.css";

type Box = { left: number; top: number; width: number; height: number };

const Carrying = createContext<{
  /** Where a look that was let go waits until the shelves are drawn again. */
  landed: { id: string; box: Box } | null;
  layer: HTMLElement | null;
}>({ landed: null, layer: null });

/** Where a look would come on a shelf, held at this point of the screen. */
type Gap = {
  shelf: CarryShelf;
  before?: CarryStand;
  after?: CarryStand;
  /** It is there already. */
  isSame: boolean;
  /** The middle of the gap, on the screen. */
  x: number;
  bay: HTMLElement;
};

function gapAt(
  area: HTMLElement,
  shelves: CarryShelf[],
  held: string,
  over: string,
  x: number,
): Gap | null {
  const shelf = shelves.find(({ id }) => id === over);
  const bay = area.querySelector<HTMLElement>(`[data-shelf="${over}"]`);
  const row = bay?.querySelector("ul")?.getBoundingClientRect();
  if (!shelf || !bay || !row) return null;
  const there = [...bay.querySelectorAll("[data-look]")]
    .map((stand, at) => {
      const { left, right } = stand.getBoundingClientRect();
      // The words beside it stand in its margin.
      const words = stand.hasAttribute("data-told")
        ? Number.parseFloat(getComputedStyle(stand).marginRight)
        : 0;
      return { stand: shelf.stands[at], left, right, end: right + words };
    })
    .filter(({ stand }) => stand);
  const others = there.filter(({ stand }) => stand.id !== held);
  const at = others.filter(({ left, right }) => (left + right) / 2 < x).length;
  const [before, after] = [others[at - 1], others[at]];
  const middle =
    before && after
      ? (before.end + after.left) / 2
      : before
        ? before.end + 6
        : after
          ? after.left - 6
          : (row.left + row.right) / 2;
  return {
    shelf,
    before: before?.stand,
    after: after?.stand,
    isSame: there[at]?.stand.id === held,
    x: Math.min(Math.max(middle, row.left + 4), row.right - 4),
    bay,
  };
}

/**
 * The bays of a wardrobe, where a look can be carried to another day, to
 * another place in its day, or onto the empty hanger of a plan. A mouse drags
 * it; a finger holds it for a moment first, so that a swipe still scrolls.
 * Every move can be undone. By tap and keyboard the same is done in the panel
 * behind the look's name, on the stage.
 */
export function CarryLooks({
  spaceKey,
  shelves,
  children,
  ...bays
}: {
  spaceKey: string;
  shelves: CarryShelf[];
} & Pick<ComponentProps<"div">, "className" | "style" | "children">) {
  const area = useRef<HTMLDivElement>(null);
  const finger = useRef(0);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [, startTransition] = useTransition();
  const [landed, land] = useOptimistic<{ id: string; box: Box } | null>(null);

  // On a full shelf it would come out of sight. Runs once the shelves are
  // drawn again: they are new then.
  const moved = useRef<string>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    if (!moved.current) return;
    const stand = area.current?.querySelector(`[data-look="${moved.current}"]`);
    moved.current = undefined;
    stand?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: "instant",
    });
  }, [shelves]);

  const move = async (
    { look, own }: Carry,
    to: { on: string[]; off: string[]; own: Spot | null },
    words: string,
  ) => {
    const save = (way: typeof to) => {
      moved.current = standId({ look });
      return moveLook(spaceKey, look, way);
    };
    if (!(await saved(() => save(to)))) return;
    const back = { on: to.off, off: to.on, own: to.own && own };
    toast(words, {
      action: {
        label: "Undo",
        onClick: () => undone(() => save(back)),
      },
    });
  };

  const onDrop = (held: string, over: string) => {
    const box = area.current;
    const from = shelves.find(({ stands }) =>
      stands.some(({ id }) => id === held),
    );
    const carry = from?.stands.find(({ id }) => id === held)?.carry;
    if (!box || !from || !carry) return;

    const carryTo = (
      bay: HTMLElement,
      x: number,
      to: Parameters<typeof move>[1],
      words: string,
    ) =>
      startTransition(async () => {
        land({ id: held, box: landingBox(box, held, bay, x) });
        await move(carry, to, words);
      });

    const gap = gapAt(box, shelves, held, over, finger.current);
    if (gap) {
      if (gap.isSame) return;
      const { shelf, before, after } = gap;
      const place = placeAmong(shelf, before?.place, after?.place);
      const isSameDay = shelf.day === from.day;
      return carryTo(
        gap.bay,
        gap.x,
        { on: [], off: carry.plans, own: { day: shelf.day, place } },
        movedWords(isSameDay, shelf, before?.name, after?.name),
      );
    }
    const its = shelves.find(({ stands }) =>
      stands.some(({ id }) => id === over),
    );
    const hanger = its?.stands.find(({ id }) => id === over);
    const stand = box.querySelector(`[data-look="${over}"]`);
    const bay = stand?.closest<HTMLElement>("[data-shelf]");
    if (!hanger?.plan || !stand || !bay) return;
    const { left, width } = stand.getBoundingClientRect();
    const to = ontoPlan(carry, hanger.plan, its?.day === from.day);
    carryTo(
      bay,
      left + width / 2,
      to,
      `${to.off.length < carry.plans.length ? "Also" : "Now"} worn to ${hanger.name}`,
    );
  };

  return (
    <Carrying value={{ landed, layer }}>
      <DragArea {...bays} ref={area} onDrop={onDrop}>
        {children}
        <div ref={setLayer} className={styles.layer} aria-hidden="true">
          <GapMark area={area} shelves={shelves} finger={finger} />
        </div>
      </DragArea>
    </Carrying>
  );
}

/** On the shelf it goes to, as high as it stood on its own. */
function landingBox(
  area: HTMLElement,
  held: string,
  bay: HTMLElement,
  x: number,
): Box {
  const from = area.querySelector<HTMLElement>(`[data-carry="${held}"]`);
  const its = from?.getBoundingClientRect() ?? new DOMRect();
  const home = from?.closest("[data-shelf]")?.getBoundingClientRect() ?? its;
  const whole = area.getBoundingClientRect();
  return {
    left: x - its.width / 2 - whole.left,
    top: bay.getBoundingClientRect().top + its.top - home.top - whole.top,
    width: its.width,
    height: its.height,
  };
}

/** Near the edge of the column this many pixels, it scrolls along. */
const EDGE = 48;

/**
 * Rings the shelf the look in the hand goes to, with a line where it comes. It
 * also scrolls the column of shelves beside the stage; the page does so itself.
 */
function GapMark({
  area,
  shelves,
  finger,
}: {
  area: RefObject<HTMLDivElement | null>;
  shelves: CarryShelf[];
  finger: RefObject<number>;
}) {
  const carried = useCarried();
  const id = carried?.id;
  const over = carried?.over;
  const [mark, setMark] = useState<{ bay: Box; x: number } | null>(null);

  useEffect(() => {
    const box = area.current;
    const column = box?.closest("nav");
    if (!box || !id) return;
    let y: number | null = null;
    const look = () => {
      const gap = over && gapAt(box, shelves, id, over, finger.current);
      if (!gap || gap.isSame) return setMark(null);
      const whole = box.getBoundingClientRect();
      const { left, top, width, height } = gap.bay.getBoundingClientRect();
      const bay = {
        left: left - whole.left,
        top: top - whole.top,
        width,
        height,
      };
      const x = gap.x - left;
      setMark((now) =>
        now?.x === x && now.bay.left === bay.left && now.bay.top === bay.top
          ? now
          : { bay, x },
      );
    };
    look();
    const follow = (event: PointerEvent) => {
      finger.current = event.clientX;
      y = event.clientY;
      look();
    };
    let frame = 0;
    const slide = () => {
      if (column && y !== null) {
        const { top, bottom } = column.getBoundingClientRect();
        column.scrollBy({
          top: edgePush(y, top, bottom, EDGE),
          behavior: "instant",
        });
      }
      frame = requestAnimationFrame(slide);
    };
    if (column) frame = requestAnimationFrame(slide);
    // Before the piece in the hand keeps the event to itself.
    window.addEventListener("pointermove", follow, { capture: true });
    window.addEventListener("scroll", look, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow, { capture: true });
      window.removeEventListener("scroll", look, { capture: true });
      setMark(null);
    };
  }, [area, shelves, finger, id, over]);

  return (
    mark && (
      <span className={styles.onShelf} style={mark.bay}>
        <span className={styles.gap} style={{ left: mark.x }} />
      </span>
    )
  );
}

/** One bay, which takes a look anywhere on its shelf. */
export function ShelfBox({
  shelf,
  takes,
  children,
  ...rest
}: { shelf: string; takes: string[] } & Pick<
  ComponentProps<"section">,
  "id" | "className" | "style" | "children"
>) {
  const { ref } = useDropTarget(shelf, takes);
  return (
    <section {...rest} ref={ref} data-shelf={shelf}>
      {children}
    </section>
  );
}

/** The empty hanger of a plan, which takes any look. */
export function HangerBox({
  stand,
  children,
  ...rest
}: { stand: string } & ComponentProps<"li">) {
  const { ref, armed, over } = useDropTarget(stand);
  return (
    <li
      {...rest}
      ref={ref}
      data-look={stand}
      data-armed={armed ? "" : undefined}
      data-over={over ? "" : undefined}
    >
      {children}
    </li>
  );
}

/**
 * The look itself, on its shelf: a tap opens it on the stage, and it can be
 * picked up. `front` is what the hand carries.
 */
export function LookLink({
  id,
  kind,
  hangs,
  front,
  behind,
  children,
  className,
  ...link
}: {
  id: string;
  kind: string;
  /** There is nothing on it yet, so it is a hanger. */
  hangs: boolean;
  front: ReactNode;
  /** Drawn before it, so that it is behind it. */
  behind: ReactNode;
} & Omit<ComponentProps<typeof Link>, "id" | "draggable">) {
  const whole = useRef<HTMLSpanElement>(null);
  const { carried, pull } = useDragPiece({
    id,
    type: kind,
    lift: "hold",
    hangs,
    whole,
    face: front,
  });
  const { landed, layer } = use(Carrying);
  const isLanding = landed?.id === id;
  return (
    <>
      <Link
        {...link}
        {...pull}
        className={cn(pull.className, className)}
        // The browser's own way of dragging a link would get in between.
        draggable={false}
        data-empty={carried || isLanding ? "" : undefined}
      >
        {behind}
        <span
          ref={whole}
          className={hangs ? styles.hanger : styles.figure}
          data-carry={id}
        >
          {front}
        </span>
        {children}
      </Link>
      {isLanding &&
        layer &&
        createPortal(
          <span className={styles.landed} style={landed.box}>
            {front}
          </span>,
          layer,
        )}
    </>
  );
}
