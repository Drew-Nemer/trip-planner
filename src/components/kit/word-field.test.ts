import { expect, test, vi } from "vitest";
import { type SaveWords, wordField } from "./word-field";

/** A field in a panel, and the answers to its saves, given by hand. */
function open(value: string) {
  const answers: ((worked: boolean) => void)[] = [];
  const onSave = vi.fn<SaveWords>(
    () => new Promise((answer) => answers.push(answer)),
  );
  const field = wordField(value, { onSave: () => onSave, show: () => {} });
  return { field, onSave, answers };
}

test("closing during a save that fails keeps the panel open", async () => {
  const { field, onSave, answers } = open("");
  field.type("Charge the camera");
  const onLeaving = field.save();
  const onClosing = field.save();
  answers[0](false);
  expect(await onLeaving).toBe(false);
  expect(await onClosing).toBe(false);
  expect(onSave).toHaveBeenCalledTimes(1);
});

test("the words go again after a save that failed", async () => {
  const { field, onSave, answers } = open("");
  field.type("Charge the camera");
  const first = field.save();
  answers[0](false);
  await first;
  const second = field.save();
  answers[1](true);
  expect(await second).toBe(true);
  expect(onSave).toHaveBeenLastCalledWith("Charge the camera", "");
});

test("words put back by hand after a failure leave nothing to save", async () => {
  const { field, onSave, answers } = open("Camera");
  field.type("Cameras");
  const first = field.save();
  answers[0](false);
  await first;
  field.type("Camera");
  expect(await field.save()).toBe(true);
  expect(onSave).toHaveBeenCalledTimes(1);
});
