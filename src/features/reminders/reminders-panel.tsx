"use client";

import { Share } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { APP_NAME } from "@/lib/app";
import type { ReminderKind } from "@/lib/database.types";
import { forgetPhone, keepPhone, sendTest } from "./actions";
import { KIND_WORDS, REMINDER_KINDS } from "./kinds";
import {
  countdown,
  type Phone,
  type ScreenName,
  STATUS,
  screenFor,
  TEST,
  TEST_WAIT_SECONDS,
  type Test,
} from "./screens";
import {
  aboutPhone,
  asData,
  currentSubscription,
  keep,
  lookAtPhone,
  lookAtTest,
  readKept,
  subscribe,
  timeZoneHere,
} from "./this-phone";

const TICK_MS = 1000;

/**
 * Turns reminders on for the phone it is open on, one step at a time, and
 * ends with a real one on the locked screen. Focus, sounds and hidden words
 * can't be seen from here, so that test is part of turning them on.
 */
export function RemindersPanel({
  spaceKey,
  publicKey,
}: {
  spaceKey: string;
  publicKey: string;
}) {
  const [phone, setPhone] = useState<Phone | null>(null);
  const [now, setNow] = useState(() => 0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const look = useCallback(async () => {
    const seen = await lookAtPhone(spaceKey);
    const test = seen.test && (await lookAtTest(seen.test));
    setPhone({ ...seen, test });
    setNow(Date.now());
  }, [spaceKey]);

  // A setting can change, a test arrive or time run out while this is open.
  useEffect(() => {
    const lookAgain = () => {
      if (!document.hidden) look().catch(() => {});
    };
    lookAgain();
    const timer = setInterval(lookAgain, TICK_MS);
    document.addEventListener("visibilitychange", lookAgain);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", lookAgain);
    };
  }, [look]);

  if (!phone) return <p className="mt-1 min-h-40" aria-hidden />;

  /** Runs one step, and says so in words when it doesn't work. */
  const attempt = async (step: () => Promise<void>, trouble: string) => {
    setBusy(true);
    setFailed(null);
    try {
      await step();
      await look();
    } catch (error) {
      console.error(error);
      setFailed(trouble);
    }
    setBusy(false);
  };

  const turnOn = async () => {
    // Before anything else: an iPhone only asks right after a tap.
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return look();
    await attempt(async () => {
      const subscription = await subscribe(publicKey);
      const { endpoint } = subscription;
      await keepPhone(spaceKey, subscription, aboutPhone(spaceKey));
      const zone = timeZoneHere();
      keep(spaceKey, {
        on: true,
        endpoint,
        zone,
        told: Date.now(),
        quiet: false,
      });
      const id = await sendTest(spaceKey, endpoint);
      const test: Test = {
        id,
        due: Date.now() + TEST_WAIT_SECONDS * 1000,
        arrivedAt: null,
        inView: false,
        tapped: false,
        saw: null,
        words: null,
      };
      keep(spaceKey, { test });
    }, "That didn’t work. Check your signal and try again.");
  };

  const turnOff = () =>
    attempt(async () => {
      const subscription = await currentSubscription();
      if (subscription) await forgetPhone(spaceKey, subscription.endpoint);
      keep(spaceKey, { on: false, test: null, endpoint: null });
    }, "Reminders are still on. Check your signal and try again.");

  const pick = (kind: ReminderKind, on: boolean) => {
    const before = readKept(spaceKey).kinds;
    const kinds = REMINDER_KINDS.filter((one) =>
      one === kind ? on : before.includes(one),
    );
    // Shown at once, and put back if the server never heard of it.
    const show = (now: ReminderKind[]) => {
      keep(spaceKey, { kinds: now });
      setPhone((seen) => seen && { ...seen, kinds: now });
    };
    show(kinds);
    return attempt(async () => {
      try {
        const subscription = await currentSubscription();
        if (!subscription) return;
        await keepPhone(spaceKey, asData(subscription), aboutPhone(spaceKey));
      } catch (error) {
        show(before);
        throw error;
      }
    }, "That didn’t save. Check your signal and try again.");
  };

  const answer = (changes: Partial<Test>) => {
    if (!phone.test) return;
    const test = { ...phone.test, ...changes };
    keep(spaceKey, { test });
    setPhone({ ...phone, test });
  };

  const name = screenFor(phone, now);
  const main = (label: string) => (
    <button
      type="button"
      className="btn btn-primary mt-5 w-full sm:w-auto"
      disabled={busy}
      onClick={turnOn}
    >
      {busy ? "One moment…" : label}
    </button>
  );
  const small = (label: string, onClick: () => void) => (
    <button
      type="button"
      className="tool -ml-2.5 underline underline-offset-4"
      disabled={busy}
      onClick={onClick}
    >
      {label}
    </button>
  );

  const screens: Record<ScreenName, () => ReactNode> = {
    computer: () => (
      <Said>
        Your iPhone can tell you when to leave for each plan. Open this page in
        the app on your iPhone to turn that on.
      </Said>
    ),
    install: () => (
      <>
        <Title>First, put the app on your Home Screen</Title>
        <Steps>
          <li>
            Tap Share <Share className="inline size-4" aria-hidden />. If you
            don’t see it, tap the ••• button first.
          </li>
          <li>
            Tap <b>Add to Home Screen</b>, leave <b>Open as Web App</b> on, and
            tap <b>Add</b>.
          </li>
          <li>
            Open <b>{APP_NAME}</b> from your Home Screen and come back to
            Profile.
          </li>
        </Steps>
      </>
    ),
    "old-phone": () => (
      <Said>
        Reminders need iOS 16.4 or later. Open Settings, then General, then
        Software Update.
      </Said>
    ),
    off: () => (
      <>
        <Said>
          You’ll hear 10 minutes before it’s time to leave, and at 8 PM about
          tomorrow. Nothing else, and you can switch off either one.
        </Said>
        {main(failed ? "Try again" : "Turn on reminders")}
        <Said>
          Your iPhone may ask for permission: tap <b>Allow</b>. Then lock it,
          and a test arrives about {TEST_WAIT_SECONDS} seconds later.
        </Said>
        <Said>
          They need a signal, so don’t let them be your only alarm. Set your
          wake-up in Clock, and medicine you can’t miss in Health.
        </Said>
      </>
    ),
    dropped: () => (
      <>
        <Said>
          This happens now and then, for example after an update. One tap brings
          them back.
        </Said>
        {main("Turn on reminders")}
        <div className="mt-3">{small("Leave them off", turnOff)}</div>
      </>
    ),
    blocked: () => (
      <>
        <Title>Allow notifications first</Title>
        <Steps>
          <li>
            Open <b>Settings</b> and tap <b>Notifications</b>.
          </li>
          <li>
            Tap <b>{APP_NAME}</b> in the list.
          </li>
          <li>
            Turn on <b>Allow Notifications</b>, then come back here.
          </li>
        </Steps>
      </>
    ),
    wait: () => (
      <>
        <Title>Lock your phone now</Title>
        <p className="mt-2 font-display text-5xl tabular-nums" role="timer">
          {countdown((phone.test?.due ?? now) - now)}
        </p>
        <Said>
          Your locked screen lights up with this. Read it, then tap it.
        </Said>
        <Notice title={TEST.title} text={TEST.body} />
      </>
    ),
    ask: () => (
      <>
        <Title>Did the test show up on your locked phone?</Title>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => answer({ saw: true })}
          >
            Yes, it showed up
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => answer({ saw: false })}
          >
            No, I didn’t see it
          </button>
        </div>
      </>
    ),
    words: () => (
      <>
        <Title>What did your locked screen say?</Title>
        <Choice onClick={() => answer({ words: "shown" })}>
          <Notice title={TEST.title} text={TEST.body} />
        </Choice>
        <Choice onClick={() => answer({ words: "hidden" })}>
          <Notice title={APP_NAME} text="Notification" />
        </Choice>
        <Said>
          If the words only appeared when you looked at the phone, pick the
          first one.
        </Said>
      </>
    ),
    covered: () => (
      <>
        <Title>Let the words show</Title>
        <Steps>
          <li>
            Open <b>Settings</b>, then <b>Notifications</b>, then{" "}
            <b>{APP_NAME}</b>.
          </li>
          <li>
            Tap <b>Show Previews</b> and choose <b>Always</b>.
          </li>
          <li>Come back here and send another test.</li>
        </Steps>
        <Said>
          This changes only this app. Anyone who can see your phone can then
          read its reminders.
        </Said>
        {main("Send another test")}
        <div className="mt-3">
          {small("Leave them hidden", () => answer({ words: "fine" }))}
        </div>
      </>
    ),
    open: () => (
      <>
        <Title>Once more, with your phone locked</Title>
        <Said>
          That one arrived while this page was open. The one that counts is on a
          locked phone.
        </Said>
        {main("Send another test")}
        <div className="mt-3">
          {small("My phone was locked, and it showed up", () =>
            answer({ inView: false, saw: true }),
          )}
        </div>
      </>
    ),
    hidden: () => (
      <>
        <Title>It reached your phone, but didn’t show</Title>
        <Steps>
          <li>
            Swipe down from the top right corner. If <b>Focus</b> or Do Not
            Disturb is on, turn it off.
          </li>
          <li>
            Open <b>Settings</b>, <b>Notifications</b>, <b>{APP_NAME}</b>. Tick
            Lock Screen, Notification Center and Banners, turn on Sounds, and
            choose Immediate Delivery if you see it.
          </li>
          <li>Wearing an Apple Watch? It may have shown there instead.</li>
        </Steps>
        {main("Send another test")}
      </>
    ),
    missing: () => (
      <>
        <Title>The test didn’t reach your phone</Title>
        <Steps>
          <li>
            Check that airplane mode is off and a web page opens in Safari.
          </li>
          <li>
            Swipe down from the top right corner. If <b>Focus</b> or Do Not
            Disturb is on, turn it off.
          </li>
          <li>
            Open <b>Settings</b>, <b>Notifications</b>, <b>{APP_NAME}</b>, and
            check that Allow Notifications and Lock Screen are on.
          </li>
        </Steps>
        {main("Send another test")}
      </>
    ),
    works: () => (
      <>
        <ul className="mt-2 max-w-prose divide-y divide-border">
          {REMINDER_KINDS.map((kind) => (
            <KindSwitch
              key={kind}
              {...KIND_WORDS[kind]}
              on={phone.kinds.includes(kind)}
              onChange={(on) => pick(kind, on)}
            />
          ))}
        </ul>
        <Said>
          A plan needs a time and a way there. Without those there is nothing to
          remind you of.
        </Said>
        <div className="mt-3 flex flex-wrap gap-x-4">
          {small("Send another test", turnOn)}
        </div>
      </>
    ),
  };

  // Every screen of a phone that has them on offers the way out.
  const canTurnOff = phone.on && name !== "dropped" && name !== "wait";
  return (
    <div>
      <p
        aria-live="polite"
        className={`mt-1 text-[15px] font-semibold ${name === "works" ? "text-pine" : "text-muted-foreground"}`}
      >
        {name === "works" && phone.kinds.length === 0
          ? "On, with nothing picked"
          : STATUS[name]}
      </p>
      {failed && (
        <p role="alert" className="mt-2 text-[15px] text-clay">
          {failed}
        </p>
      )}
      {screens[name]()}
      {canTurnOff && <div>{small("Turn reminders off", turnOff)}</div>}
    </div>
  );
}

