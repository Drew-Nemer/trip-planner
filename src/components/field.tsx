import type { ReactNode } from "react";

/** A labelled form control. The label wraps the control, so no ids are needed. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is passed in as children
    <label className={`block ${className ?? ""}`}>
      <span className="field-label">
        {label}
        {hint && <span className="font-normal opacity-80"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}
