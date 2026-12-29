import { ActionButton } from "@/components/action-button";
import { continueWithGoogle } from "@/features/accounts/actions";
import { googleSignInOn } from "@/features/accounts/queries";
import { Gone } from "@/features/support/gone";

export default async function NotFound() {
  // Signing in with nothing saved starts a new household, so the words must
  // not promise that the trips are there.
  const signIn = (await googleSignInOn()) && (
    <div>
      <p className="mb-2 text-sm text-muted-foreground">
        Saved your trips to Google?
      </p>
      <ActionButton
        action={continueWithGoogle}
        className="btn btn-quiet w-full"
      >
        Continue with Google
      </ActionButton>
    </div>
  );
  return <Gone signIn={signIn} />;
}
