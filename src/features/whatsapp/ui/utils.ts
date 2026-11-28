// Copied from wacrm src/lib/utils.ts (MIT, © 2026 Arnas Donauskas). See THIRD_PARTY_NOTICES.md.
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
