import Image from "next/image";
import { PLAN_TINTS } from "@/components/icons";
import type { Scene } from "@/features/pictures/scenery";
import table from "@/features/pictures/scenes/parts/table.webp";
import train from "@/features/pictures/scenes/parts/train.webp";
import { SCENES } from "@/features/pictures/set";
import {
  type PlanSubject,
  pickPicture,
  planPictures,
} from "@/features/pictures/subjects";
import type { Activity } from "@/lib/database.types";
import { planObject } from "./track";

/** Dinner is served at a window with the night behind it from this hour. */
const EVENING = "17:00";

/** Pictures with snow in them, for trips that have some. */
const IN_SNOW = new Set<PlanSubject>(["stay", "inn", "photo"]);

/**
 * The drawn picture of a plan. What it shows stands left of the middle while
 * someone stands in it at the right.
 */
export function PlanScene({
  plan,
  scene: around,
  withRoom,
}: {
  plan: Activity;
  /** The scenery the plan is in. */
  scene: Scene;
  /** Leaves the right of the picture free for whoever goes. */
  withRoom: boolean;
}) {
  const subjects = planPictures(plan);
  const [subject] = subjects;
  const snow = around.startsWith("snowy");
  if (subject === "train") return <Station />;
  if (
    (subject === "dinner" || subject === "restaurant") &&
    (!plan.start_time || plan.start_time >= EVENING)
  ) {
    return <DinnerTable snow={snow} />;
  }
  const scene = pickPicture(subjects, SCENES);
  if (!scene || (IN_SNOW.has(subject) && !snow))
    return <Landscape plan={plan} withRoom={withRoom} />;
  return (
    <Image
      src={scene}
      alt=""
      fill
      unoptimized
      placeholder="blur"
      className="object-cover"
      style={{ objectPosition: withRoom ? "88% 50%" : "50% 50%" }}
    />
  );
}

const DRAWING = "absolute inset-0 h-full w-full";
/** Of the picture's width, where the thing itself stands. */
const LEFT_OF_MIDDLE = "left-[35%] -translate-x-1/2";

/** A table for two by a window, with the lights on. */
function DinnerTable({ snow }: { snow: boolean }) {
  const lights = [
    [30, 47],
    [74, 53],
    [122, 53],
    [170, 46],
    [215, 38],
    [263, 33],
    [311, 32],
    [352, 37],
  ];
  const stars = [
    [52, 92],
    [96, 84],
    [150, 90],
    [186, 108],
    [74, 126],
    [168, 132],
    [204, 88],
    [132, 118],
  ];
  return (
    <>
      <svg
        viewBox="0 0 370 262"
        preserveAspectRatio="xMidYMax slice"
        className={DRAWING}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="dinner-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3f2c4d" />
            <stop offset="1" stopColor="#7d4761" />
          </linearGradient>
          <linearGradient id="dinner-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2b2f69" />
            <stop offset="1" stopColor="#6f7fc0" />
          </linearGradient>
          <radialGradient id="dinner-glow">
            <stop offset="0" stopColor="#ffdf9c" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffdf9c" stopOpacity="0" />
          </radialGradient>
          <clipPath id="dinner-window">
            <rect x="26" y="74" width="192.4" height="104" rx="8" />
          </clipPath>
        </defs>
        <rect width="370" height="262" fill="url(#dinner-wall)" />
        <g clipPath="url(#dinner-window)">
          <rect
            x="26"
            y="74"
            width="192.4"
            height="104"
            fill="url(#dinner-night)"
          />
          <path
            d="M20 160 62 112l22 24 34-40 40 48 26-24 50 44v30H20Z"
            fill={snow ? "#8f9fd6" : "#4f5c9c"}
          />
          {snow && (
            <path
              d="m62 112 22 24-10 8-14-10-12 8ZM118 96l22 26-14-4-10 10-12-10Z"
              fill="#eef1fb"
            />
          )}
          <path
            d="M20 164c60-10 130-8 220 2v20H20Z"
            fill={snow ? "#dfe5f6" : "#3b4a6e"}
          />
          {stars.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="1.6" fill="#fff" />
          ))}
        </g>
        <rect
          x="26"
          y="74"
          width="192.4"
          height="104"
          rx="8"
          fill="none"
          stroke="#e3c9a0"
          strokeWidth="6"
        />
        <path d="M122.2 74v104" stroke="#e3c9a0" strokeWidth="4" />
        <rect y="214" width="370" height="48" fill="#a9744f" />
        <rect y="214" width="370" height="4" fill="#c18c62" />
        <path d="M0 238h370" stroke="#8d5c3c" strokeWidth="1.5" />
        <path
          d="M0 34Q92.5 66 185 40t185 0"
          fill="none"
          stroke="#d8b27a"
          strokeWidth="2"
        />
        {lights.map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="15" fill="url(#dinner-glow)" />
            <circle cx={x} cy={y} r="5" fill="#ffeab8" />
          </g>
        ))}
        <ellipse
          cx="129.5"
          cy="202"
          rx="120"
          ry="70"
          fill="url(#dinner-glow)"
          opacity="0.7"
        />
      </svg>
      <span
        aria-hidden
        className={`absolute bottom-2 h-[22px] w-[34%] bg-[radial-gradient(closest-side,rgb(40_20_20/0.45),transparent)] ${LEFT_OF_MIDDLE}`}
      />
      <Image
        src={table}
        alt=""
        unoptimized
        className={`absolute bottom-3 h-[57%] w-auto max-w-none ${LEFT_OF_MIDDLE}`}
      />
    </>
  );
}

