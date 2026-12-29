import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewTrip } from "@/features/first-look/new-trip";
import { SCENE_CORNER, SceneTop } from "@/features/first-look/scene-page";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { startFirstTrip } from "@/features/welcome/actions";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "New trip" };

/** One line for where and one button for the days, in the trip's scenery. */
export default async function NewTripPage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  const [people, me] = await Promise.all([
    listPeople(spaceKey),
    getMe(spaceKey),
  ]);
  return (
    <NewTrip
      title="Where to?"
      top={
        <SceneTop
          end={
            <Link
              href={routes.space(spaceKey)}
              aria-label="Close"
              className={SCENE_CORNER}
            >
              <X className="size-5" aria-hidden />
            </Link>
          }
        />
      }
      figure={figureOf((me ?? people[0])?.avatar ?? null)}
      onStart={startFirstTrip.bind(null, spaceKey)}
    />
  );
}
