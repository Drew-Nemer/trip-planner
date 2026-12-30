import { useSyncExternalStore } from "react";
import { followUnderway, isSaving } from "./underway";

/** `isSaving`, for a screen that has to follow it. */
export const useSaving = () =>
  useSyncExternalStore(followUnderway, isSaving, () => false);
