import type { Metadata } from "next";
import { MotionGallery } from "@/components/kit/motion/motion-gallery";

export const metadata: Metadata = { title: "Movement" };

/**
 * Every movement and finger gesture in the kit, to try with made-up trip
 * data. Nothing here reads or saves anything. The kit's own gallery at /kit
 * shows the same section; this page lets it be opened by itself.
 */
export default function MotionPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-8 pb-28">
      <MotionGallery />
    </main>
  );
}
