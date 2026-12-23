import type { Decimal } from "@prisma/client/runtime/library";

const LEGAL_STATUSES = ["v konkurze", "v likvidácii", "v reštrukturalizácii", "konkurz", "likvidácia"];

/** Convert Prisma Decimal or number to number, preserving null/undefined. */
export function num(val: Decimal | number | string | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const parsed = parseFloat(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return val.toNumber();
}

const EUR_UNITS: Record<string, { mil: string; tis: string }> = {
  sk: { mil: "mil. €", tis: "tis. €" },
  cz: { mil: "mil. €", tis: "tis. €" },
  de: { mil: "Mio. €", tis: "Tsd. €" },
  en: { mil: "M €", tis: "K €" },
  pl: { mil: "mln €", tis: "tys. €" },
  hu: { mil: "M €", tis: "ezer €" },
};

export function fmtEUR(val: Decimal | number | null | undefined, lang: string = "sk"): string {
  if (val === null || val === undefined) return "—";
  const n = num(val);
  if (n === null) return "—";
  const abs = Math.abs(n);
  const units = EUR_UNITS[lang] ?? EUR_UNITS.sk;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)} ${units.mil}`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)} ${units.tis}`;
  return `${n.toFixed(0)} €`;
}

function formatIntGrouped(n: number, sep: string): string {
  const rounded = Math.round(n);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return sign + digits;
}

export function fmtNum(val: Decimal | number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  const n = num(val);
  if (n === null) return "—";
  return formatIntGrouped(n / 1_000, "\u00a0");
}

/**
 * Format a value (string | number | null) as thousands of euros.
 * No € sign, 3 fewer zeros: 1 234 567 → "1 235"
 * Uses regular space (U+0020) as thousands separator for consistent rendering.
 * Used by screener table.
 */
export function fmtEurK(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "—";
  const n = typeof val === "string" ? parseFloat(val) : val;
  if (Number.isNaN(n)) return "—";
  return formatIntGrouped(n / 1000, " ");
}

/** Deterministic exact EUR formatting (zero Node vs browser ICU mismatch). */
export function fmtEurExact(n: number, lang: string = "sk"): string {
  const abs = Math.abs(n);
  const fixed = abs.toFixed(2);
  const [intPart, decPart] = fixed.split(".");
  const sign = n < 0 ? "-" : "";
  if (lang === "en") {
    return `${sign}${intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decPart}`;
  }
  const thouSep = lang === "de" ? "." : "\u00a0";
  return `${sign}${intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thouSep)},${decPart}`;
}

function getBratislavaParts(date: Date | string): Record<string, string> | null {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const out: Record<string, string> = {};
  for (const p of parts) out[p.type] = p.value;
  return out;
}

/** Deterministic date (Europe/Bratislava) — identical in SSR Node & client Chrome. */
export function fmtDateBratislava(date: Date | string | null | undefined, lang: string = "sk"): string {
  if (!date) return "—";
  const p = getBratislavaParts(date);
  if (!p) return "—";
  const day = Number(p.day);
  const month = Number(p.month);
  if (lang === "en") return `${p.day}/${p.month}/${p.year}`;
  if (lang === "hu") return `${p.year}. ${p.month}. ${p.day}.`;
  return `${day}. ${month}. ${p.year}`;
}

/** Deterministic date+time (Europe/Bratislava) — identical in SSR Node & client Chrome. */
export function fmtDateTimeBratislava(date: Date | string | null | undefined, lang: string = "sk"): string {
  if (!date) return "—";
  const p = getBratislavaParts(date);
  if (!p) return "—";
  if (lang === "en") return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
  if (lang === "hu") return `${p.year}.${p.month}.${p.day}. ${p.hour}:${p.minute}`;
  return `${p.day}. ${p.month}. ${p.year} ${p.hour}:${p.minute}`;
}

/** Deterministic month/year (Europe/Bratislava) — identical in SSR Node & client Chrome. */
export function fmtMonthYearBratislava(date: Date | string | null | undefined): string {
  if (!date) return "";
  const p = getBratislavaParts(date);
  if (!p) return "";
  return `${Number(p.month)}/${p.year}`;
}

export function fmtYear(date: Date | null | undefined): string {
  if (!date) return "—";
  return new Date(date).getUTCFullYear().toString();
}

/**
 * Splits a company name into lines at legal status keywords and parenthesized text.
 * e.g. "ABC s.r.o. v konkurze (od: 01.01.2023)" → ["ABC s.r.o.", "v konkurze", "(od: 01.01.2023)"]
 */
export function formatCompanyName(name: string): string[] {
  let remaining = name.trim();
  const lines: string[] = [];

  // Extract parenthesized parts first
  const parenMatch = remaining.match(/\([^)]*\)/g);
  if (parenMatch) {
    for (const p of parenMatch) {
      remaining = remaining.replace(p, "").trim();
    }
    // Clean up leftover commas/spaces
    remaining = remaining.replace(/,\s*$/, "").trim();
  }

  // Extract legal status keywords
  let foundStatus: string | null = null;
  for (const status of LEGAL_STATUSES) {
    const idx = remaining.toLowerCase().indexOf(status.toLowerCase());
    if (idx >= 0) {
      const before = remaining.slice(0, idx).replace(/,\s*$/, "").trim();
      const after = remaining.slice(idx).trim();
      if (before) lines.push(before);
      lines.push(after);
      foundStatus = status;
      break;
    }
  }

  if (!foundStatus && remaining) {
    lines.push(remaining);
  }

  // Append parenthesized parts as separate lines
  if (parenMatch) {
    for (const p of parenMatch) {
      lines.push(p.trim());
    }
  }

  return lines.length > 0 ? lines : [name];
}
