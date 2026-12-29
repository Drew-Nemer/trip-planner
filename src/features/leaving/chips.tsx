/** A few words to tap instead of typing. One can be on, or none. */
export function Chips({
  label,
  choices,
  chosen,
  onChoose,
  quiet = false,
}: {
  label: string;
  choices: { key: string; name: string }[];
  chosen: string | null;
  onChoose: (key: string | null) => void;
  /** The choices say enough, so the label is only read out. */
  quiet?: boolean;
}) {
  if (choices.length === 0) return null;
  return (
    <fieldset className="min-w-0">
      <legend className={quiet ? "sr-only" : "field-label"}>{label}</legend>
      {/* One line to swipe on a phone, so the house stays in sight above. */}
      <div className="-mx-1 flex gap-2 px-1 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap">
        {choices.map(({ key, name }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === chosen}
            className={`chip press min-h-11 shrink-0 cursor-pointer px-4 ${key === chosen ? "chip-on" : ""}`}
            onClick={() => onChoose(key === chosen ? null : key)}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
