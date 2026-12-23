"use client";

import Link from "next/link";
import { useLang } from "@/components/LanguageProvider";
import { localizePath, type Lang } from "@/lib/i18n";
import { naceSectionToSlug } from "@/lib/seo-url";

const COPY: Record<
  Lang,
  {
    badge: string;
    heading: string;
    desc: string;
    browse: string;
    screener: string;
    byIndustry: string;
    manufacturing: string;
    trade: string;
    construction: string;
    byRegion: string;
  }
> = {
  sk: {
    badge: "Databáza firiem",
    heading: "Preskúmajte slovenské firmy",
    desc: "Vyhľadávajte a filtrujte 500 000+ slovenských spoločností podľa odvetvia, kraja, finančných ukazovateľov a ďalších kritérií.",
    browse: "Prehliadať firmy →",
    screener: "Screener",
    byIndustry: "Podľa odvetvia:",
    manufacturing: "Priemysel",
    trade: "Obchod",
    construction: "Stavebníctvo",
    byRegion: "Podľa regiónu:",
  },
  cz: {
    badge: "Databáze firem",
    heading: "Prozkoumejte slovenské firmy",
    desc: "Vyhledávejte a filtrujte 500 000+ slovenských společností podle odvětví, kraje, finančních ukazatelů a dalších kritérií.",
    browse: "Procházet firmy →",
    screener: "Screener",
    byIndustry: "Podle odvětví:",
    manufacturing: "Průmysl",
    trade: "Obchod",
    construction: "Stavebnictví",
    byRegion: "Podle regionu:",
  },
  de: {
    badge: "Firmendatenbank",
    heading: "Slowakische Unternehmen erkunden",
    desc: "Durchsuchen und filtern Sie über 500.000 slowakische Unternehmen nach Branche, Region, Finanzkennzahlen und weiteren Kriterien.",
    browse: "Firmen durchsuchen →",
    screener: "Screener",
    byIndustry: "Nach Branche:",
    manufacturing: "Industrie",
    trade: "Handel",
    construction: "Bauwesen",
    byRegion: "Nach Region:",
  },
  en: {
    badge: "Company database",
    heading: "Explore Slovak companies",
    desc: "Search and filter 500,000+ Slovak companies by industry, region, financial indicators and more.",
    browse: "Browse companies →",
    screener: "Screener",
    byIndustry: "By industry:",
    manufacturing: "Manufacturing",
    trade: "Trade",
    construction: "Construction",
    byRegion: "By region:",
  },
  hu: {
    badge: "Cégadatbázis",
    heading: "Szlovák vállalatok böngészése",
    desc: "Keressen és szűrjön több mint 500 000 szlovák vállalat között iparág, régió, pénzügyi mutatók és egyéb szempontok szerint.",
    browse: "Cégek böngészése →",
    screener: "Cégszűrő",
    byIndustry: "Iparág szerint:",
    manufacturing: "Ipar",
    trade: "Kereskedelem",
    construction: "Építőipar",
    byRegion: "Régió szerint:",
  },
  pl: {
    badge: "Baza firm",
    heading: "Przeglądaj słowackie firmy",
    desc: "Wyszukuj i filtruj ponad 500 000 słowackich spółek według branży, regionu, wskaźników finansowych i innych kryteriów.",
    browse: "Przeglądaj firmy →",
    screener: "Screener",
    byIndustry: "Według branży:",
    manufacturing: "Przemysł",
    trade: "Handel",
    construction: "Budownictwo",
    byRegion: "Według regionu:",
  },
};

export default function ScreenerCtaSection() {
  const { lang } = useLang();
  const c = COPY[lang] ?? COPY.sk;

  return (
    <section className="relative z-10 section-pad">
      <div className="max-w-[800px] mx-auto px-6">
        <div
          className="rounded-2xl p-8 sm:p-12 text-center"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-md)",
          }}
        >
          <div
            className="inline-block px-4 py-2 rounded-full text-[12px] font-semibold mb-4"
            style={{ background: "var(--accent-light)", border: "1px solid var(--accent-border)", color: "var(--accent)" }}
          >
            🔍 {c.badge}
          </div>

          <h2 className="font-black leading-tight mb-3" style={{ fontSize: "clamp(24px, 3.5vw, 32px)" }}>
            {c.heading}
          </h2>

          <p className="text-[var(--text-secondary)] leading-relaxed mb-6 mx-auto" style={{ fontSize: "clamp(14px, 2vw, 16px)", maxWidth: 520 }}>
            {c.desc}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={localizePath("/firmy", lang)}
              className="inline-block px-8 py-3.5 rounded-xl no-underline font-bold text-[15px] transition-all hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
            >
              {c.browse}
            </Link>
            <Link
              href="/screener"
              className="inline-block px-6 py-3.5 rounded-xl no-underline font-bold text-[15px] transition-all hover:opacity-90"
              style={{ border: "1px solid var(--border)", color: "var(--text)" }}
            >
              {c.screener}
            </Link>
          </div>

          {/* Hub links for crawl discovery */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[13px]">
            <span style={{ color: "var(--text-muted)" }}>{c.byIndustry}</span>
            <Link href={localizePath(`/firmy/${naceSectionToSlug("C")}`, lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              {c.manufacturing}
            </Link>
            <Link href={localizePath(`/firmy/${naceSectionToSlug("G")}`, lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              {c.trade}
            </Link>
            <Link href={localizePath(`/firmy/${naceSectionToSlug("F")}`, lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              {c.construction}
            </Link>
            <Link href={localizePath(`/firmy/${naceSectionToSlug("J")}`, lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              IT
            </Link>
            <span style={{ color: "var(--text-muted)" }}>·</span>
            <span style={{ color: "var(--text-muted)" }}>{c.byRegion}</span>
            <Link href={localizePath("/kraj/SK010", lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              Bratislava
            </Link>
            <Link href={localizePath("/kraj/SK042", lang)} className="hover:underline" style={{ color: "var(--accent)" }}>
              Košice
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
