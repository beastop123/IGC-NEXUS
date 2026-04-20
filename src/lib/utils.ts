import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIST(dateString: string | undefined | null, fmt = "dd MMM yyyy, HH:mm") {
  if (!dateString) return "—";
  try {
    return format(parseISO(dateString), fmt);
  } catch {
    return dateString;
  }
}

export function formatMonoNumber(num: number | undefined | null, decimals = 1) {
  if (num === null || num === undefined) return "—";
  return num.toFixed(decimals);
}
