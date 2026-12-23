"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useT, useLang } from "@/components/LanguageProvider";
import { LOCALE_MAP } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { PRICING_PLANS } from "@/lib/pricing-plans";
import toast from "react-hot-toast";

// DISABLED_CREDITS_PAGE: The standalone /credits page is temporarily disabled in favor of
// direct single-report pay-per-use (6,90 € SK/CZ/HU/PL · 19 € EN/DE).
// To re-enable in the future:
//   1. Flip CREDITS_PAGE_ENABLED = true below.
//   2. Search the codebase for `DISABLED_CREDITS_PAGE` and restore NavBar + checkout redirects.
const CREDITS_PAGE_ENABLED = false;

interface CreditsData {
  totalReports: number;
  usedThisMonth: number;
  successfulReports: number;
  failedReports: number;
  remaining: number;
  totalCredits: number;
  totalPurchased?: number;
  rolloverCredits?: number;
  planName: string | null;
  isSubscription: boolean;
  daysRemaining: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  periodStartLabel: string | null;
}

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function CreditsDisabledRedirect() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "1") {
      router.replace("/dashboard?payment=success");
    } else if (params.get("canceled") === "1") {
      router.replace("/dashboard?payment=canceled");
    } else {
      router.replace("/dashboard");
    }
  }, [router]);

  return null;
}

export default function CreditsPage() {
  if (!CREDITS_PAGE_ENABLED) {
    return <CreditsDisabledRedirect />;
  }
  return <CreditsPageContent />;
}

