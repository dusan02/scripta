"use client";

import { ChartCard } from "@/components/firma-ui";
import { useT, useLang } from "@/components/LanguageProvider";
import { fmtDateBratislava, fmtEurExact } from "@/lib/format";

type CompanyEvent = {
  id: string;
  source: string;
  eventType: string;
  severity: string;
  title: string;
  description: string;
  eventDate: Date | null;
  amount: number | null;
};

const SEVERITY_STYLES: Record<string, { color: string; bg: string; labelKey: string }> = {
  CRITICAL: { color: "var(--danger)", bg: "var(--danger-bg)", labelKey: "firma.kriticke" },
  HIGH: { color: "var(--danger)", bg: "var(--danger-bg)", labelKey: "firma.vysoke" },
  MEDIUM: { color: "var(--warning)", bg: "var(--warning-bg)", labelKey: "firma.stredne" },
  LOW: { color: "var(--text-muted)", bg: "var(--surface)", labelKey: "firma.nizke" },
  INFO: { color: "var(--text-muted)", bg: "var(--surface)", labelKey: "firma.info" },
};

const SOURCE_LABELS: Record<string, string> = {
  ROZHODNUTIA: "Súdne rozhodnutia",
  INSOLVENCY: "Insolvenčný register",
  DISKVALIFIKACIE: "Diskvalifikácie",
  DOVERA: "Dôvera (zdravotné poistenie)",
  VSZP: "VšZP",
  SP: "Sociálna poisťovňa",
  UNION: "Únia zdravotná poisťovňa",
  FS_DAN: "Finančná správa (daň)",
  FS_DPH: "Finančná správa (DPH)",
  CRZ: "Centrálny register zmlúv",
  UVO: "ÚVO (verejné obstarávanie)",
  VESTNIK: "Obchodný vestník",
  ORSR: "Obchodný register SR",
};

export function CompanyEvents({ events, noHeading }: { events: CompanyEvent[]; noHeading?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  if (events.length === 0) return null;

  return (
    <div className={noHeading ? "" : "mb-6 sm:mb-8"}>
      {!noHeading && (
        <h2 className="text-lg sm:text-xl font-bold mb-3" style={{ color: "var(--text)" }}>
          {t("firma.orsrUdalosti") || "Registrujúce udalosti"}
        </h2>
      )}
      <div className="space-y-2">
        {events.map((ev) => {
          const style = SEVERITY_STYLES[ev.severity] || SEVERITY_STYLES.INFO;
          const sourceLabel = SOURCE_LABELS[ev.source] || ev.source;
          return (
            <div
              key={ev.id}
              className="rounded-lg p-3 sm:p-4"
              style={{ background: style.bg, border: `1px solid var(--border)` }}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded" style={{ background: "var(--border)", color: "var(--text-muted)" }}>
                    {sourceLabel}
                  </span>
                  <span className="text-sm font-semibold" style={{ color: style.color }}>
                    {ev.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span
                    className="text-[10px] font-bold uppercase px-2 py-0.5 rounded"
                    style={{ background: style.color, color: "white" }}
                  >
                    {t(style.labelKey)}
                  </span>
                  {ev.eventDate && (
                    <span className="text-xs whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                      {fmtDateBratislava(ev.eventDate, lang)}
                    </span>
                  )}
                </div>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {ev.description}
              </p>
              {ev.amount != null && ev.amount > 0 && (
                <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                  Suma: {fmtEurExact(ev.amount, lang)} €
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
