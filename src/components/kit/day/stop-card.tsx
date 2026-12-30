"use client";

import { type LucideIcon, MapPin } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { fitName } from "./fit";
import { stopLabel } from "./labels";
import { Missing, ToPack } from "./marks";

/**
 * One stop of the day as a picture card standing on the path: a small scene,
 * the time and the name. Cards grow toward the viewer, so the ones lower on
 * the scene are "near".
 *
 * Her own photo of the place wins over the drawn scene. If a photo cannot be
 * loaded the scene comes back, and if there is no scene for this kind of plan
 * the kind's icon stands in, so a card is never empty.
 *
 * It only draws the card. Where it stands, and dragging it to another day,
 * belong to the screen.
 */
export function StopCard({
  name,
  time,
  photo,
  scene,
  icon = MapPin,
  tint,
  size = "middle",
  maybe = false,
  done = false,
  toPack = 0,
  missing,
  open,
  href,
  onClick,
  className,
  style,
}: {
  name: string;
  /** Written as the screen writes times: "8:00". Left out when there is none. */
  time?: string;
  /** Her own picture of the place. */
  photo?: string | null;
  /** The drawn scene for this kind of plan. See `SCENES`. */
  scene?: string;
  /** Stands in when there is no picture, or none that loads. */
  icon?: LucideIcon;
  /** The icon's color classes, from `PLAN_TINTS`. */
  tint?: string;
  size?: "far" | "middle" | "near";
  /** Not decided yet: a dashed edge, a fainter picture and a question mark. */
  maybe?: boolean;
  /** It has happened. Only said aloud: where she stands shows it. */
  done?: boolean;
  /** How many pieces of its outfit are not in the bag yet. */
  toPack?: number;
  /** Drawings of those pieces, for `Missing`. Without them it says how many. */
  missing?: ReactNode;
  /** This is the stop that is open now. Leave out where nothing opens. */
  open?: boolean;
  href?: string;
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const left = done ? 0 : toPack;
  const shown = maybe ? `${name}?` : name;
  const inside = (
    <>
      <span className={styles.scene}>
        <Scene sources={[photo, scene]} icon={icon} tint={tint} />
      </span>
      {time && <span className={styles.time}>{time}</span>}
      <span className={styles.name} style={fitName(shown)}>
        {shown}
      </span>
      {left > 0 &&
        (missing ? <Missing>{missing}</Missing> : <ToPack count={left} />)}
    </>
  );
  const shared = {
    className: cn(styles.stop, className),
    style,
    "data-size": size,
    "data-maybe": maybe ? "" : undefined,
    // The ring with the drawings says it already.
    "data-to-pack": left > 0 && !missing ? "" : undefined,
    "data-open": open ? "" : undefined,
    "aria-label": stopLabel({ name, time, maybe, done, toPack }),
  };

  if (href) {
    return (
      <Link {...shared} href={href} aria-current={open ? "true" : undefined}>
        {inside}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button {...shared} type="button" aria-expanded={open} onClick={onClick}>
        {inside}
      </button>
    );
  }
  return (
    <span {...shared} role="img">
      {inside}
    </span>
  );
}

/** The first picture that loads, or the icon. */
export function Scene({
  sources,
  icon: Icon,
  tint,
}: {
  sources: (string | null | undefined)[];
  icon: LucideIcon;
  tint?: string;
}) {
  const [broken, setBroken] = useState<string[]>([]);
  const src = sources.find((one) => one && !broken.includes(one));

  if (!src) {
    return (
      <span className={cn("icon-tile grid size-full place-items-center", tint)}>
        <Icon aria-hidden strokeWidth={1.75} />
      </span>
    );
  }
  const failed = () => setBroken((list) => [...list, src]);
  return (
    // biome-ignore lint/performance/noImgElement: a photo can come from any address, which next/image cannot be set up for ahead of time
    <img
      key={src}
      src={src}
      alt=""
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={failed}
      ref={(img) => {
        // One that failed before this code woke up never fires onError.
        if (img?.complete && img.naturalWidth === 0) failed();
      }}
    />
  );
}
