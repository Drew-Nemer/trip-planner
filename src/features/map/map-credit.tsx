import { Info } from "lucide-react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import styles from "./trip-map.module.css";

const OWNERS = {
  OpenFreeMap: "https://openfreemap.org",
  "© OpenMapTiles": "https://www.openmaptiles.org/",
  OpenStreetMap: "https://www.openstreetmap.org/copyright",
};

/**
 * Whose map it is. The map is free to use for whoever says this, in these
 * words: https://openfreemap.org, "Attribution". It may fold away once the map
 * is moved, as long as one tap brings it back:
 * https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
 */
export function MapCredit({
  isFolded,
  onOpen,
}: {
  isFolded: boolean;
  onOpen: () => void;
}) {
  if (isFolded) {
    return (
      <button
        type="button"
        aria-label="Whose map this is"
        className={cn(frost("bar"), "press", styles.chip, styles.info)}
        onClick={onOpen}
      >
        <Info className="size-4" aria-hidden />
      </button>
    );
  }
  const link = (name: keyof typeof OWNERS) => (
    <a href={OWNERS[name]} target="_blank" rel="noreferrer">
      {name}
    </a>
  );
  return (
    <p className={styles.credit}>
      {link("OpenFreeMap")} {link("© OpenMapTiles")} Data from{" "}
      {link("OpenStreetMap")}
    </p>
  );
}
