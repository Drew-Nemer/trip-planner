"use client";

import { useEffect } from "react";
import { toast } from "@/components/kit/toast-store";
import { noteInAddress } from "@/lib/address";

/**
 * Says why the shelves are here and not the look that was asked for, by an
 * old link or by someone else deleting it meanwhile. It draws nothing.
 */
export function GoneLook() {
  useEffect(() => {
    noteInAddress({ look: null, days: "all" });
    toast("That outfit was deleted");
  }, []);
  return null;
}
