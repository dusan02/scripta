export interface DirectorRiskLinkInput {
  ico?: string;
  legalStatus?: string | null;
}

export interface DirectorRiskSummary {
  totalLinkedFirms: number;
  troubledFirmsCount: number;
  troubledStatuses: string[];
  hasRiskSignal: boolean;
}

export const TROUBLED_LEGAL_STATUSES = new Set([
  "LIQUIDATION",
  "BANKRUPT",
  "RESTRUCTURING",
  "DISSOLVED",
]);

/**
 * Computes a deterministic director / "white-horse" risk summary from
 * cross-firm links sharing an active statutory director.
 */
export function computeDirectorRiskSummary(
  links: ReadonlyArray<DirectorRiskLinkInput> | null | undefined,
): DirectorRiskSummary {
  if (!links || links.length === 0) {
    return {
      totalLinkedFirms: 0,
      troubledFirmsCount: 0,
      troubledStatuses: [],
      hasRiskSignal: false,
    };
  }

  let troubledFirmsCount = 0;
  const troubledStatusSet = new Set<string>();

  for (const link of links) {
    const normalized = link.legalStatus?.trim().toUpperCase();
    if (normalized && TROUBLED_LEGAL_STATUSES.has(normalized)) {
      troubledFirmsCount++;
      troubledStatusSet.add(normalized);
    }
  }

  return {
    totalLinkedFirms: links.length,
    troubledFirmsCount,
    troubledStatuses: Array.from(troubledStatusSet),
    hasRiskSignal: troubledFirmsCount > 0,
  };
}
