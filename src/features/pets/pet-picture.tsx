import Image from "next/image";
import { PET_PICTURES } from "@/features/pictures/pet-pictures";
import type { PetKind } from "@/lib/database.types";
import { cn } from "@/lib/utils";

/** How tall each animal stands beside the others, as a share of the box. */
const HEIGHT: Record<PetKind, string> = {
  cat: "h-[95%]",
  dog: "h-full",
  rabbit: "h-[85%]",
  small: "h-[62%]",
  bird: "h-[66%]",
  fish: "h-[72%]",
  reptile: "h-[60%]",
  other: "h-[72%]",
};

/** The pet as its kind of animal. Its name is always written beside it. */
export function PetPicture({
  kind,
  className,
}: {
  kind: PetKind;
  /** The height of the box they all stand in. */
  className: string;
}) {
  return (
    <span className={cn("flex items-end justify-center", className)}>
      <Image
        src={PET_PICTURES[kind]}
        alt=""
        unoptimized
        className={cn("w-auto max-w-none", HEIGHT[kind])}
      />
    </span>
  );
}
