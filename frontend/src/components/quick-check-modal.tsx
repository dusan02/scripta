"use client";

import { useState, useEffect, type FormEvent } from "react";
import Link from "next/link";

export interface QuickCheckModalProps {
  open: boolean;
  onClose: () => void;
  ico: string;
  companyName: string;
  hasDebt: boolean;
  debtCount?: number;
  directorRiskCount?: number;
}

const INCLUDED_ITEMS = [
  "Exekučné poverenia (POVERENIA) a súdne rozhodnutia",
  "Aktuálne dlhy v 7 štátnych registroch (SP, VšZP, Dôvera, Union, FS, úpadcovia)",
  "Reputácia konateľa a signál prepojených rizikových firiem („biele kone“)",
  "1-stranové PDF potvrdenie s časovou pečiatkou do 60 s — bez registrácie",
];

function fireAnalyticsEvent(payload: Record<string, unknown>) {
  try {
    fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics failure must never interrupt user flow
  }
}

export function QuickCheckModal({
  open,
  onClose,
  ico,
  companyName,
  hasDebt,
  debtCount = 0,
  directorRiskCount = 0,
}: QuickCheckModalProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Zadajte platnú e-mailovú adresu.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/analytics/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "quick_check_390_waitlist",
          ico,
          email: trimmed,
          hasDebt,
          source: "live_check_modal",
        }),
        keepalive: true,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        setError(
          res.status === 429
            ? "Príliš veľa pokusov. Skúste to o chvíľu znova."
            : errData?.error || "Registráciu sa nepodarilo uložiť. Skúste to znova."
        );
        return;
      }
      if (typeof window !== "undefined" && window.gtag) {
        window.gtag("event", "quick_check_390_waitlist", {
          ico,
          hasDebt,
          source: "live_check_modal",
        });
      }
      setSubmitted(true);
    } catch {
      setError("Nepodarilo sa pripojiť na server. Skúste to znova.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpsell14Click = () => {
    fireAnalyticsEvent({
      event: "quick_check_390_upsell_14_click",
      ico,
      hasDebt,
      debtCount,
      directorRiskCount,
      source: "live_check_modal",
    });
    if (typeof window !== "undefined" && window.gtag) {
      window.gtag("event", "quick_check_390_upsell_14_click", {
        ico,
        hasDebt,
        source: "live_check_modal",
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-check-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print"
      style={{ background: "rgba(0, 0, 0, 0.55)", backdropFilter: "blur(4px)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl sheet-enter"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          color: "var(--text)",
        }}
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5">
          <div
            className="w-10 h-1 rounded-full"
            style={{ background: "var(--border-strong, var(--border))" }}
          />
        </div>

        <div className="p-5 sm:p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                style={{
                  background: "var(--accent-light)",
                  color: "var(--accent)",
                  border: "1px solid var(--accent-border)",
                }}
              >
                Skorý prístup · 3,90 €
              </span>
              <h3
                id="quick-check-modal-title"
                className="text-lg sm:text-xl font-bold mt-2 leading-snug"
                style={{ color: "var(--text)" }}
              >
                Expresný semafor pred zálohou (3,90 €) spúšťame o pár dní
              </h3>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Pre firmu: <strong style={{ color: "var(--text-secondary)" }}>{companyName}</strong> (IČO {ico})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 w-9 h-9 -mr-1.5 -mt-1 flex items-center justify-center rounded-lg text-base hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
              style={{ color: "var(--text-muted)" }}
              aria-label="Zavrieť"
            >
              ✕
            </button>
          </div>

          {/* What's included */}
          <div
            className="rounded-xl p-3.5 mb-4"
            style={{
              background: "var(--bg)",
              border: "1px solid var(--border)",
            }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--text-muted)" }}>
              Čo bude obsahovať expresný semafor:
            </div>
            <ul className="space-y-1.5">
              {INCLUDED_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs sm:text-sm leading-snug" style={{ color: "var(--text-secondary)" }}>
                  <span className="mt-0.5 shrink-0 font-bold" style={{ color: "var(--accent)" }}>✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Waitlist form or instant confirmation */}
          {submitted ? (
            <div
              className="rounded-xl p-4 mb-4"
              style={{
                background: "var(--success-bg, rgba(16,185,129,0.1))",
                border: "1px solid rgba(16,185,129,0.35)",
              }}
            >
              <div className="text-sm font-bold" style={{ color: "var(--success-text, #059669)" }}>
                ✅ Ďakujeme! Máte rezervované prvé overenie zadarmo.
              </div>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Na adresu <strong>{email.trim()}</strong> vám pošleme jednorazovú pozvánku hneď po spustení Expresného semaforu.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mb-4">
              <label
                htmlFor="quick-check-waitlist-email"
                className="block text-xs font-semibold mb-1.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Nechajte nám e-mail a prvé overenie získate zadarmo:
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="quick-check-waitlist-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="vas@email.sk"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm outline-none focus:ring-2"
                  style={{
                    background: "var(--bg)",
                    border: "1px solid var(--border)",
                    color: "var(--text)",
                  }}
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{
                    background: "var(--accent)",
                    color: "var(--accent-button-text)",
                    boxShadow: "var(--shadow-sm)",
                  }}
                >
                  {submitting ? "Odosielam..." : "Chcem prvé overenie zadarmo"}
                </button>
              </div>
              {error && (
                <p className="text-xs mt-1.5 font-medium" style={{ color: "var(--danger, #dc2626)" }}>
                  {error}
                </p>
              )}
              <p className="text-[11px] mt-2 leading-snug" style={{ color: "var(--text-muted)" }}>
                GDPR: Váš e-mail použijeme výlučne na jednorazové upozornenie pri spustení služby a zaslanie prvého overenia zadarmo. Žiadny newsletter ani spam.
              </p>
            </form>
          )}

          {/* Secondary immediate 14 EUR option */}
          <div
            className="pt-3.5 border-t flex flex-col gap-1.5"
            style={{ borderColor: "var(--border)" }}
          >
            <Link
              href={`/objednat?ico=${ico}`}
              onClick={handleUpsell14Click}
              className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold no-underline transition-colors hover:bg-[var(--surface-hover)] text-center"
              style={{
                border: "1px solid var(--border)",
                color: "var(--text)",
              }}
            >
              Potrebujete overenie hneď teraz? Objednať kompletný forenzný posudok (6,90 €) →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
