"use client";

import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useT, useLang } from "@/components/LanguageProvider";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { PRICING_PLANS, REPORT_INCLUDES_KEYS } from "@/lib/pricing-plans";

const FEATURE_TOOLTIPS: Record<string, { sk: string; en: string; de: string }> = {
  registre: {
    sk: "ORSR, RPO, RPVS a ďalšie štátne registre",
    en: "ORSR, RPO, RPVS and other state registries",
    de: "ORSR, RPO, RPVS und weitere staatliche Register",
  },
  insolventny: {
    sk: "Register úpadcov a Centrálny register exekúcií",
    en: "Insolvency Register and Central Register of Executions",
    de: "Insolvenzregister und zentrales Vollstreckungsregister",
  },
  financna: {
    sk: "Finančná správa a registre DPH",
    en: "Financial Administration and VAT registers",
    de: "Finanzverwaltung und USt-Register",
  },
  diskvalifikacii: {
    sk: "Register diskvalifikovaných osôb",
    en: "Register of disqualified persons",
    de: "Register disqualifizierter Personen",
  },
  zalozne: {
    sk: "Záložné práva a elektronické dražby",
    en: "Liens and electronic auctions",
    de: "Pfandrechte und elektronische Versteigerungen",
  },
  posudok: {
    sk: "Automatický právny posudok s návrhom opatrení",
    en: "Automatic legal assessment with recommended actions",
    de: "Automatische Rechtsbewertung mit empfohlenen Maßnahmen",
  },
  skore: {
    sk: "Záverečné rizikové skóre subjektu",
    en: "Final risk score of the entity",
    de: "Abschließendes Risikoscore der Entität",
  },
  pdf: {
    sk: "Profesionálny PDF export s návodom na použitie",
    en: "Professional PDF export with usage guide",
    de: "Professioneller PDF-Export mit Bedienungsanleitung",
  },
};

// Tooltip key mapping per plan (same as before but separated from data)
const FEATURE_TOOLTIP_KEYS: Record<string, (string | null)[]> = {
  payg1: ["registre", null, null, "insolventny", "financna", "skore", "pdf", null],
  payg10: [null, null, null, null, null],
  payg50: [null, null, null, null, null],
  freelance: [null, null, null, null, null, null],
  firma: [null, null, null, null, null, null, null],
  korporat: [null, null, null, null, null, null, null],
};

export default function PricingPage() {
  const t = useT();
  const { lang } = useLang();
  const router = useRouter();
  const { status: sessionStatus } = useSession();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const isIntl = lang === "en" || lang === "de";

  const handleCheckout = useCallback(async (planId: string) => {
    // Anonymous visitors go straight to guest checkout — avoids firing an unauthenticated 401 POST
    if (sessionStatus !== "authenticated") {
      router.push(isIntl ? `/objednat?lang=${lang}&plan=intl1` : `/objednat?plan=${planId}`);
      return;
    }
    setCheckoutLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        router.push(data.url);
      } else if (res.status === 401) {
        router.push(isIntl ? `/objednat?lang=${lang}&plan=intl1` : `/objednat?plan=${planId}`);
      } else {
        toast.error(t("pricing.checkoutChyba"));
      }
    } catch {
      toast.error(t("pricing.checkoutChyba"));
    } finally {
      setCheckoutLoading(false);
    }
  }, [isIntl, lang, router, sessionStatus, t]);

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-8 pb-8 animate-fade-in">
      <div className="text-center mb-8">
        <h1
          className="text-2xl font-bold tracking-tight mb-1"
          style={{ color: "var(--text)", letterSpacing: "-0.02em" }}
        >
          {t("pricing.cennik")}
        </h1>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          {t("pricing.vyberteBalik")}
        </p>
      </div>

      {/* Single centered pricing card */}
      <div className="max-w-[440px] mx-auto mb-8">
        {PRICING_PLANS.map((pkg) => {
          const effectivePlanId = isIntl ? "intl1" : pkg.id;
          const displayPrice = lang === "en" ? "€6.90" : `${pkg.price} €`;
          const displayUnitPrice = lang === "en" ? "6.90" : pkg.pricePerReport;

          return (
            <div
              key={pkg.id}
              className="card p-6 sm:p-7 flex flex-col transition-all"
              style={{
                border: "2px solid var(--accent)",
                background: "var(--surface)",
                position: "relative",
              }}
            >
              <div className="text-center mb-5">
                <h2
                  className="text-lg font-bold mb-1"
                  style={{ color: "var(--text)" }}
                >
                  {t(pkg.nameKey)}
                </h2>
                <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>
                  {t(pkg.subtitleKey)}
                </p>
                <div className="flex items-baseline justify-center gap-1">
                  <span
                    className="text-4xl font-extrabold tracking-tight"
                    style={{ color: "var(--text)" }}
                  >
                    {displayPrice}
                  </span>
                </div>
                <p className="text-xs mt-1.5" style={{ color: "var(--text-muted)" }}>
                  {t("pricing.reportZaReport", { price: displayUnitPrice })}
                </p>
              </div>

              <ul className="flex-1 flex flex-col gap-2.5 mb-6">
                {pkg.featureKeys.map((featureKey, i) => {
                  const tooltipKey = (FEATURE_TOOLTIP_KEYS[pkg.id] || [])[i];
                  const tooltip = tooltipKey ? FEATURE_TOOLTIPS[tooltipKey] : null;
                  return (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs"
                      style={{ color: "var(--text-secondary)" }}
                      title={tooltip ? (lang === "en" ? tooltip.en : lang === "de" ? tooltip.de : tooltip.sk) : undefined}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 12 12"
                        fill="none"
                        className="flex-shrink-0 mt-0.5"
                      >
                        <path
                          d="M2 6l3 3 5-5"
                          stroke="var(--accent)"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      {t(featureKey)}
                      {tooltip && (
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className="flex-shrink-0 mt-0.5 opacity-30 hover:opacity-100 transition-opacity cursor-help"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <path d="M12 16v-4M12 8h.01" strokeLinecap="round" />
                        </svg>
                      )}
                    </li>
                  );
                })}
              </ul>

              <button
                onClick={() => handleCheckout(effectivePlanId)}
                disabled={checkoutLoading}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90"
                style={{
                  background: "var(--accent)",
                  color: "var(--accent-button-text)",
                  border: "none",
                  cursor: checkoutLoading ? "not-allowed" : "pointer",
                  opacity: checkoutLoading ? 0.6 : 1,
                }}
              >
                {checkoutLoading ? t("pricing.presmerovanie") : `${t("pricing.kupit")} — ${displayPrice}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Čo obsahuje každý report */}
      <div className="card p-6 mb-8" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <h2 className="text-lg font-bold text-center mb-5" style={{ color: "var(--text)" }}>
          {t("pricing.coObsahuje")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {REPORT_INCLUDES_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" className="flex-shrink-0">
                <path d="M2 6l3 3 5-5" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t(key)}
            </div>
          ))}
        </div>
      </div>

      <div className="text-center mt-8">
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          {t("pricing.potrebujeteViac")}{" "}
          <a
            href="mailto:info@verifa.sk"
            className="font-medium"
            style={{ color: "var(--accent)" }}
          >
            info@verifa.sk
          </a>
        </p>
      </div>
    </div>
  );
}
