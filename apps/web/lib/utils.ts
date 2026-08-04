import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number, currency = "BRL") {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
  }).format(value);
}

export function formatDate(value: string | Date | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Backend uses negative values as unlimited (mirrors API `isUnlimited`). */
export function formatPlanLimit(value: number, suffix?: string) {
  if (value < 0) return "Ilimitado";
  const formatted = value.toLocaleString("pt-BR");
  return suffix ? `${formatted} ${suffix}` : formatted;
}

/** Feature line for plan cards, e.g. "3 assentos" or "Assentos ilimitados". */
export function formatPlanFeature(value: number, unit: string) {
  if (value < 0) {
    const label = unit.charAt(0).toUpperCase() + unit.slice(1);
    return `${label} ilimitados`;
  }
  return `${value.toLocaleString("pt-BR")} ${unit}`;
}
