import styles from "./trip-map.module.css";

const OWNERS = {
  OpenFreeMap: "https://openfreemap.org",
  "© OpenMapTiles": "https://www.openmaptiles.org/",
  OpenStreetMap: "https://www.openstreetmap.org/copyright",
};

/**
 * Whose map it is. The map is free to use for whoever says this, in these
 * words: https://openfreemap.org, "Attribution". It must always be in sight.
 */
export function MapCredit() {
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
