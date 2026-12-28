import { X } from "lucide-react";
import Image from "next/image";
import { PLAN_TINTS } from "@/components/icons";
import { SCENES } from "@/features/pictures/set";
import { pickPicture, planPictures } from "@/features/pictures/subjects";
import type { Activity } from "@/lib/database.types";
import { planObject } from "./track";

/** The top of an opened plan: a drawn scene that shows what it is. */
export function PlanPicture({
  plan,
  onClose,
}: {
  plan: Activity;
  onClose: () => void;
}) {
  const scene = pickPicture(planPictures(plan), SCENES);
  return (
    <div className="relative aspect-[370/188] overflow-hidden rounded-t-[inherit]">
      {scene ? (
        <Image
          src={scene}
          alt=""
          fill
          unoptimized
          placeholder="blur"
          className="object-cover"
        />
      ) : (
        <Landscape plan={plan} />
      )}
      <button
        type="button"
        aria-label="Close"
        // Looks 36px, reaches 44.
        className="absolute top-2.5 right-2.5 grid size-9 cursor-pointer place-items-center rounded-[11px] bg-white/95 text-foreground shadow-sm before:absolute before:-inset-1 hover:bg-white"
        onClick={onClose}
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** Hills under a sky in the colour of the kind, with its object on them. */
function Landscape({ plan }: { plan: Activity }) {
  return (
    <div className={`absolute inset-0 ${PLAN_TINTS[plan.category]}`}>
      <svg
        viewBox="0 0 370 188"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <rect
          width="370"
          height="188"
          fill="color-mix(in oklab, var(--tint) 26%, white)"
        />
        <circle cx="300" cy="44" r="22" fill="#fff6cf" />
        <path
          d="M0 122 82 62l62 46 58-40 88 58 80-34v96H0z"
          fill="color-mix(in oklab, var(--tint) 40%, #dfe8ea)"
        />
        <path d="M0 132q96-26 192-6t178-8v70H0z" fill="#f4f7f5" />
      </svg>
      <Image
        src={planObject(plan)}
        alt=""
        unoptimized
        className="absolute bottom-3 left-1/2 size-36 -translate-x-1/2 object-contain"
      />
    </div>
  );
}
