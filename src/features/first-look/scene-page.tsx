import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { frost } from "@/components/kit/day/frost";
import type { Light } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { cn } from "@/lib/utils";
import styles from "./scene.module.css";
import { SceneBackdrop } from "./scene-backdrop";

/** The one black button of a scene page, as wide as its column. */
export const SCENE_BUTTON = styles.button;

/** A second choice under it: words alone, with room to tap. */
export const SCENE_QUIET = styles.quiet;

/** A small glass button at an end of the top line. */
export const SCENE_CORNER = cn(frost("button"), styles.corner);

/** The glass panel along the bottom, for the page's choices and its button. */
export const SCENE_PANEL = cn(frost("button"), styles.panel);

/**
 * A page that is one full-screen scenery with someone standing in it: the
 * first-time steps, an invite, a new trip. From the top down it holds a
 * `SceneTop`, a `SceneTitle`, a `Ground` that takes the room that is left,
 * and a panel or a button.
 */
export function ScenePage({
  scene,
  light,
  className,
  children,
}: {
  scene: Scene;
  light?: Light;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main className={cn(styles.page, className)}>
      <SceneBackdrop scene={scene} light={light} />
      {children}
    </main>
  );
}

/** One line: the way back, where you are, and the way past it. */
export function SceneTop({
  back,
  at,
  of,
  end,
}: {
  /** Where the arrow leads. The first step has none. */
  back?: string;
  /** This step's place among them, from 1. */
  at?: number;
  of?: number;
  /** "Skip", or a button that closes, with `SCENE_CORNER` as its look. */
  end?: ReactNode;
}) {
  return (
    <div className={styles.top}>
      <span>
        {back && (
          <Link href={back} aria-label="Back" className={SCENE_CORNER}>
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
        )}
      </span>
      <span className={styles.count}>{at && of ? `${at} of ${of}` : null}</span>
      <span className="justify-self-end">{end}</span>
    </div>
  );
}

export function SceneTitle({
  small = false,
  className,
  ...props
}: ComponentProps<"h1"> & {
  /** Where the answer under it is what should be read first. */
  small?: boolean;
}) {
  return (
    <h1
      className={cn(styles.title, className)}
      data-small={small ? "" : undefined}
      {...props}
    />
  );
}

/**
 * The room between the title and the panel. Whoever stands here has their
 * feet on its lower edge and grows with it, up to the height they are given.
 */
export function Ground({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn(styles.ground, className)} {...props} />;
}
