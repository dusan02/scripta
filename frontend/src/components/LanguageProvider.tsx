"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Lang, translate, VALID_LANGS } from "@/lib/i18n";

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = "verifa-lang";

const URL_PREFIX_TO_LANG: Record<string, Lang> = {
  en: "en",
  de: "de",
  cs: "cz",
  hu: "hu",
  pl: "pl",
};

const SK_PUBLIC_PREFIXES = [
  "/slovnik",
  "/firma",
  "/firmy",
  "/kraj",
  "/okres",
  "/mesto",
  "/screener",
  "/pricing",
  "/objednat",
  "/documents",
  "/terms",
  "/privacy",
  "/dpa",
  "/refund",
];

function detectLangFromUrl(pathname: string | null, search: string): Lang | null {
  if (pathname) {
    const seg = pathname.split("/")[1];
    if (seg && URL_PREFIX_TO_LANG[seg]) {
      return URL_PREFIX_TO_LANG[seg];
    }
  }
  if (search) {
    const qs = new URLSearchParams(search);
    const param = qs.get("lang");
    if (param === "cs") return "cz";
    if (param && VALID_LANGS.includes(param as Lang)) return param as Lang;
  }
  if (pathname === "/" || (pathname && SK_PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/")))) {
    return "sk";
  }
  return null;
}

export function LanguageProvider({ children, initialLang = "sk" }: { children: ReactNode; initialLang?: Lang }) {
  const pathname = usePathname();
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    const urlLang = detectLangFromUrl(pathname, typeof window !== "undefined" ? window.location.search : "");
    if (urlLang) {
      // Explicit URL locale ALWAYS wins over stale localStorage (fixes /en, /de, /de/firmenauskunft-slowakei)
      setLangState(urlLang);
      document.documentElement.lang = urlLang === "cz" ? "cs" : urlLang;
      return;
    }
    // Language-neutral app routes (/dashboard, /login, /register, /objednat without ?lang=):
    // fall back to remembered localStorage preference
    const stored = localStorage.getItem(STORAGE_KEY) as Lang | null;
    if (stored && VALID_LANGS.includes(stored)) {
      setLangState(stored);
      document.documentElement.lang = stored === "cz" ? "cs" : stored;
    }
  }, [pathname]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next === "cz" ? "cs" : next;
    // Also set cookie for SSR
    document.cookie = `verifa-lang=${next}; max-age=${60 * 60 * 24 * 365}; path=/; samesite=lax`;
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}

export function useT() {
  return useLang().t;
}
