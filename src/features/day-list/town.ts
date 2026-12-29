/**
 * The town in an address written the American way: "Stowe, VT" from "700
 * Trapp Hill Road, Stowe, VT 05672". Null for any other, since a guess would
 * put the trip under another place's sky.
 */
export function townIn(address: string | null): string | null {
  const found =
    /(?:^|,)\s*([^,\d]+),\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?\s*(?:,|$)/.exec(
      address ?? "",
    );
  return found ? `${found[1].trim()}, ${found[2]}` : null;
}
