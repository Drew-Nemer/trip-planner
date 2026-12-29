import { X } from "lucide-react";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { removeAccount, saveSpaceToAccount } from "./actions";
import { GoogleG } from "./google-g";
import { googleSignInOn, listSpaceAccounts } from "./queries";
import { OrTryAgain, SignInNotice } from "./sign-in-notice";

/**
 * On a household's page: save its trips to a Google account, and see which
 * accounts they are saved to. Shows nothing until Google sign-in is set up,
 * and nothing if it cannot be read, so the page never depends on it.
 */
export async function SavedAccounts({
  spaceKey,
  backTo,
}: {
  spaceKey: string;
  /**
   * The page to land on after signing in at Google, section included, such
   * as `/s/<key>/profile#sharing`. It has to be a page of this household.
   * Left out, it is the household's own page.
   */
  backTo?: string;
}) {
  const [accounts, google] = await Promise.all([
    listSpaceAccounts(spaceKey),
    googleSignInOn(),
  ]);
  if (!accounts || (!google && accounts.length === 0)) return null;

  return (
    <div className="mt-5 text-[15px] font-semibold">
      <p className="text-muted-foreground">
        Saved to a Google account, your trips open on any phone or computer.
      </p>
      {accounts.length > 0 && (
        <ul className="mt-1">
          {accounts.map((account) => (
            <li key={account.user_id} className="flex min-h-11 items-center">
              <span className="as-typed min-w-0 flex-1 truncate">
                {account.email}
              </span>
              <ConfirmButton
                action={removeAccount.bind(null, spaceKey, account.user_id)}
                confirmLabel="Remove?"
                className="-mr-3 grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center px-3 text-sm text-muted-foreground"
              >
                <X className="size-4" aria-label={`Remove ${account.email}`} />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      <SignInNotice />
      {google && (
        <ActionButton
          action={saveSpaceToAccount.bind(null, spaceKey, backTo)}
          className="btn mt-3 w-full border border-foreground/15 bg-white"
        >
          <GoogleG />
          <Suspense fallback="Save to my Google account">
            <OrTryAgain>Save to my Google account</OrTryAgain>
          </Suspense>
        </ActionButton>
      )}
    </div>
  );
}
