import { translate, LOCALE_MAP, type Lang } from "@/lib/i18n";
import { fmtEUR, num } from "@/lib/format";
import type { Decimal } from "@prisma/client/runtime/library";

export type RiskSignal = {
  id: string;
  type: "legal_status" | "vestnik" | "forensic" | "financial";
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  description: string;
  source: string;
  date?: string | null;
};

type NumLike = Decimal | number | string | null | undefined;

export type SignalCompany = {
  legalStatus: string | null;
  legalStatusSource: string | null;
  vestnikEvents?: Array<{
    id: string;
    eventType: string;
    summary: string;
    severityLevel: string | null;
    publishedAt: Date | string;
  }> | null;
};

export type SignalStatement = {
  year: number;
  socialInsuranceLiabilities?: NumLike;
  taxLiabilities?: NumLike;
  employeeLiabilities?: NumLike;
  staffCosts?: NumLike;
  mainActivityRevenue?: NumLike;
  totalAssets?: NumLike;
  equity?: NumLike;
};

/**
 * Compute risk signals for a company page — fully i18n'd via `lang`.
 * Extracted from firma-page.tsx so the logic is unit-testable and
 * non-SK pages no longer render hardcoded Slovak text.
 */
export function computeRiskSignals(
  company: SignalCompany,
  latest: SignalStatement | null | undefined,
  lang: Lang
): RiskSignal[] {
  const t = (key: string, params?: Record<string, string | number>) => translate(lang, key, params);
  const signals: RiskSignal[] = [];

  // Legal status signals
  if (company.legalStatus === "BANKRUPT") {
    signals.push({
      id: "legal-bankrupt",
      type: "legal_status",
      severity: "critical",
      title: t("firma.statusBankrupt"),
      description: t("firma.riskBankruptDesc"),
      source: company.legalStatusSource || "ORSR",
    });
  }
  if (company.legalStatus === "RESTRUCTURING") {
    signals.push({
      id: "legal-restructuring",
      type: "legal_status",
      severity: "critical",
      title: t("firma.statusRestructuring"),
      description: t("firma.riskRestructuringDesc"),
      source: company.legalStatusSource || "ORSR",
    });
  }
  if (company.legalStatus === "LIQUIDATION") {
    signals.push({
      id: "legal-liquidation",
      type: "legal_status",
      severity: "high",
      title: t("firma.statusLiquidation"),
      description: t("firma.riskLiquidationDesc"),
      source: company.legalStatusSource || "ORSR",
    });
  }

  // Vestnik events as risk signals (title/summary are DB data in Slovak — not UI chrome)
  if (company.vestnikEvents) {
    for (const ev of company.vestnikEvents.slice(0, 5)) {
      const sev = ev.severityLevel === "CRITICAL" ? "critical" :
                 ev.severityLevel === "HIGH" ? "high" :
                 ev.severityLevel === "MEDIUM" ? "medium" : "low";
      signals.push({
        id: `vestnik-${ev.id}`,
        type: "vestnik",
        severity: sev,
        title: ev.eventType,
        description: ev.summary,
        source: "Obchodný vestník",
        date: new Date(ev.publishedAt).toLocaleDateString(LOCALE_MAP[lang]),
      });
    }
  }

  // Forensic signals from latest FS
  // Balance-sheet accounts 331 (employees), 336 (social/health insurance), and 341-347 (taxes)
  // naturally hold normal December payroll/VAT accruals due in January/March. Flag ONLY when
  // balances are abnormally elevated relative to company scale (indicating >2-3 months unpaid),
  // never on routine year-end accruals of healthy companies (e.g. Alza.sk).
  if (latest) {
    const socIns = num(latest.socialInsuranceLiabilities);
    const taxLiab = num(latest.taxLiabilities);
    const empLiab = num(latest.employeeLiabilities);
    const staffCosts = num(latest.staffCosts);
    const revenue = num(latest.mainActivityRevenue);
    const totalAssets = num(latest.totalAssets);

    const isAnomalousSocIns =
      socIns != null &&
      socIns > 5_000 &&
      (staffCosts != null && staffCosts > 0
        ? socIns / staffCosts > 0.15
        : socIns > 10_000 && (totalAssets == null || totalAssets <= 0 || socIns / totalAssets > 0.05));

    if (isAnomalousSocIns && socIns != null) {
      const highRatio = staffCosts != null && staffCosts > 0 ? socIns / staffCosts > 0.30 : socIns > 50_000;
      signals.push({
        id: "forensic-soc-ins",
        type: "forensic",
        severity: highRatio ? "high" : "medium",
        title: t("firma.riskSocInsTitle"),
        description: t("firma.riskSocInsDesc", { amount: fmtEUR(socIns), year: latest.year }),
        source: "RÚZ",
        date: String(latest.year),
      });
    }

    const isAnomalousTax =
      taxLiab != null &&
      taxLiab > 10_000 &&
      (revenue != null && revenue > 0
        ? taxLiab / revenue > 0.15
        : totalAssets == null || totalAssets <= 0 || taxLiab / totalAssets > 0.10);

    if (isAnomalousTax && taxLiab != null) {
      const highRatio = revenue != null && revenue > 0 ? taxLiab / revenue > 0.30 : taxLiab > 50_000;
      signals.push({
        id: "forensic-tax",
        type: "forensic",
        severity: highRatio ? "high" : "medium",
        title: t("firma.riskTaxTitle"),
        description: t("firma.riskTaxDesc", { amount: fmtEUR(taxLiab), year: latest.year }),
        source: "RÚZ",
        date: String(latest.year),
      });
    }

    const isAnomalousEmp =
      empLiab != null &&
      empLiab > 5_000 &&
      (staffCosts != null && staffCosts > 0
        ? empLiab / staffCosts > 0.20
        : empLiab > 10_000 && (totalAssets == null || totalAssets <= 0 || empLiab / totalAssets > 0.05));

    if (isAnomalousEmp && empLiab != null) {
      signals.push({
        id: "forensic-emp",
        type: "forensic",
        severity: "medium",
        title: t("firma.riskEmpTitle"),
        description: t("firma.riskEmpDesc", { amount: fmtEUR(empLiab), year: latest.year }),
        source: "RÚZ",
        date: String(latest.year),
      });
    }
  }

  // Negative equity
  const equity = num(latest?.equity);
  if (latest && equity != null && equity < 0) {
    signals.push({
      id: "financial-neg-equity",
      type: "financial",
      severity: "high",
      title: t("firma.riskNegEquityTitle"),
      description: t("firma.riskNegEquityDesc", { amount: fmtEUR(equity), year: latest.year }),
      source: "RÚZ",
      date: String(latest.year),
    });
  }

  return signals;
}