function CreditsPageContent() {
  const t = useT();
  const { lang } = useLang();
  const locale = LOCALE_MAP[lang];
  const router = useRouter();
  const [data, setData] = useState<CreditsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const autoCheckoutPlanRef = useRef<string | null>(null);

  const handleCheckout = useCallback(async (planId: string) => {
    setCheckoutLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const d = await res.json();
      if (res.ok && d.url) {
        window.location.href = d.url;
      } else {
        toast.error(t("pricing.checkoutChyba"));
      }
    } catch {
      toast.error(t("pricing.checkoutChyba"));
    } finally {
      setCheckoutLoading(false);
    }
  }, [router, t]);

  const handlePortal = useCallback(async () => {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const d = await res.json();
      if (res.ok && d.url) {
        window.location.href = d.url;
      } else {
        toast.error(d.error || "Failed to open portal");
      }
    } catch {
      toast.error("Failed to open portal");
    } finally {
      setPortalLoading(false);
    }
  }, []);

  const fetchCredits = useCallback(() => {
    fetch("/api/credits/plan")
      .then((r) => {
        if (!r.ok) {
          r.json().then(err => setError(err.error || err.details || `HTTP ${r.status}`));
          return null;
        }
        return r.json();
      })
      .then((d) => { if (d) setData(d); })
      .catch((err) => {
        console.error("Fetch error:", err);
        setError(err.message || "Network error");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get("plan");
    if (params.get("success") === "1") {
      toast.success(t("pricing.platbaUspesna"));
      router.replace("/credits");
    } else if (params.get("canceled") === "1") {
      toast.error(t("pricing.platbaZrusena"));
      router.replace("/credits");
    } else if (
      planParam &&
      (planParam === "payg1" || planParam === "intl1") &&
      autoCheckoutPlanRef.current !== planParam
    ) {
      autoCheckoutPlanRef.current = planParam;
      router.replace("/credits");
      handleCheckout(planParam);
    }
  }, [handleCheckout, router, t]);

  useEffect(() => {
    fetchCredits();
    // Poll every 30s — credits change when reports complete/fail
    const interval = setInterval(fetchCredits, 30000);
    // Refresh on window focus (returning from report page)
    const onFocus = () => fetchCredits();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchCredits]);

  if (loading) {
    return (
      <div className="max-w-[700px] mx-auto px-4 sm:px-6 pt-8 pb-8 animate-fade-in">
        <div className="text-center mb-8">
          <div className="h-8 w-32 rounded-lg animate-pulse mx-auto mb-3" style={{ background: "var(--bg-muted)" }} />
          <div className="h-4 w-64 rounded animate-pulse mx-auto" style={{ background: "var(--bg-muted)" }} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6 h-32 animate-pulse" style={{ background: "var(--bg-muted)" }} />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-[700px] mx-auto px-4 sm:px-6 pt-8 pb-8 animate-fade-in">
        <div className="card p-8 text-center">
          <p className="text-sm mb-2" style={{ color: "var(--text-muted)" }}>
            {t("plan.chybaNacitania")}
          </p>
          <p className="text-xs mb-2" style={{ color: "var(--text-muted)" }}>
            {t("plan.skusteObnovit")}
          </p>
          {error && (
            <div className="mt-4 p-3 rounded-lg text-xs" style={{ background: "var(--danger-bg)", color: "var(--danger)" }}>
              <strong>Chyba:</strong> {error}
            </div>
          )}
        </div>
      </div>
    );
  }

  const periodStart = formatDate(data.periodStart, locale);
  const periodEnd = formatDate(data.periodEnd, locale);
  const planLabel = data.planName
    ? data.planName.charAt(0).toUpperCase() + data.planName.slice(1)
    : null;
  const isSubscription = data.isSubscription;

  return (
    <div className="max-w-[700px] mx-auto px-4 sm:px-6 pt-8 pb-8 animate-fade-in">
      {/* Header */}
      <div className="text-center mb-8">
        <h1
          className="text-2xl font-bold tracking-tight mb-1"
          style={{ color: "var(--text)", letterSpacing: "-0.02em" }}
        >
          {t("plan.titul")}{planLabel ? ` - ${planLabel}` : ""}
        </h1>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {t("plan.prehlad")}
        </p>
      </div>

      {/* Progress bar — only for subscription users with a fixed monthly quota */}
      {isSubscription && data.totalCredits > 0 && (
        <div className="mb-8">
          <div className="flex justify-between items-baseline mb-2">
            <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>
              {t("plan.vyuzite")}: {data.usedThisMonth} / {data.totalCredits}
            </span>
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              {data.remaining} {t("plan.zostava")}
            </span>
          </div>
          <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--bg-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min((data.usedThisMonth / data.totalCredits) * 100, 100)}%`,
                background: "var(--accent)",
              }}
            />
          </div>
        </div>
      )}

      {/* Monthly usage summary — shown for all users */}
      <div className="text-center mb-6 text-sm" style={{ color: "var(--text-muted)" }}>
        {t("plan.odDatumu", { date: data.periodStartLabel || periodStart })}:{" "}
        <strong style={{ color: "var(--text)" }}>{data.usedThisMonth}</strong> {t("plan.pouzitych")},{" "}
        <strong style={{ color: "var(--success)" }}>{data.successfulReports}</strong> {t("plan.uspesneShort")},{" "}
        <strong style={{ color: "var(--danger)" }}>{data.failedReports}</strong> {t("plan.neuspesneShort")}
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-8">
        {/* Remaining — most prominent */}
        <div className="card p-5 flex flex-col items-center text-center" style={{ borderColor: "var(--accent)", borderWidth: 2 }}>
          <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ background: "var(--accent-bg, var(--bg-muted))" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--accent)" }}>
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v12" />
              <path d="M15 9.5c0-1.38-1.34-2.5-3-2.5s-3 1.12-3 2.5 1.34 2.5 3 2.5 3 1.12 3 2.5-1.34 2.5-3 2.5" />
            </svg>
          </div>
          <span className="text-3xl font-bold" style={{ color: "var(--accent)" }}>
            {data.remaining}
          </span>
          <span className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {t("plan.zostava")}
          </span>
          {data.rolloverCredits && data.rolloverCredits > 0 ? (
            <span className="text-[10px] mt-0.5" style={{ color: "var(--info)" }}>
              ({data.rolloverCredits} prenesených)
            </span>
          ) : null}
        </div>

        {/* Used (successful) */}
        <div className="card p-5 flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ background: "var(--success-bg)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--success)" }}>
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
            </svg>
          </div>
          <span className="text-3xl font-bold" style={{ color: "var(--success)" }}>
            {data.successfulReports}
          </span>
          <span className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {t("plan.uspesne")}
          </span>
        </div>

        {/* Total purchased / Monthly quota */}
        <div className="card p-5 flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ background: "var(--info-bg)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--info)" }}>
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
          <span className="text-3xl font-bold" style={{ color: "var(--text)" }}>
            {isSubscription ? data.totalCredits : (data.totalPurchased ?? data.remaining)}
          </span>
          <span className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {t("plan.celkovyPausal")}
          </span>
        </div>
      </div>

      {/* Days remaining info */}
      {data.daysRemaining !== null && (
        <div className="text-center mb-6 text-xs" style={{ color: "var(--text-muted)" }}>
          {t("plan.dniDoObnovenia", { days: data.daysRemaining })}
        </div>
      )}

      {/* Period info — only for subscription users */}
      {data.periodStart && data.periodEnd && (
        <div className="text-center mb-6 text-xs" style={{ color: "var(--text-muted)" }}>
          {t("plan.obdobie")}: {periodStart} — {periodEnd}
        </div>
      )}

      {/* Credit expiry info */}
      <div className="card p-6 mb-6">
        <h2 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>
          {t("plan.expiraciaTitul")}
        </h2>
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 w-[80px] text-center" style={{ background: "var(--info-bg)", color: "var(--info)" }}>trial</span>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("plan.expiraciaTrial")}</p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 w-[80px] text-center" style={{ background: "var(--accent-bg, var(--bg-muted))", color: "var(--accent)" }}>paušál</span>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("plan.expiraciaSubscription")}</p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 w-[80px] text-center" style={{ background: "var(--success-bg)", color: "var(--success)" }}>jednoraz.</span>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("plan.expiraciaAddon")}</p>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 w-[80px] text-center" style={{ background: "var(--warning-bg)", color: "var(--warning)" }}>prenos</span>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{t("plan.expiraciaRollover")}</p>
          </div>
        </div>
      </div>

      {/* Manage subscription button */}
      {data.planName && data.planName !== "start" && (
        <div className="text-center mb-6">
          <button
            onClick={handlePortal}
            disabled={portalLoading}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-all hover:brightness-110"
            style={{
              background: "transparent",
              color: "var(--text)",
              border: "1px solid var(--border)",
              cursor: portalLoading ? "not-allowed" : "pointer",
              opacity: portalLoading ? 0.6 : 1,
            }}
          >
            {portalLoading ? (
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.25" />
                <path d="M12 2a10 10 0 010 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            ) : null}
            {t("plan.spravovatPredplatne")}
          </button>
        </div>
      )}

      {/* One-time report purchase */}
      <div className="card p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <h2 className="text-sm font-semibold text-center mb-5" style={{ color: "var(--text)" }}>
          {t("plan.jednorazoveBaliky")}
        </h2>
        <div className="max-w-[340px] mx-auto">
          {PRICING_PLANS.filter((p) => !p.isSubscription).map((pkg) => {
            const isIntl = lang === "en" || lang === "de";
            const effectivePlanId = isIntl ? "intl1" : pkg.id;
            const displayPrice = isIntl ? (lang === "en" ? "€19" : "19 €") : `${pkg.price} €`;
            const displayUnitPrice = isIntl ? "19" : pkg.pricePerReport;
            return (
              <div
                key={pkg.id}
                className="rounded-xl p-5 flex flex-col items-center text-center"
                style={{
                  border: "2px solid var(--accent)",
                  background: "var(--bg-subtle, var(--bg))",
                }}
              >
                <h3 className="text-base font-bold mb-1" style={{ color: "var(--text)" }}>{t(pkg.nameKey)}</h3>
                <p className="text-[11px] mb-3" style={{ color: "var(--text-muted)" }}>{t(pkg.subtitleKey)}</p>
                <div className="flex items-baseline justify-center gap-1 mb-1">
                  <span className="text-3xl font-bold" style={{ color: "var(--text)" }}>{displayPrice}</span>
                </div>
                <p className="text-[11px] mb-4" style={{ color: "var(--text-muted)" }}>
                  {t("pricing.reportZaReport", { price: displayUnitPrice })}
                </p>
                <button
                  onClick={() => handleCheckout(effectivePlanId)}
                  disabled={checkoutLoading}
                  className="w-full py-3 rounded-lg text-xs font-semibold transition-all hover:opacity-90"
                  style={{
                    background: "var(--accent)",
                    color: "var(--accent-button-text)",
                    border: "none",
                    cursor: checkoutLoading ? "not-allowed" : "pointer",
                    opacity: checkoutLoading ? 0.6 : 1,
                  }}
                >
                  {checkoutLoading ? t("pricing.presmerovanie") : `${t("plan.kupitKredity")} — ${displayPrice}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
