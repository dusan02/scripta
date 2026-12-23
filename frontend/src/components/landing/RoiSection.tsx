"use client";

import { useState } from "react";
import Link from "next/link";
import { useT, useLang } from "@/components/LanguageProvider";
import { localizePath } from "@/lib/i18n";

const VERIFA_MINUTES = 12;

export default function RoiSection() {
  const t = useT();
  const { lang } = useLang();
  const isIntl = lang === "en" || lang === "de";
  const verifaPerReport = 6.9;
  const formattedPrice = lang === "en" ? "6.90" : "6,90";
  const [hours, setHours] = useState(2.5);
  const [rate, setRate] = useState(35);

  const manualCostPerReport = hours * rate;
  const savingsPerReport = manualCostPerReport - verifaPerReport;
  const savingsPct = manualCostPerReport > 0 ? Math.round((savingsPerReport / manualCostPerReport) * 100) : 0;
  const manualMinutes = Math.round(hours * 60);

  const ctaLabel = t("home.roiCtaSingle", { price: formattedPrice });
  const ctaHref = isIntl
    ? `/objednat?lang=${lang}&plan=intl1`
    : localizePath("/objednat", lang);

  return (
    <section id="roi" style={{ padding: "80px 24px", maxWidth: 1000, margin: "0 auto" }} className="section-pad">
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <h2 style={{ fontSize: "clamp(24px, 3.5vw, 34px)", fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 14 }}>
          {t("home.roiTitle")}
        </h2>
        <p style={{ fontSize: 15, color: "var(--text-secondary)", maxWidth: 580, margin: "0 auto" }}>
          {t("home.roiSubtitle")}
        </p>
      </div>

      {/* Calculator */}
      <div className="card p-4 sm:p-5 mb-6" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16 }}>
        {/* Sliders — side by side on desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label htmlFor="roi-hours" className="block text-xs font-semibold mb-2 text-center" style={{ color: "var(--text)" }}>
              {t("home.roiSliderLabel")}
            </label>
            <div className="text-center mb-1">
              <span className="inline-block text-sm font-bold px-3 py-0.5 rounded-full" style={{ background: "var(--accent-light)", color: "var(--accent)" }}>
                {hours} h
              </span>
            </div>
            <input
              id="roi-hours"
              name="roiHours"
              type="range"
              min="0.5"
              max="6"
              step="0.5"
              value={hours}
              onChange={(e) => setHours(parseFloat(e.target.value))}
              className="w-full"
              style={{ accentColor: "var(--accent)" }}
            />
          </div>

          <div>
            <label htmlFor="roi-rate" className="block text-xs font-semibold mb-2 text-center" style={{ color: "var(--text)" }}>
              {t("home.roiHourlyRate")}
            </label>
            <div className="text-center mb-1">
              <span className="inline-block text-sm font-bold px-3 py-0.5 rounded-full" style={{ background: "var(--accent-light)", color: "var(--accent)" }}>
                {rate} €/h
              </span>
            </div>
            <input
              id="roi-rate"
              name="roiRate"
              type="range"
              min="15"
              max="50"
              step="5"
              value={rate}
              onChange={(e) => setRate(parseInt(e.target.value))}
              className="w-full"
              style={{ accentColor: "var(--accent)" }}
            />
          </div>
        </div>

        {/* Results — per report */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          <div className="p-3 text-center" style={{ background: "var(--bg-muted)" }}>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--text-muted)" }}>{t("home.roiManual")}</p>
            <p className="text-base sm:text-xl font-black" style={{ color: "var(--text)" }}>{manualCostPerReport.toFixed(0)} €</p>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--text-muted)" }}>{manualMinutes} min</p>
          </div>
          <div className="p-3 text-center" style={{ background: "var(--accent-light)" }}>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--accent)" }}>{t("home.roiVerifa")}</p>
            <p className="text-base sm:text-xl font-black" style={{ color: "var(--accent)" }}>{formattedPrice} €</p>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--accent)" }}>~{VERIFA_MINUTES} min</p>
          </div>
          <div className="p-3 text-center" style={{ background: "var(--accent-light)" }}>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--accent)" }}>{t("home.roiSavings")}</p>
            <p className="text-base sm:text-xl font-black" style={{ color: "var(--accent)" }}>
              {savingsPerReport > 0 ? `${savingsPerReport.toFixed(0)} €` : "0 €"}
            </p>
            <p className="text-[10px] sm:text-[11px]" style={{ color: "var(--accent)" }}>({savingsPct}%)</p>
          </div>
        </div>
      </div>

      {/* Comparison table */}
      <div className="card overflow-hidden" style={{ border: "1px solid var(--border)", borderRadius: 16 }}>
        <table className="w-full" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "var(--bg-muted)" }}>
              <th className="text-left p-4 text-sm font-semibold" style={{ color: "var(--text)" }}></th>
              <th className="text-center p-4 text-sm font-semibold" style={{ color: "var(--text-muted)" }}>{t("home.roiManual")}</th>
              <th className="text-center p-4 text-sm font-semibold" style={{ color: "var(--accent)" }}>{t("home.roiVerifa")}</th>
            </tr>
          </thead>
          <tbody>
            {[
              { label: t("home.roiTime"), manual: `${manualMinutes} min`, verifa: `~${VERIFA_MINUTES} min` },
              { label: t("home.roiCost"), manual: `${manualCostPerReport.toFixed(0)} €`, verifa: `${formattedPrice} €` },
              { label: t("home.roiRegistre"), manual: t("home.roiRegistreManual"), verifa: t("home.roiRegistreVerifa") },
              { label: t("home.roiAnalysis"), manual: t("home.roiAnalysisManual"), verifa: t("home.roiAnalysisVerifa") },
              { label: t("home.roiPdf"), manual: "✗", verifa: "✓" },
            ].map((row, i) => (
              <tr key={i} style={{ borderTop: "1px solid var(--border)" }}>
                <td className="p-4 text-sm font-medium" style={{ color: "var(--text)" }}>{row.label}</td>
                <td className="p-4 text-center text-sm" style={{ color: row.manual === "✗" ? "var(--danger)" : "var(--text-muted)", fontWeight: row.manual === "✗" ? 800 : 400 }}>{row.manual}</td>
                <td className="p-4 text-center text-sm font-semibold" style={{ color: row.verifa === "✓" ? "var(--accent)" : "var(--accent)", fontWeight: row.verifa === "✓" ? 800 : 600 }}>{row.verifa}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-center mt-8">
        <Link
          href={ctaHref}
          className="inline-block px-8 py-4 rounded-xl no-underline font-bold text-[16px] transition-all hover:opacity-90"
          style={{ background: "var(--accent)", color: "var(--accent-button-text)", boxShadow: "var(--shadow-lg)" }}
        >
          {ctaLabel}
        </Link>
      </div>
    </section>
  );
}
