import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names, letting a later one win over an earlier one that sets
 * the same thing. shadcn/ui's pieces use it so a caller can restyle them.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
