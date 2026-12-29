import { pushKeys } from "./keys";
import { RemindersPanel } from "./reminders-panel";

/** Reminders on this phone: off until someone turns them on here. */
export function RemindersSection({ spaceKey }: { spaceKey: string }) {
  const keys = pushKeys();
  if (!keys) return null;
  return (
    <section id="reminders" className="mt-10 scroll-mt-6">
      <h2 className="font-display text-2xl">Reminders</h2>
      <RemindersPanel spaceKey={spaceKey} publicKey={keys.publicKey} />
    </section>
  );
}
