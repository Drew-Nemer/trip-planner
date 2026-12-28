import { X } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { removeAccount, saveSpaceToAccount } from "./actions";
import { googleSignInOn, listSpaceAccounts } from "./queries";
import { SignInNotice } from "./sign-in-notice";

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
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-medium">Never lose your way back in</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Save these trips to your Google account, then sign in from any phone or
        computer to open them. The invite link keeps working too.
      </p>
      {accounts.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {accounts.map((account) => (
            <li key={account.user_id} className="chip max-w-full py-0.5 pr-1">
              <span className="as-typed min-w-0 truncate">{account.email}</span>
              <ConfirmButton
                action={removeAccount.bind(null, spaceKey, account.user_id)}
                confirmLabel="Remove?"
                className="grid min-h-7 min-w-7 cursor-pointer place-items-center rounded-full px-1.5 text-xs text-muted-foreground hover:bg-line/60"
              >
                <X
                  className="size-3.5"
                  aria-label={`Remove ${account.email}`}
                />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      {google && (
        <div className="mt-3">
          <ActionButton
            action={saveSpaceToAccount.bind(null, spaceKey, backTo)}
            className="btn btn-quiet"
          >
            Save to my Google account
          </ActionButton>
        </div>
      )}
      <SignInNotice />
    </div>
  );
}
