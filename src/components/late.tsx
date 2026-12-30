"use client";

import {
  type ComponentType,
  type FunctionComponent,
  use,
  useEffect,
  useState,
} from "react";

/** How often a piece that didn't come is asked for again. */
const AGAIN_MS = 8000;

/**
 * A piece of a screen whose code is only fetched once it is wanted. When there
 * is no signal to fetch it with, `dynamic` takes the whole page down. Here
 * `Missing` stands in for that one piece until there is.
 */
export function late<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  Missing: ComponentType<Props>,
): FunctionComponent<Props> {
  let code: ComponentType<Props> | null = null;
  const fetchCode = () =>
    load().then(
      (piece) => {
        code = piece;
      },
      () => {},
    );
  let first: Promise<void> | undefined;

  return function Late(props) {
    // Every time, also once it has come: React counts what a piece waits for.
    first ??= fetchCode();
    use(first);
    const [Piece, setPiece] = useState(() => code);
    useEffect(() => {
      if (Piece) return;
      let isHere = true;
      const ask = async () => {
        await fetchCode();
        if (isHere) setPiece(() => code);
      };
      void ask();
      // Phones say when they join a network, not when it starts to answer.
      const timer = setInterval(ask, AGAIN_MS);
      window.addEventListener("online", ask);
      return () => {
        isHere = false;
        clearInterval(timer);
        window.removeEventListener("online", ask);
      };
    }, [Piece]);
    const Shown = Piece ?? Missing;
    return <Shown {...props} />;
  };
}
