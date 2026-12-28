import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

/** Where dressing a look used to be. It is part of Outfits now. */
export default async function OldLookAddress({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string; outfitId: string }>;
}) {
  const { spaceKey, tripId, outfitId } = await params;
  redirect(routes.outfit(spaceKey, tripId, outfitId));
}
