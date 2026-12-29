import { ChevronRight } from "lucide-react";

export const SETTING_LINE =
  "-mx-2 flex min-h-13 w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-[15px] hover:bg-accent";

/** One line that says what something is now, inside a button that opens it. */
export function SettingLine({
  title,
  value,
}: {
  title: string;
  value?: string;
}) {
  return (
    <>
      <span className="shrink-0 font-bold">{title}</span>
      <span className="as-typed min-w-0 flex-1 truncate text-right text-muted-foreground">
        {value}
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </>
  );
}
