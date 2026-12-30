"use client";

import Image from "next/image";
import { useStartAdding } from "@/features/add-plan/adding";
import { AlreadyBooked } from "@/features/gmail/gmail-ways";
import { OBJECTS } from "@/features/pictures/set";

/**
 * What a trip without plans can begin with. "Add a plan" leaves someone new
 * wondering what a plan is, so these are the three things to pick from.
 */
export function FirstSteps({
  from,
  until,
  gmailFor,
}: {
  from: string;
  until: string;
  /** The trip to look for in her Gmail, or null where that isn't set up. */
  gmailFor: { spaceKey: string; tripId: string } | null;
}) {
  const start = useStartAdding();
  const steps = [
    {
      says: "Getting there",
      picture: OBJECTS.train,
      onPick: () => start({ adds: "plan", day: from, kind: "travel" }),
    },
    // Out and back in a day needs no bed.
    ...(until > from
      ? [
          {
            says: "A place to stay",
            picture: OBJECTS.stay,
            onPick: () => start({ adds: "plan", day: from, stayUntil: until }),
          },
        ]
      : []),
    {
      says: "Something to do",
      picture: OBJECTS.outing,
      onPick: () => start({ adds: "plan", day: from, isInView: true }),
    },
  ];
  return (
    <>
      {" "}
      <ul className="grid auto-cols-fr grid-flow-col gap-2">
        {steps.map(({ says, picture, onPick }) => (
          <li key={says} className="flex">
            <button
              type="button"
              onClick={onPick}
              className="press flex w-full cursor-pointer flex-col items-center gap-1 rounded-[1.25rem] border-2 border-[#111114] border-dashed bg-white/80 px-1 pt-2 pb-2.5 text-[0.95rem]/[1.125rem] font-extrabold text-balance text-[#111114] hover:bg-white/95"
            >
              <Image
                src={picture}
                alt=""
                unoptimized
                className="size-10 object-contain"
              />
              <span className="flex flex-1 items-center">{says}</span>
            </button>
          </li>
        ))}
      </ul>
      {gmailFor && (
        <div className="mt-2.5">
          <AlreadyBooked {...gmailFor} />
        </div>
      )}
    </>
  );
}
