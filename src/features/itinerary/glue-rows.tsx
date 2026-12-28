import { Hourglass, Lock, Sparkles, TriangleAlert } from "lucide-react";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { DayRow, MomentMark, RowTime, Stretch } from "./day-row";
import type { DayRowItem } from "./day-rows";
import type { Glue } from "./glue";

/** "7:15 PM", kept on one line. */
const clock = (at: string) => formatTime(at).replace(" ", "\u00a0");
const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/** "2 hr free", or "about 2 hr free" when that rests on a guess. */
function freeWords(free: NonNullable<Glue["free"]>): string {
  return `${free.known ? "" : "about "}${formatDrive(free.minutes)} free`;
}

function Line({ words }: { words: string }) {
  return (
    <span className="as-typed block pt-2 pb-3 text-sm leading-snug font-semibold">
      {words}
    </span>
  );
}

/**
 * The lines above a plan, in time order: what clashes, how long is free,
 * when to get ready, when to leave. Free time is said once, together with
 * whatever ends it: "2 hr free, leave by 5:35 PM".
 */
export function glueRows(
  plan: Activity,
  glue: Glue,
  timing: PlanTiming | undefined,
): DayRowItem[] {
  const rows: DayRowItem[] = [];
  const { free, wait, overlap, readyAt, leaveAt, late } = glue;
  const room = free?.roomFor ? `Room for ${free.roomFor}` : null;
  const spare = free ? `${freeWords(free)}, ` : "";
  const add = (row: Omit<DayRowItem, "plan">) =>
    rows.push({ ...row, key: `${row.key}-${plan.id}`, plan: false });

  if (wait !== null) {
    add({
      key: "wait",
      at: null,
      node:
        wait < 0 ? (
          <Problem
            words={`The next one leaves ${formatDrive(-wait)} before this one arrives`}
          />
        ) : (
          <DayRow
            mark={<MomentMark icon={Hourglass} tint="icon-ink tint-sky-600" />}
          >
            <Line
              words={
                wait === 0
                  ? "No wait: the next one leaves as this one arrives"
                  : `${formatDrive(wait)} to wait`
              }
            />
          </DayRow>
        ),
    });
  }
  if (overlap) {
    add({
      key: "overlap",
      at: null,
      node: (
        <Problem
          words={`Overlaps with ${overlap.title} by ${formatDrive(overlap.minutes)}`}
        />
      ),
    });
  }
  if (free && !readyAt && !leaveAt) {
    add({
      key: "free",
      at: null,
      node: (
        <Stretch height={free.height}>
          <span className="font-semibold text-foreground">
            {capitalised(freeWords(free))}
          </span>
          {room && ` · ${room}`}
        </Stretch>
      ),
    });
  }
  if (free && (readyAt || leaveAt)) {
    add({
      key: "gap",
      at: null,
      node: <Stretch height={free.height / 2}>{room}</Stretch>,
    });
  }
  if (readyAt) {
    const words = glue.changing ? "change outfits" : "get ready";
    add({
      key: "ready",
      at: readyAt,
      say: `${words} for ${plan.title}`,
      node: (
        <DayRow
          time={<RowTime at={readyAt} quiet />}
          mark={<MomentMark icon={Sparkles} tint="icon-ink tint-amber-600" />}
        >
          <Line
            words={capitalised(`${spare}${words} from ${clock(readyAt)}`)}
          />
        </DayRow>
      ),
    });
  }
  if (timing) {
    const way = TRAVEL_MODES[timing.mode];
    const journey = `${formatDrive(timing.travelMinutes)} ${way.by} from ${timing.from}`;
    // A time the traveller set is theirs, not worked back from an estimate.
    const theirs = leaveAt !== null && plan.leave_at?.slice(0, 5) === leaveAt;
    add({
      key: "leave",
      at: leaveAt,
      say: leaveAt ? `leave for ${plan.title}` : undefined,
      node: (
        <DayRow
          time={leaveAt ? <RowTime at={leaveAt} quiet /> : undefined}
          mark={<MomentMark icon={way.icon} tint="icon-ink tint-sky-600" />}
        >
          <span className="as-typed block pt-2 pb-3 text-sm leading-snug text-muted-foreground">
            {leaveAt && (
              <>
                <span className="font-semibold text-foreground">
                  {capitalised(
                    `${readyAt ? "" : spare}leave ${theirs ? "at" : "by"} ${clock(leaveAt)}`,
                  )}
                </span>
                {/* Kept on the first part's line, so no line starts with it. */}
                {"\u00a0· "}
              </>
            )}
            {journey}
            {timing.locked && (
              <Lock
                className="ml-1 inline size-3 align-baseline opacity-70"
                aria-label="locked in by you"
              />
            )}
            {late && (
              <span className="mt-0.5 block font-medium text-destructive">
                That is {formatDrive(late.minutes)} before {late.title} ends
              </span>
            )}
          </span>
        </DayRow>
      ),
    });
  }
  return rows;
}

/** Two plans that cannot both happen, said plainly. */
function Problem({ words }: { words: string }) {
  return (
    <DayRow mark={<MomentMark icon={TriangleAlert} tint="text-destructive" />}>
      <span className="as-typed block pt-2 pb-3 text-sm leading-snug font-medium text-destructive">
        {words}
      </span>
    </DayRow>
  );
}
