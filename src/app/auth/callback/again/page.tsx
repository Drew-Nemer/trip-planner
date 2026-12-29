import type { Metadata } from "next";
import { Suspense } from "react";
import { LookAgain } from "@/features/accounts/look-again";
import { SIGN_IN_PATH } from "@/features/accounts/sign-in";
import { SceneLoading } from "@/features/first-look/scene-loading";
import { SceneTitle } from "@/features/first-look/scene-page";

export const metadata: Metadata = { title: "Signing you in" };

/**
 * A moment's wait before the return page is asked for once more. Asked for
 * from here, it is one of the app's own pages that asks and not Google's,
 * and then every phone sends the cookies along.
 */
export default function SigningInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return (
    <SceneLoading>
      <SceneTitle size="small">Signing you in…</SceneTitle>
      <Suspense fallback={null}>
        <Again search={searchParams} />
      </Suspense>
    </SceneLoading>
  );
}

async function Again({ search }: { search: Promise<Record<string, string>> }) {
  return (
    <LookAgain at={`${SIGN_IN_PATH}?${new URLSearchParams(await search)}`} />
  );
}
