"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { DEFAULT_SELECTED_SOURCES } from "@/lib/sources";
import { useT, useLang } from "@/components/LanguageProvider";
import { CheckIcon, SearchIcon, XIcon, ArrowRightIcon, SpinnerIcon, InfoIcon } from "@/components/icons";
import { trackReportStarted, trackReportCreated } from "@/lib/analytics";
import { useCompanySearch, fmtRevenueCompact, type CompanySearchItem } from "@/lib/use-company-search";

function isValidIco(ico: string): boolean {
  if (!/^\d{8}$/.test(ico)) return false;
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += parseInt(ico[i], 10) * (8 - i);
  return (11 - (sum % 11)) % 10 === parseInt(ico[7], 10);
}

interface ReportFormProps {
  selected?: string[];
  onSelectedChange?: (selected: string[]) => void;
}

export default function SearchForm({ selected: extSelected, onSelectedChange }: ReportFormProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const t = useT();
  const { lang } = useLang();

  const [query, setQuery] = useState("");
  const [ico, setIco] = useState("");
  const [internalSelected] = useState<string[]>(DEFAULT_SELECTED_SOURCES);
  const [loading, setLoading] = useState(false);
  const [buyingReport, setBuyingReport] = useState(false);
  const [noCredits, setNoCredits] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [icoError, setIcoError] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [companyLookup, setCompanyLookup] = useState<"idle" | "searching" | "found" | "notfound">("idle");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedFromAutocompleteRef = useRef(false);

  // Autocomplete by company name or partial IČO (same endpoint as Screener / PublicCompanySearch)
  const shouldSearch = dropdownOpen && !ico && query.trim().length >= 3;
  const { results: searchResults, loading: searchLoading, setResults: setSearchResults } = useCompanySearch(
    query,
    shouldSearch
  );

  // Show toast when returning from Paddle checkout (?payment=success|canceled)
  // DISABLED_CREDITS_PAGE: Checkout returns directly to /dashboard instead of /credits
  useEffect(() => {
    const payment = searchParams.get("payment");
    if (!payment) return;
    if (payment === "success") {
      toast.success(t("pricing.platbaUspesna"));
      setNoCredits(false);
    } else if (payment === "canceled") {
      toast.error(t("pricing.platbaZrusena"));
    }
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("payment");
    const qs = nextParams.toString();
    router.replace(qs ? `/dashboard?${qs}` : "/dashboard");
  }, [router, searchParams, t]);

  // Close dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Reset highlighted index when results change
  useEffect(() => {
    setActiveIndex(-1);
  }, [searchResults]);

  // Direct ORSR lookup when user enters/pastes an 8-digit IČO directly (covers brand-new firms not yet in DB)
  useEffect(() => {
    if (ico.length !== 8 || !isValidIco(ico)) {
      if (!selectedFromAutocompleteRef.current) {
        setCompanyName(null);
        setCompanyLookup("idle");
      }
      return;
    }
    if (selectedFromAutocompleteRef.current) {
      selectedFromAutocompleteRef.current = false;
      return;
    }
    setCompanyLookup("searching");
    setCompanyName(null);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/lookup?ico=${ico}`, { signal: controller.signal });
        if (!res.ok) { setCompanyLookup("idle"); return; }
        const data = await res.json();
        if (data.found && data.companyName) {
          setCompanyName(data.companyName);
          setCompanyLookup("found");
        } else {
          setCompanyName(null);
          setCompanyLookup("notfound");
        }
      } catch {
        setCompanyLookup("idle");
      }
    }, 300);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [ico]);

  // Use external state if provided, otherwise internal
  const selected = extSelected ?? internalSelected;

  useEffect(() => {
    const icoParam = searchParams.get("ico");
    if (icoParam) {
      const cleanIco = icoParam.replace(/\D/g, "").slice(0, 8);
      if (cleanIco.length === 8 && isValidIco(cleanIco)) {
        setIco(cleanIco);
        setQuery(cleanIco);
        return;
      }
    }
    try {
      const raw = localStorage.getItem("verifa-pending-ico");
      if (raw) {
        localStorage.removeItem("verifa-pending-ico");
        const parsed = JSON.parse(raw) as { ico?: string; ts?: number };
        const isFresh = typeof parsed.ts === "number" && Date.now() - parsed.ts < 24 * 60 * 60 * 1000;
        const clean = (parsed.ico || "").replace(/\D/g, "").slice(0, 8);
        if (isFresh && clean.length === 8 && isValidIco(clean)) {
          setIco(clean);
          setQuery(clean);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams]);

  const selectCompany = (item: CompanySearchItem) => {
    selectedFromAutocompleteRef.current = true;
    setIco(item.ico);
    setCompanyName(item.name);
    setCompanyLookup("found");
    setQuery(item.name);
    setIcoError(null);
    setError(null);
    setDropdownOpen(false);
    setActiveIndex(-1);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setError(null);
    setNoCredits(false);

    const compact = val.replace(/\s+/g, "");
    if (/^\d{8}$/.test(compact)) {
      setDropdownOpen(false);
      if (isValidIco(compact)) {
        setIco(compact);
        setIcoError(null);
      } else {
        setIco("");
        setCompanyName(null);
        setCompanyLookup("idle");
        setIcoError(t("form.neplatneIco"));
      }
      return;
    }

    // Typing a name or partial IČO — clear previously selected company and open autocomplete
    setIco("");
    setCompanyName(null);
    setCompanyLookup("idle");
    setIcoError(null);
    setDropdownOpen(val.trim().length >= 3);
  };

  const handleClear = () => {
    setQuery("");
    setIco("");
    setCompanyName(null);
    setCompanyLookup("idle");
    setIcoError(null);
    setError(null);
    setSearchResults([]);
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNoCredits(false);

    // If user pressed Enter while navigating autocomplete, select the firm first
    if (!ico && dropdownOpen && searchResults.length > 0) {
      if (activeIndex >= 0 && searchResults[activeIndex]) {
        selectCompany(searchResults[activeIndex]);
        return;
      }
      if (searchResults.length === 1) {
        selectCompany(searchResults[0]);
        return;
      }
    }

    if (selected.length === 0) {
      setError(t("form.zvolteRegister"));
      return;
    }

    if (ico.length !== 8) {
      setError(t("form.ico8cislic"));
      return;
    }

    if (companyLookup === "notfound") {
      setError(t("form.firmaNenajdena"));
      return;
    }

    if (companyLookup === "searching") {
      setError(t("form.hladamFirmu"));
      return;
    }

    setLoading(true);
    trackReportStarted(ico);

    try {
      const body = { targetType: "COMPANY", sources: selected, ico, companyName: companyName || undefined };

      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 402) {
          setNoCredits(true);
          setError(null);
          return;
        }
        const detail = data.details ? ` (${typeof data.details === "string" ? data.details : JSON.stringify(data.details)})` : "";
        setError((data.error ?? t("form.chyba")) + detail);
        return;
      }

      trackReportCreated(ico);
      router.refresh();
      router.push(`/reports/${data.reportRequestId}`);
    } catch {
      setError(t("form.sietovaChyba"));
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = Boolean(ico && !loading && companyLookup !== "searching" && companyLookup !== "notfound");
  const showDropdown = dropdownOpen && !ico && query.trim().length >= 3;

  return (
    <form onSubmit={handleSubmit} className="w-full">
      {/* ── Main search bar — unified name or IČO lookup ── */}
      <div ref={wrapRef} className="mx-auto relative" style={{ maxWidth: 560 }}>
        <div
          className="flex items-center rounded-xl transition-all duration-200 bg-surface border shadow-md h-[46px]"
          id="search-wrap"
          style={{ borderColor: isFocused ? "var(--accent)" : "var(--border)" }}
        >
          {/* Icon — tick when valid IČO selected, magnifying glass otherwise */}
          <div className="pl-4 pr-2 flex-shrink-0">
            {ico.length === 8 && !icoError ? (
              <CheckIcon size={16} className="text-accent" />
            ) : (
              <SearchIcon size={16} className="text-muted-v" />
            )}
          </div>

          {/* Input — accepts company name OR 8-digit IČO */}
          <input
            ref={inputRef}
            id="ico"
            type="text"
            autoComplete="off"
            placeholder={t("form.zadajteIco")}
            aria-label={t("a11y.icoInput")}
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onFocus={() => {
              setIsFocused(true);
              if (!ico && query.trim().length >= 3) setDropdownOpen(true);
            }}
            onBlur={() => setIsFocused(false)}
            onKeyDown={(e) => {
              if (!showDropdown || searchResults.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(searchResults.length - 1, prev + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(-1, prev - 1));
              } else if (e.key === "Escape") {
                setDropdownOpen(false);
              }
            }}
            className="flex-1 bg-transparent outline-none focus-visible:outline-none text-[0.95rem] tracking-tight text-primary p-0 caret-accent min-w-0"
            autoFocus
            required
          />

          {/* Clear (x) button */}
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={t("a11y.clearIco")}
              className="flex-shrink-0 flex items-center justify-center mr-1 transition-opacity w-[24px] h-[24px] text-muted-v"
            >
              <XIcon size={14} />
            </button>
          )}

          <button
            id="submit-report-btn"
            type="submit"
            disabled={!canSubmit}
            style={{
              background: canSubmit ? "var(--accent)" : "var(--bg-muted)",
              color: canSubmit ? "var(--accent-button-text, #000000)" : "var(--text-muted)",
            }}
            className="flex items-center justify-center gap-1.5 px-4 font-semibold text-sm transition-all duration-150 flex-shrink-0 hover:brightness-110 disabled:cursor-not-allowed cursor-pointer outline-none h-full rounded-r-xl border-l border-border"
          >
            {loading ? (
              <SpinnerIcon size={16} />
            ) : (
              <>
                {t("form.overit")}
                <ArrowRightIcon size={14} />
              </>
            )}
          </button>
        </div>

        {/* ── Autocomplete dropdown (same experience as Screener / Landing search) ── */}
        {showDropdown && (
          <div
            className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "0 12px 32px rgba(0,0,0,0.16)",
            }}
          >
            {searchLoading && searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs flex items-center gap-2" style={{ color: "var(--text-muted)" }}>
                <SpinnerIcon size={12} />
                {t("form.hladamFirmu")}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>
                {lang === "cz"
                  ? "Žádná firma v databázi nenalezena — zadejte přesné 8místné IČO pro živé ověření v ORSR."
                  : lang === "en"
                    ? "No company found in database — enter the exact 8-digit IČO for a live ORSR lookup."
                    : lang === "de"
                      ? "Keine Firma gefunden — geben Sie die genaue 8-stellige IČO für eine Live-ORSR-Abfrage ein."
                      : "Žiadna firma sa v databáze nenašla — zadajte presné 8-miestne IČO pre živé vyhľadanie v ORSR."}
              </div>
            ) : (
              <ul className="list-none m-0 p-0 max-h-[320px] overflow-y-auto">
                {searchResults.map((item, idx) => {
                  const rev = fmtRevenueCompact(item.latestRevenue);
                  const active = idx === activeIndex;
                  return (
                    <li key={item.ico}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectCompany(item);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors cursor-pointer"
                        style={{
                          background: active ? "var(--surface-hover)" : "transparent",
                          borderBottom: idx < searchResults.length - 1 ? "1px solid var(--border)" : "none",
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold truncate" style={{ color: "var(--text)" }}>
                            {item.name}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            IČO {item.ico}
                            {item.city ? ` · ${item.city}` : ""}
                          </div>
                        </div>
                        {rev && (
                          <span className="text-[11px] font-semibold whitespace-nowrap" style={{ color: "var(--accent)" }}>
                            {rev}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* ── IČO error ─────────────────────────── */}
      {icoError && (
        <p className="text-xs mt-2 text-center fade-in" style={{ color: "var(--danger)" }}>
          {icoError}
        </p>
      )}

      {/* ── Company name / lookup status ─────────── */}
      {companyLookup === "searching" && (
        <p className="text-xs mt-2 text-center fade-in flex items-center justify-center gap-1.5" style={{ color: "var(--text-muted)" }}>
          <SpinnerIcon size={12} />
          {t("form.hladamFirmu")}
        </p>
      )}
      {companyLookup === "found" && companyName && (
        <p className="text-xs mt-2 text-center fade-in font-medium" style={{ color: "var(--accent)" }}>
          ✓ {companyName} · IČO {ico}
        </p>
      )}
      {companyLookup === "notfound" && (
        <p className="text-xs mt-2 text-center fade-in" style={{ color: "var(--danger)" }}>
          {t("form.firmaNenajdena")}
        </p>
      )}

      {/* ── Global error ──────────────────────── */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs mt-4 fade-in bg-danger-bg border border-danger text-danger">
          <InfoIcon size={14} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {/* ── No credits — buy 1 report directly via Paddle checkout ─────────── */}
      {/* DISABLED_CREDITS_PAGE: Direct checkout instead of navigating to /credits?plan=... */}
      {noCredits && (
        <div className="mt-4 p-5 rounded-xl fade-in" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <p className="text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>
            {t("form.noCreditsTitle")}
          </p>
          <p className="text-xs mb-4" style={{ color: "var(--text-secondary)" }}>
            {t("form.noCreditsDesc")}
          </p>
          <button
            type="button"
            disabled={buyingReport}
            onClick={async () => {
              const planId = lang === "en" || lang === "de" ? "intl1" : "payg1";
              setBuyingReport(true);
              try {
                const res = await fetch("/api/billing/checkout", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ planId }),
                });
                const data = await res.json();
                if (res.ok && data.url) {
                  router.push(data.url);
                } else {
                  toast.error(t("pricing.checkoutChyba"));
                  setBuyingReport(false);
                }
              } catch {
                toast.error(t("pricing.checkoutChyba"));
                setBuyingReport(false);
              }
            }}
            className="px-5 py-2.5 rounded-lg font-bold text-sm transition-all hover:scale-105"
            style={{
              background: "var(--accent)",
              color: "var(--accent-button-text)",
              opacity: buyingReport ? 0.65 : 1,
              cursor: buyingReport ? "not-allowed" : "pointer",
            }}
          >
            {buyingReport
              ? t("pricing.presmerovanie")
              : `${t("form.buy1Report")} — ${lang === "en" ? "€19" : lang === "de" ? "19 €" : "6,90 €"}`}
          </button>
        </div>
      )}
    </form>
  );
}
