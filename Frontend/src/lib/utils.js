import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Shared look for the main page cards: wider, with roomier padding.
export const CARD_CLASS =
  "w-full max-w-2xl shadow-md [--card-spacing:--spacing(8)] sm:[--card-spacing:--spacing(10)]";

// "2026-12-19" -> "19/12/26"
export function formatIsoDate(iso) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year.slice(2)}`;
}

// Auto-inserts the slashes while typing: "191226" -> "19/12/26".
export function maskDmy(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length > 2) out += "/" + digits.slice(2, 4);
  if (digits.length > 4) out += "/" + digits.slice(4);
  return out;
}

// "19/12/26" (or "19/12/2026") -> "2026-12-19", or null if it isn't a real date.
export function parseDmy(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(value ?? "");
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// "2026-12-19" -> local Date at midnight (no timezone shift).
export function isoToDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Date -> "19/12/26"
export function dateToDmy(date) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${String(date.getFullYear()).slice(2)}`;
}
