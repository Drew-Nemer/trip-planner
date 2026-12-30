/**
 * Saves the words. False when that did not work. `now` is what stands there
 * after it, for a field that keeps another person's words as well.
 */
export type SaveWords = (
  words: string,
  /** The words as they were when the typing began. */
  was: string,
) => Promise<boolean | { now: string }>;

/**
 * What is typed in one field and what of it is saved. `onSave` is asked for
 * anew at each save, and `show` hears of every change to the words.
 */
export function wordField(
  value: string,
  { onSave, show }: { onSave: () => SaveWords; show: (words: string) => void },
) {
  let typed = value;
  let known = value;
  /** How the last save goes, for whoever asks while it is under way. */
  let saving = Promise.resolve(true);
  const type = (next: string) => {
    typed = next;
    show(next);
  };
  /** What is saved by now. It never goes over what is being typed. */
  const arrive = (next: string) => {
    if (typed.trim() !== known.trim()) return;
    known = next;
    type(next);
  };
  const send = async (next: string, was: string) => {
    const result = await onSave()(next, was);
    if (!result) known = was;
    else if (result !== true) arrive(result.now);
    return Boolean(result);
  };
  const save = async () => {
    const [next, was] = [typed, known];
    // Leaving the field began a save, and closing the panel asks how it went.
    if (next.trim() === was.trim()) return saving;
    // Said first, so that Enter and then leaving the field don't save twice.
    known = next;
    saving = send(next, was);
    const isSaved = await saving;
    if (!isSaved) saving = Promise.resolve(true);
    return isSaved;
  };
  return { type, arrive, save };
}
