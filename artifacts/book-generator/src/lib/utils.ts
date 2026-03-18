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

export function calculateEstimatedTime(_chapters: number, words: number) {
  // All chapters generated in parallel — time ~ single chapter + overhead
  const singleChapterSec = Math.ceil(words / 120);
  const totalSeconds = 8 + singleChapterSec; // outline + parallel write + save
  if (totalSeconds < 60) return `~${totalSeconds} seconds`;
  return `~${Math.ceil(totalSeconds / 60)} min`;
}
