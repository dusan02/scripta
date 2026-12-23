"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useT, useLang } from "@/components/LanguageProvider";
import { localizePath } from "@/lib/i18n";
import { PRICING_PLANS, REPORT_INCLUDES_KEYS } from "@/lib/pricing-plans";

export default function PricingSection() {
  const t = useT();
  const { lang } = useLang();
  const router = useRouter();
  const { data: session } = useSession();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const isIntl = lang === "en" || lang === "de";

  // DISABLED_CREDITS_PAGE: Logged-in users go straight to Paddle checkout instead of /credits
  const handleDirectCheckout = async (planId: string) => {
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
      } else {
        toast.error(t("pricing.checkoutChyba"));
        setCheckoutLoading(false);
      }
    } catch {
      toast.error(t("pricing.checkoutChyba"));
      setCheckoutLoading(false);
    }
  };

  return (
    <section id="pricing" style={{ padding: "80px 24px", background: "var(--bg-subtle)", scrollMarginTop: 80 }} className="section-pad">
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h2 style={{ fontSize: "clamp(24px, 3.5vw, 34px)", fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 14 }}>{t("home.navPricing")}</h2>
          <p style={{ fontSize: 15, color: "var(--text-secondary)", maxWidth: 520, margin: "0 auto" }}>
            {t("pricing.vyberteBalik")}
          </p>
        </div>

        <div className="max-w-[440px] mx-auto pricing-grid">
          {PRICING_PLANS.map((plan) => {
            const effectivePlanId = isIntl ? "intl1" : plan.id;
            const displayPrice = isIntl ? (lang === "en" ? "€19" : "19 €") : `${plan.price} €`;
            const displayUnitPrice = isIntl ? "19" : plan.pricePerReport;
            const guestOrderHref = isIntl
              ? `/objednat?lang=${lang}&plan=intl1`
              : localizePath(`/objednat?plan=${plan.id}`, lang);

            return (
              <div key={plan.id} style={{ background: "var(--surface)", border: "2px solid var(--accent)", borderRadius: 16, padding: 28, position: "relative", boxShadow: "var(--shadow-lg)" }}>
                <h3 style={{ fontSize: 19, fontWeight: 800, marginBottom: 4, textAlign: "center" }}>{t(plan.nameKey)}</h3>
                <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16, textAlign: "center" }}>{t(plan.subtitleKey)}</p>
                <div style={{ fontSize: 38, fontWeight: 900, marginBottom: 4, textAlign: "center", letterSpacing: "-0.02em" }}>
                  {displayPrice}
                </div>
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 20, textAlign: "center" }}>
                  {t("pricing.reportZaReport", { price: displayUnitPrice })}
                </p>
                {session ? (
                  <button
                    type="button"
                    disabled={checkoutLoading}
                    onClick={() => handleDirectCheckout(effectivePlanId)}
                    style={{
                      width: "100%",
                      textAlign: "center",
                      background: "var(--accent)",
                      color: "var(--accent-button-text)",
                      border: "none",
                      padding: "13px 16px",
                      borderRadius: 12,
                      fontWeight: 700,
                      fontSize: 14,
                      marginBottom: 22,
                      minHeight: 46,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: checkoutLoading ? "not-allowed" : "pointer",
                      opacity: checkoutLoading ? 0.65 : 1,
                    }}
                  >
                    {checkoutLoading ? t("pricing.presmerovanie") : `${t("home.startVerifying").replace(/\s*→$/, "")} — ${displayPrice} →`}
                  </button>
                ) : (
                  <Link href={guestOrderHref} style={{ textAlign: "center", background: "var(--accent)", color: "var(--accent-button-text)", border: "none", padding: "13px 16px", borderRadius: 12, textDecoration: "none", fontWeight: 700, fontSize: 14, marginBottom: 22, minHeight: 46, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {`${t("home.startVerifying").replace(/\s*→$/, "")} — ${displayPrice} →`}
                  </Link>
                )}
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 9 }}>
                  {plan.featureKeys.map((featKey) => (
                    <li key={featKey} style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
                      <span style={{ color: "var(--accent)", fontWeight: 900, flexShrink: 0, fontSize: 12 }}>✓</span>
                      <span>{t(featKey)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Čo obsahuje každý report */}
        <div className="pricing-includes-card" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "36px 28px", marginTop: 44 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 28, textAlign: "center" }}>{t("pricing.coObsahuje")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 pricing-includes-grid" style={{ gap: "24px 20px" }}>
            {REPORT_INCLUDES_KEYS.map((key) => (
              <div key={key} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ color: "var(--accent)", fontWeight: 900, flexShrink: 0, fontSize: 13 }}>✓</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", lineHeight: 1.4 }}>{t(key)}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 32, marginTop: 36, flexWrap: "wrap", fontSize: 13, color: "var(--text-secondary)" }} className="pricing-guarantee">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "var(--accent)", fontSize: 16 }}>🛡️</span>
            <b>{t("home.guaranteeLabel")}</b> {t("home.guaranteeText")}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "var(--accent)", fontSize: 16 }}>⚡</span>
            {t("home.creditsValid")} <b>{t("home.creditsValidPeriod")}</b> {t("home.creditsValidFrom")}
          </div>
        </div>

        <p style={{ textAlign: "center", marginTop: 40, fontSize: 13, color: "var(--text-muted)" }}>
          {t("home.needMore")} <a href="mailto:info@verifa.sk" style={{ color: "var(--accent)", textDecoration: "none" }}>info@verifa.sk</a>
        </p>
      </div>
    </section>
  );
}
