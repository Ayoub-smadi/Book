import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString: string) {
  try {
    return format(new Date(dateString), "MMM d, yyyy");
  } catch {
    return dateString;
  }
}

export function calculateEstimatedTime(chapters: number, words: number) {
  // Rough estimate: ~10 seconds per chapter + base setup time
  const totalSeconds = 15 + (chapters * (words / 150));
  if (totalSeconds < 60) return `${Math.ceil(totalSeconds)} seconds`;
  return `${Math.ceil(totalSeconds / 60)} minutes`;
}
