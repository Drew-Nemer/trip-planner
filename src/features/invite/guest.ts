import { SIGN_IN_FAILED } from "@/features/accounts/sign-in";
import { NO_NAME } from "@/features/spaces/names";

/**
 * Who an invite's address says sent it and who it is for, by id. `sign-in`
 * is there when they came back from Google without having signed in.
 */
export type InviteFrom = {
  by?: string;
  to?: string;
  [SIGN_IN_FAILED]?: string;
};

/** Answers "Which one is you?" for someone who is not on the list yet. */
export const NEW_GUEST = "new";

/**
 * What an invite can say by itself, so that whoever opens it has as little
 * as possible to answer: who wants them along, and which one they are. Null
 * is for what it can't know.
 */
export function readInvite<Someone extends { id: string; name: string }>(
  household: Someone[],
  { by, to }: InviteFrom,
) {
  const sender = household.find(({ id }) => id === by);
  // Whoever is still called "Me" is the one who set it up, and to a guest
  // that name would read as their own.
  const people = household.filter(({ name }) => name !== NO_NAME);
  const others = people.filter(({ id }) => id !== sender?.id);
  const meant = others.find(({ id }) => id === to);
  const only = sender && others.length === 1 ? others[0] : undefined;
  return {
    sender: sender && sender.name !== NO_NAME ? sender.name : null,
    guest: meant?.id ?? only?.id ?? (household.length < 2 ? NEW_GUEST : null),
    people,
  };
}
