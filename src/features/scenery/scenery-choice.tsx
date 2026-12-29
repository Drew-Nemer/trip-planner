"use client";

import { DropdownMenu as Menu } from "radix-ui";
import { useState } from "react";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import type { Land } from "@/features/pictures/lands";
import { scenePostcard } from "@/features/pictures/scene-files";
import { SCENE_NAMES, SCENES } from "@/features/pictures/scene-names";
import { cn } from "@/lib/utils";
import type { PickScenery } from "./use-lands";

/** Stays open, so the change can be seen behind it and changed again. */
const stay = (event: Event) => event.preventDefault();

const shortName = (name: string) => name.split(",")[0];

/**
 * What the world behind the path looks like. The app matches it to the plans
 * by itself; a tap on a postcard picks another. In a trip with several places
 * it is about the one on screen, and the others are one tap away.
 */
export function SceneryChoice({
  lands,
  at,
  onPick,
}: {
  lands: Land[];
  /** Which of the lands is on screen as the panel opens. */
  at: () => number;
  onPick: PickScenery;
}) {
  const [chosen, setChosen] = useState(at);
  const land = lands[chosen] ?? lands[0];
  const names = land.because.slice(0, 2).map(shortName).join(" and ");
  return (
    <>
      <DropdownMenuSeparator />
      <Menu.Label className="px-2 pt-1.5 pb-1 text-[15px] font-bold">
        Scenery
      </Menu.Label>
      {lands.length > 1 && (
        <Menu.RadioGroup
          aria-label="Place"
          value={String(chosen)}
          onValueChange={(value) => setChosen(Number(value))}
          className="flex gap-1 overflow-x-auto px-1 pb-1.5 [scrollbar-width:none]"
        >
          {lands.map(({ name, from }, index) => (
            <Menu.RadioItem
              key={from}
              value={String(index)}
              onSelect={stay}
              className="as-typed press flex min-h-11 shrink-0 cursor-pointer items-center rounded-xl px-3 text-[15px] font-semibold outline-none data-highlighted:bg-accent data-[state=checked]:bg-foreground data-[state=checked]:text-background sm:min-h-9 sm:text-sm"
            >
              {shortName(name ?? "")}
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      )}
      <Menu.CheckboxItem
        checked={!land.picked}
        onCheckedChange={(match) => onPick(land, match ? null : land.scene)}
        onSelect={stay}
        className="group flex min-h-13 cursor-pointer items-center gap-3 rounded-[0.9375rem] bg-foreground/5 px-3 py-1.5 outline-none data-highlighted:bg-accent"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-5 font-semibold sm:text-sm">
            Match my plans
          </span>
          <span className="block truncate text-[13px] leading-4 text-muted-foreground">
            {land.picked
              ? `Would be ${SCENE_NAMES[land.suits[0]].toLowerCase()}`
              : names
                ? `Because of ${names}`
                : "They don’t say much yet"}
          </span>
        </span>
        <span
          aria-hidden
          className="flex h-6 w-10 shrink-0 items-center rounded-full bg-foreground/25 p-0.5 group-data-[state=checked]:justify-end group-data-[state=checked]:bg-primary"
        >
          <span className="size-5 rounded-full bg-white" />
        </span>
      </Menu.CheckboxItem>
      <Menu.RadioGroup
        aria-label="Scenery"
        value={land.scene}
        className="grid grid-cols-4 gap-x-1 gap-y-0.5 pt-1.5"
      >
        {SCENES.map((scene) => (
          <Menu.RadioItem
            key={scene}
            value={scene}
            onSelect={(event) => {
              stay(event);
              onPick(land, scene);
            }}
            className="group press flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl p-1 text-center text-[13px] leading-4 font-medium min-[360px]:whitespace-nowrap outline-none data-highlighted:bg-accent data-[state=checked]:font-bold"
          >
            {/* biome-ignore lint/performance/noImgElement: a postcard that is already the right size */}
            <img
              src={scenePostcard(scene)}
              alt=""
              draggable={false}
              className={cn(
                "aspect-8/7 w-full rounded-xl border border-foreground/15 object-cover",
                "group-data-[state=checked]:border-foreground group-data-[state=checked]:ring-1 group-data-[state=checked]:ring-foreground",
              )}
            />
            {SCENE_NAMES[scene]}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </>
  );
}
