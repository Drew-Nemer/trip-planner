"use client";

import { useState } from "react";
import { InviteLinkBox } from "@/components/invite-link-box";

/** "I have an invite link", which turns into the line to paste it in. */
export function InviteLine() {
  const [open, setOpen] = useState(false);
  return open ? (
    <InviteLinkBox label="Paste your link" focus />
  ) : (
    <button type="button" onClick={() => setOpen(true)}>
      I have an invite link
    </button>
  );
}
