import { ActionButton } from "@/components/action-button";
import { continueWithGoogle } from "@/features/accounts/actions";
import { googleSignInOn } from "@/features/accounts/queries";
import { Gone } from "@/features/support/gone";
import { SCENE_BUTTON } from "@/features/support/scene-page";

export default async function NotFound() {
  // Signing in with nothing saved starts a new household, so the words must
  // not promise that the trips are there.
  const signIn = (await googleSignInOn()) && (
    <ActionButton action={continueWithGoogle} className={SCENE_BUTTON}>
      Sign in instead
    </ActionButton>
  );
  return <Gone signIn={signIn} />;
}
