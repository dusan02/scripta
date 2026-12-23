"use client";

import Link from "next/link";
import { useT, useLang } from "@/components/LanguageProvider";
import { usePathname } from "next/navigation";
import { localizePath, delocalizePath, type Lang } from "@/lib/i18n";

const FOOTER_LINKS_I18N: Record<
  Lang,
  { orsr: string; screener: string; companies: string; glossary: string; pricing: string }
> = {
  sk: {
    orsr: "ORSR vyhľadávanie",
    screener: "Screener firiem",
    companies: "Firmy na Slovensku",
    glossary: "Slovník pojmov",
    pricing: "Cenník",
  },
  en: {
    orsr: "ORSR Registry Lookup",
    screener: "Company Screener",
    companies: "Companies in Slovakia",
    glossary: "Glossary",
    pricing: "Pricing",
  },
  de: {
    orsr: "Handelsregister-Suche (ORSR)",
    screener: "Firmen-Screener",
    companies: "Firmen in der Slowakei",
    glossary: "Glossar",
    pricing: "Preise",
  },
  cz: {
    orsr: "ORSR vyhledávání",
    screener: "Screener firem",
    companies: "Firmy na Slovensku",
    glossary: "Slovník pojmů",
    pricing: "Ceník",
  },
  hu: {
    orsr: "ORSR cégkeresés",
    screener: "Cégszűrő",
    companies: "Cégek Szlovákiában",
    glossary: "Fogalomtár",
    pricing: "Árazás",
  },
  pl: {
    orsr: "Wyszukiwarka ORSR",
    screener: "Screener firm",
    companies: "Firmy na Słowacji",
    glossary: "Słownik pojęć",
    pricing: "Cennik",
  },
};

export default function Footer() {
  const pathname = usePathname();
  const t = useT();
  const { lang } = useLang();
  const lhref = (p: string) => localizePath(p, lang);
  const { path: realPath } = delocalizePath(pathname || "/");

  if (
    realPath === "/" ||
    realPath === "/login" ||
    realPath === "/register" ||
    realPath === "/forgot-password" ||
    realPath === "/reset-password"
  ) {
    return null;
  }

  const labels = FOOTER_LINKS_I18N[lang] ?? FOOTER_LINKS_I18N.sk;

  return (
    <footer style={{ borderTop: "1px solid var(--border)", marginTop: "64px" }} className="no-print">
      <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <Link href={lhref("/slovnik/orsr")} className="hover:underline font-medium" style={{ color: "var(--text)" }}>
              {labels.orsr}
            </Link>
            <Link href="/screener" className="hover:underline">
              {labels.screener}
            </Link>
            <Link href={lhref("/firmy")} className="hover:underline">
              {labels.companies}
            </Link>
            <Link href="/slovnik" className="hover:underline">
              {labels.glossary}
            </Link>
            <Link href={lhref("/pricing")} className="hover:underline">
              {labels.pricing}
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5" style={{ color: "var(--text-muted)" }}>
            <Link href={lhref("/terms")} className="hover:underline">
              {t("home.terms")}
            </Link>
            <Link href={lhref("/privacy")} className="hover:underline">
              {t("home.footerPrivacy")}
            </Link>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            © {new Date().getFullYear()} Verifa.sk
          </span>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {t("footer.urcene")}
          </span>
        </div>
      </div>
    </footer>
  );
}
