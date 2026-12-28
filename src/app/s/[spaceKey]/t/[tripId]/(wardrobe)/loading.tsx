import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { Bay, Bays } from "@/features/outfits/wardrobe/bay";

/** The empty wardrobe, so the looks have somewhere to arrive. */
export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <Bays count={3} fit={{ looks: 2, isLong: false }}>
        {["first", "second", "third"].map((key) => (
          <Bay key={key} name="" object={null}>
            {null}
          </Bay>
        ))}
      </Bays>
    </>
  );
}
