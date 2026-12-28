"use client";

import { useState } from "react";

/**
 * One of a few options inside a form, drawn as the joined grey track with a
 * white thumb. They are real radio buttons, so arrow keys move between them
 * and the choice is sent with the form under `name`.
 */
export function SegChoice({
  name,
  legend,
  options,
  defaultValue,
}: {
  name: string;
  /** What is being chosen, read out before the options. */
  legend: string;
  options: { value: string; label: string }[];
  defaultValue: string;
}) {
  const [chosen, setChosen] = useState(defaultValue);
  return (
    <div role="radiogroup" aria-label={legend} className="seg max-w-full">
      {options.map(({ value, label }) => (
        <label
          key={value}
          className={`seg-item has-focus-visible:ring-2 has-focus-visible:ring-ring ${
            value === chosen ? "seg-on" : ""
          }`}
        >
          <input
            type="radio"
            name={name}
            value={value}
            checked={value === chosen}
            onChange={() => setChosen(value)}
            className="sr-only"
          />
          {label}
        </label>
      ))}
    </div>
  );
}
