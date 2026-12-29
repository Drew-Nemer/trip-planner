"use client";

import Link from "next/link";
import { useLastSpace } from "@/components/resume-link";
import { routes } from "@/lib/routes";
import { SCENE_BUTTON } from "./scene-page";

/** The way back to the trips last opened on this device, or to the start. */
export function TripsLink() {
  const spaceKey = useLastSpace();
  return (
    <Link
      href={spaceKey ? routes.space(spaceKey) : "/"}
      className={SCENE_BUTTON}
    >
      {spaceKey ? "Your trips" : "Start page"}
    </Link>
  );
}
