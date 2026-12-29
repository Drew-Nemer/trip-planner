/** The note about a look. Links once had a field of their own. */
export const noteOf = ({
  notes,
  inspo,
}: {
  notes: string | null;
  inspo: string | null;
}) => [notes, inspo].filter(Boolean).join("\n");
