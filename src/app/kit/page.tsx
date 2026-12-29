import type { Metadata } from "next";
import { KitGallery } from "@/components/kit/gallery/kit-gallery";

export const metadata: Metadata = { title: "UI kit" };

/**
 * The gallery of the app's shared elements. It reads nothing from the
 * database and belongs to no household, so it opens without a link to one.
 */
export default function KitPage() {
  return (
    <main className="flex-1">
      <KitGallery />
    </main>
  );
}
