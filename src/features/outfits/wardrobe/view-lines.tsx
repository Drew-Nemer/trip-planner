"use client";

import Link from "next/link";
import { MENU_ROW } from "@/components/kit/menu-style";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export type ViewLine = { label: string; href: string };

/** Lines for the menu on the stage, each to another way to see the looks. */
export const ViewLines = ({ lines }: { lines: ViewLine[] }) =>
  lines.map(({ label, href }) => (
    <DropdownMenuItem key={href} className={MENU_ROW} asChild>
      <Link href={href}>{label}</Link>
    </DropdownMenuItem>
  ));
