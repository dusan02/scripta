"use client";

import { useState, useEffect } from "react";

export interface CompanySearchItem {
  ico: string;
  name: string;
  city: string | null;
  latestRevenue: number | null;
  latestYear: number | null;
  href: string;
}

export function fmtRevenueCompact(val: number | null): string | null {
  if (val == null || !Number.isFinite(val) || val <= 0) return null;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} M €`;
  if (val >= 1_000) return `${Math.round(val / 1_000)} tis. €`;
  return `${Math.round(val)} €`;
}

/**
 * Shared debounced company autocomplete hook backed by GET /api/companies/search.
 * Supports both company names (>= 3 chars, pg_trgm) and IČO prefixes (>= 3 digits).
 */
export function useCompanySearch(query: string, enabled = true) {
  const [results, setResults] = useState<CompanySearchItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!enabled || q.length < 3) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/companies/search?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) {
          if (!ctrl.signal.aborted) setLoading(false);
          return;
        }
        const data = await res.json();
        if (!ctrl.signal.aborted) {
          setResults(Array.isArray(data?.results) ? data.results : []);
        }
      } catch {
        // aborted or network error
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 200);

    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [query, enabled]);

  return { results, loading, setResults };
}
