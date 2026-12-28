import { getOutfitLinks } from "../queries";
import { readWardrobe } from "./read";
import { ShowDressing } from "./show-dressing";
import { EveryDay } from "./wardrobe";
import styles from "./wardrobe.module.css";

/**
 * The wardrobe as a column beside the dressing room, on a screen with room
 * for both. It is the wardrobe of whoever the look is for, with that look
 * ringed. It fills the height it is given and slides when there are more
 * days. It reads what it needs, so put it in a `Suspense`.
 */
export async function WardrobeBeside({
  spaceKey,
  tripId,
  outfitId,
}: {
  spaceKey: string;
  tripId: string;
  /** The look being dressed. */
  outfitId: string;
}) {
  const { outfits } = await getOutfitLinks(spaceKey, tripId);
  const dressing = outfits.find(({ id }) => id === outfitId);
  const wardrobe = await readWardrobe(
    { spaceKey, tripId },
    { who: dressing?.person_id ?? undefined },
  );
  return (
    <nav className={styles.beside} aria-label="All looks">
      <ShowDressing outfitId={outfitId} />
      <EveryDay {...wardrobe} dressing={outfitId} />
    </nav>
  );
}