/** A platform with a train at it. */
function Station() {
  const sleepers = Array.from({ length: 17 }, (_, index) => index * 22 + 4);
  return (
    <>
      <svg
        viewBox="0 0 370 262"
        preserveAspectRatio="xMidYMax slice"
        className={DRAWING}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="station-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b9d6e6" />
            <stop offset="1" stopColor="#f6ecdf" />
          </linearGradient>
        </defs>
        <rect width="370" height="262" fill="url(#station-sky)" />
        <circle cx="89" cy="58" r="22" fill="#fff4d6" />
        <path
          d="M0 136C67 105 118 120 185 131s126-37 185-11v142H0Z"
          fill="#bfd3bb"
        />
        <path
          d="M0 162c74-15 148 11 222-5s111-10 148 0v105H0Z"
          fill="#a3c09d"
        />
        <rect y="188" width="370" height="30" fill="#d5c6ae" />
        {sleepers.map((x) => (
          <rect
            key={x}
            x={x}
            y="197"
            width="13"
            height="7"
            rx="1.5"
            fill="#8a6a4c"
          />
        ))}
        <rect y="194" width="370" height="3.5" fill="#8d97a0" />
        <rect y="214" width="370" height="48" fill="#efe6d8" />
        <rect y="214" width="370" height="5" fill="#e7b64c" />
        <rect y="219" width="370" height="3" fill="#d8ccb8" />
      </svg>
      {/* Two cars, the first one half out of the picture. */}
      {["-ml-[159px]", "-ml-[41px]"].map((from) => (
        <Image
          key={from}
          src={train}
          alt=""
          unoptimized
          className={`absolute bottom-[60px] left-[30%] w-[136px] max-w-none ${from}`}
        />
      ))}
    </>
  );
}

/** Hills under a sky in the colour of the kind, with its object on them. */
function Landscape({ plan, withRoom }: { plan: Activity; withRoom: boolean }) {
  return (
    <div className={`absolute inset-0 ${PLAN_TINTS[plan.category]}`}>
      <svg
        viewBox="0 0 370 262"
        preserveAspectRatio="xMidYMax slice"
        className={DRAWING}
        aria-hidden="true"
      >
        <rect
          width="370"
          height="262"
          fill="color-mix(in oklab, var(--tint) 26%, white)"
        />
        <circle cx="228" cy="70" r="22" fill="#fff6cf" />
        <path
          d="M0 188 82 118l62 52 58-46 88 66 80-40v112H0z"
          fill="color-mix(in oklab, var(--tint) 40%, #dfe8ea)"
        />
        <path d="M0 200q96-28 192-8t178-8v78H0z" fill="#f4f7f5" />
      </svg>
      <Image
        src={planObject(plan)}
        alt=""
        unoptimized
        className={`absolute bottom-[9%] aspect-square h-[62%] w-auto object-contain ${withRoom ? LEFT_OF_MIDDLE : "left-1/2 -translate-x-1/2"}`}
      />
    </div>
  );
}