function KindSwitch({
  name,
  when,
  on,
  onChange,
}: {
  name: string;
  when: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="flex items-center gap-4 py-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-semibold">{name}</span>
        <span className="block text-[15px] text-muted-foreground">{when}</span>
      </label>
      <Switch id={id} checked={on} onCheckedChange={onChange} />
    </li>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h3 className="mt-4 text-lg font-semibold">{children}</h3>;
}

function Said({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 max-w-prose text-[15px] text-muted-foreground [&_b]:text-foreground">
      {children}
    </p>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="mt-3 max-w-prose list-decimal space-y-2 pl-6 text-[15px] marker:font-semibold marker:text-muted-foreground">
      {children}
    </ol>
  );
}

/** A notification as a locked iPhone shows it, near enough to recognize. */
function Notice({ title, text }: { title: string; text: string }) {
  return (
    <span className="card mt-3 flex w-full max-w-sm items-center gap-3 p-3 text-left">
      {/* biome-ignore lint/performance/noImgElement: a small fixed icon */}
      <img
        src="/icons/icon-192.png"
        width={38}
        height={38}
        alt=""
        className="shrink-0 rounded-[9px]"
      />
      <span className="min-w-0 text-[15px] leading-snug">
        <span className="block font-semibold">{title}</span>
        <span className="block text-muted-foreground">{text}</span>
      </span>
    </span>
  );
}

function Choice({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="block w-full max-w-sm cursor-pointer rounded-2xl"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
