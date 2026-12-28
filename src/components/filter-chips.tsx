import Link from "next/link";

/**
 * A row of chips that narrow what an area shows, such as whose things. Like
 * the view switch, each chip is a link, so the choice lives in the address.
 */
export function FilterChips({
  label,
  options,
  current,
}: {
  /** What is being filtered, for screen readers: "Whose things". */
  label: string;
  options: { value: string; label: string; href: string }[];
  current: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Link
          key={option.value}
          href={option.href}
          replace
          scroll={false}
          aria-current={option.value === current ? "true" : undefined}
          className={`chip ${option.value === current ? "chip-on" : ""}`}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
