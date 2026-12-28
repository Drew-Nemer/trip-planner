import "server-only";
import { cookies } from "next/headers";
import type { Person } from "@/lib/database.types";
import { getSpace, listPeople } from "./queries";

const A_YEAR = 60 * 60 * 24 * 365;

/** Named after the household's id, so its private key is in no cookie name. */
const cookieFor = (spaceId: string) => `me-${spaceId}`;

/**
 * The person of this household who uses this device, or null when nobody has
 * said. It only decides whose things come first: the link opens everything
 * for everyone, so nothing may be allowed or refused because of it.
 *
 * It reads a cookie, so a page calls it inside a Suspense boundary.
 */
export async function getMe(spaceKey: string): Promise<Person | null> {
  const jar = await cookies();
  const space = await getSpace(spaceKey);
  const held = jar.get(cookieFor(space.id))?.value;
  if (!held) return null;
  // Someone since removed from the household counts as nobody.
  const people = await listPeople(spaceKey);
  return people.find((person) => person.id === held) ?? null;
}

/** Who this device is kept to be in a household, unchecked. */
export async function heldMe(spaceId: string): Promise<string | null> {
  return (await cookies()).get(cookieFor(spaceId))?.value ?? null;
}

/** Keeps who uses this device. Only where cookies can be written. */
export async function holdMe(spaceId: string, personId: string | null) {
  const jar = await cookies();
  if (!personId) {
    jar.delete(cookieFor(spaceId));
    return;
  }
  jar.set(cookieFor(spaceId), personId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: A_YEAR,
  });
}
