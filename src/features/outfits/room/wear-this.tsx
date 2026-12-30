"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { undone } from "@/components/undone";
import { routes } from "@/lib/routes";
import { type Instead, wearAsBefore, wearInstead } from "../start-look";

/** One of her looks: a tap wears it for the plan, and Undo takes it off. */
export function WearThis({
  spaceKey,
  tripId,
  instead,
  name,
  plan,
  children,
}: {
  spaceKey: string;
  tripId: string;
  instead: Instead;
  /** What the look is called. */
  name: string;
  /** What the plan is called. */
  plan: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const undo = () => {
    let stayed = false;
    return undone(
      async () => {
        stayed = await wearAsBefore(spaceKey, instead);
      },
      () => {
        if (!stayed) return;
        router.push(routes.outfit(spaceKey, tripId, instead.startedId));
        router.refresh();
      },
    );
  };
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Wear ${name}`}
      className="press flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-line bg-white/60 px-1.5 pt-2 pb-2.5 text-center hover:border-foreground disabled:opacity-60"
      onClick={() =>
        startTransition(async () => {
          try {
            await saved(() => wearInstead(spaceKey, tripId, instead));
          } catch (moving) {
            // It worked, and is on its way to the stage with that look.
            toast(`${name} is for ${plan} too`, {
              action: { label: "Undo", onClick: undo },
            });
            throw moving;
          }
        })
      }
    >
      {children}
    </button>
  );
}
