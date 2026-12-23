/**
 * Client-safe constants, types, and label helpers for the Screener and SEO URLs.
 *
 * IMPORTANT: Never import `@/lib/prisma` or any server-only module here!
 * Client components (`screener-chips.tsx`, `screener-filters.tsx`, `company-header.tsx`,
 * `ScreenerCtaSection.tsx` via `seo-url.ts`) import from this file so Prisma and
 * database schema/queries stay strictly server-side.
 */

export type ScreenerTier = "FREE" | "AUTH" | "PREMIUM";

export type ScreenerFilterOptions = {
  naceSections: Array<{ section: string; sectionName: string }>;
  legalForms: Array<{ value: string; label: string; count: number }>;
  ownershipTypes: Array<{ value: string; label: string }>;
  cities: Array<{ value: string; label: string; count: number; kraj?: string }>;
  kraje: Array<{ value: string; label: string; count: number }>;
  okresy: Array<{ value: string; label: string; count: number }>;
  sizeCategories: Array<{ value: string; label: string; count?: number }>;
  statuses: Array<{ value: string; label: string; count?: number }>;
};

// ═══════════════════════════════════════════════════════════════
// NACE Rev. 2 section mapping (public EU classification standard)
// ═══════════════════════════════════════════════════════════════

export const NACE_SECTION_MAP: Array<{ section: string; sectionName: string; min: number; max: number }> = [
  { section: "A", sectionName: "Poľnohospodárstvo, lesníctvo a rybárstvo", min: 1, max: 3 },
  { section: "B", sectionName: "Ťažba a dobývanie", min: 5, max: 9 },
  { section: "C", sectionName: "Priemyselná výroba", min: 10, max: 33 },
  { section: "D", sectionName: "Výroba a rozvod elektriny, plynu a vody", min: 35, max: 35 },
  { section: "E", sectionName: "Zásobovanie vodou a odvod odpadových vôd", min: 36, max: 39 },
  { section: "F", sectionName: "Stavebníctvo", min: 41, max: 43 },
  { section: "G", sectionName: "Veľkoobchod a maloobchod", min: 45, max: 47 },
  { section: "H", sectionName: "Doprava a skladovanie", min: 49, max: 53 },
  { section: "I", sectionName: "Ubytovanie a stravovanie", min: 55, max: 56 },
  { section: "J", sectionName: "Informačné a komunikačné technológie", min: 58, max: 63 },
  { section: "K", sectionName: "Finančné a poisťovacie činnosti", min: 64, max: 66 },
  { section: "L", sectionName: "Činnosti súvisiace s nehnuteľnosťami", min: 68, max: 68 },
  { section: "M", sectionName: "Profesionálne, vedecké a technické činnosti", min: 69, max: 75 },
  { section: "N", sectionName: "Administratívne a podporné služby", min: 77, max: 82 },
  { section: "O", sectionName: "Verejná správa a obrana", min: 84, max: 84 },
  { section: "P", sectionName: "Vzdelávanie", min: 85, max: 85 },
  { section: "Q", sectionName: "Zdravotníctvo a sociálna pomoc", min: 86, max: 88 },
  { section: "R", sectionName: "Kultúra, umenie a zábava", min: 90, max: 93 },
  { section: "S", sectionName: "Ostatné činnosti služieb", min: 94, max: 96 },
  { section: "T", sectionName: "Činnosti domácností ako zamestnávateľov", min: 97, max: 98 },
  { section: "U", sectionName: "Činnosti extrateritoriálnych organizácií", min: 99, max: 99 },
];

export function naceSectionToPrefixFilter(section: string): { gte: string; lt: string } | null {
  const entry = NACE_SECTION_MAP.find((e) => e.section === section.toUpperCase());
  if (!entry) return null;
  const minStr = String(entry.min).padStart(2, "0");
  const maxStr = String(entry.max + 1).padStart(2, "0");
  return { gte: minStr, lt: maxStr };
}

export function getNaceSections() {
  return NACE_SECTION_MAP.map((e) => ({
    section: e.section,
    sectionName: e.sectionName,
  }));
}

export function getNaceSectionLabel(section: string | null): string | null {
  if (!section) return null;
  const entry = NACE_SECTION_MAP.find((e) => e.section === section.toUpperCase());
  return entry?.sectionName || null;
}

export function getNaceSectionFromCode(naceCode: string | null): string | null {
  if (!naceCode) return null;
  const prefix = parseInt(naceCode.slice(0, 2), 10);
  if (isNaN(prefix)) return null;
  const entry = NACE_SECTION_MAP.find((e) => prefix >= e.min && prefix <= e.max);
  return entry?.section || null;
}

const NACE_SECTION_GENITIVE: Record<string, string> = {
  A: "poľnohospodárstva, lesníctva a rybárstva",
  B: "ťažby a dobývania",
  C: "priemyselnej výroby",
  D: "výroby a rozvodu elektriny, plynu a vody",
  E: "zásobovania vodou a odvod odpadových vôd",
  F: "stavebníctva",
  G: "veľkoobchodu a maloobchodu",
  H: "dopravy a skladovania",
  I: "ubytovania a stravovania",
  J: "informačných a komunikačných technológií",
  K: "finančných a poisťovacích činností",
  L: "činností súvisiacich s nehnuteľnosťami",
  M: "profesionálnych, vedeckých a technických činností",
  N: "administratívnych a podporných služieb",
  O: "verejnej správy a obrany",
  P: "vzdelávania",
  Q: "zdravotníctva a sociálnej pomoci",
  R: "kultúry, umenia a zábavy",
  S: "ostatných činností služieb",
  T: "činností domácností ako zamestnávateľov",
  U: "činností extrateritoriálnych organizácií",
};

export function getNaceSectionGenitive(section: string | null): string | null {
  if (!section) return null;
  return NACE_SECTION_GENITIVE[section.toUpperCase()] || getNaceSectionLabel(section);
}

// ═══════════════════════════════════════════════════════════════
// kraj (NUTS3) labels — official Eurostat / ŠÚ SR codes:
//   SK022 = Trenčiansky kraj (SK0221..SK0229)
//   SK023 = Nitriansky kraj  (SK0231..SK0237)
// ═══════════════════════════════════════════════════════════════

export const KRAJ_LABELS: Record<string, string> = {
  SK010: "Bratislavský kraj",
  SK021: "Trnavský kraj",
  SK022: "Trenčiansky kraj",
  SK023: "Nitriansky kraj",
  SK031: "Žilinský kraj",
  SK032: "Banskobystrický kraj",
  SK041: "Prešovský kraj",
  SK042: "Košický kraj",
  SKZZZ: "Nezistené",
};

export const KRAJ_LABELS_LOCATIVE: Record<string, string> = {
  SK010: "Bratislavskom kraji",
  SK021: "Trnavskom kraji",
  SK022: "Trenčianskom kraji",
  SK023: "Nitrianskom kraji",
  SK031: "Žilinskom kraji",
  SK032: "Banskobystrickom kraji",
  SK041: "Prešovskom kraji",
  SK042: "Košickom kraji",
};

export function getKrajLabelLocative(value: string | null): string | null {
  if (!value) return null;
  return KRAJ_LABELS_LOCATIVE[value] || KRAJ_LABELS[value] || value;
}

export function getKrajLabel(value: string | null): string | null {
  if (!value) return null;
  return KRAJ_LABELS[value] || value;
}

export function getKrajOptions() {
  return Object.entries(KRAJ_LABELS)
    .filter(([code]) => code !== "SKZZZ")
    .map(([value, label]) => ({ value, label }));
}
