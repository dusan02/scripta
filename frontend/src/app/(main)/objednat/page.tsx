"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

type OrderLang = "sk" | "en" | "de";

interface PlanOption {
  id: string;
  label: string;
  price: string;
  description?: string;
}

const GUEST_PLANS_SK: PlanOption[] = [
  { id: "payg1", label: "1 report", price: "14 €" },
  { id: "payg10", label: "10 reportov", price: "89 €" },
  { id: "payg50", label: "50 reportov", price: "349 €" },
];

const GUEST_PLANS_EN: PlanOption[] = [
  { id: "intl1", label: "Standard Report (1 PDF)", price: "€29", description: "27 official SK registries, 5-year financials & English AI Verdict" },
  { id: "intl_expert1", label: "Expert Report (1 PDF)", price: "€49", description: "Deep forensic audit, ownership network risks & priority processing" },
  { id: "intl6", label: "Pack of 6 Reports", price: "€149", description: "€24.83 / report — remaining 5 credits stay on your account" },
];

const GUEST_PLANS_DE: PlanOption[] = [
  { id: "intl1", label: "Standard-Bericht (1 PDF)", price: "29 €", description: "27 amtliche SK-Register, 5-Jahres-Bilanzen & deutsches Prüfurteil" },
  { id: "intl_expert1", label: "Experten-Bericht (1 PDF)", price: "49 €", description: "Forensische Tiefenprüfung, Eigentümernetzwerk & Priorität" },
  { id: "intl6", label: "6er-Paket Berichte", price: "149 €", description: "24,83 € / Bericht — 5 verbleibende Credits im Konto" },
];

const ORDER_COPY: Record<
  OrderLang,
  {
    plans: PlanOption[];
    defaultPlanId: string;
    singlePlanIds: string[];
    title: string;
    subtitle: string;
    icoLabel: string;
    icoPlaceholder: string;
    icoError: string;
    emailLabel: string;
    emailPlaceholder: string;
    planLabel: string;
    multiCreditNote: string;
    genericError: string;
    submitIdle: string;
    submitLoading: string;
    paddleNote: string;
    hasAccount: string;
    loginLink: string;
    registerLink: string;
  }
> = {
  sk: {
    plans: GUEST_PLANS_SK,
    defaultPlanId: "payg1",
    singlePlanIds: ["payg1"],
    title: "Objednať Business Risk Report",
    subtitle:
      "Bez registrácie — zadajte IČO a e-mail, zaplaťte a report vám pošleme na e-mail (zvyčajne do 15 minút). Zároveň vám vytvoríme účet pre prístup k reportu.",
    icoLabel: "IČO firmy",
    icoPlaceholder: "napr. 35707442",
    icoError: "IČO musí obsahovať presne 8 číslic.",
    emailLabel: "E-mail na doručenie reportu",
    emailPlaceholder: "vas@email.sk",
    planLabel: "Balík",
    multiCreditNote:
      "Prvý report sa vygeneruje pre zadané IČO, zvyšné kredity ostanú na vašom účte.",
    genericError: "Objednávku sa nepodarilo vytvoriť. Skúste to znova.",
    submitIdle: "Pokračovať na platbu",
    submitLoading: "Presmerúvam do platobnej brány…",
    paddleNote: "Platba cez Paddle — bezpečná platobná brána. Registrácia nie je potrebná.",
    hasAccount: "Máte už účet?",
    loginLink: "Prihláste sa",
    registerLink: "Zaregistrujte sa",
  },
  en: {
    plans: GUEST_PLANS_EN,
    defaultPlanId: "intl1",
    singlePlanIds: ["intl1", "intl_expert1"],
    title: "Order Slovak Company Risk Report (PDF)",
    subtitle:
      "No registration required — enter the 8-digit Slovak IČO and your work email, pay securely via Paddle, and receive the English PDF report within 10–15 minutes.",
    icoLabel: "Slovak Company IČO (8 digits)",
    icoPlaceholder: "e.g. 35707442",
    icoError: "IČO must contain exactly 8 digits.",
    emailLabel: "Work email for PDF delivery & invoice",
    emailPlaceholder: "name@company.com",
    planLabel: "Report tier",
    multiCreditNote:
      "The first report is generated immediately for the entered IČO; the remaining 5 credits stay on your account.",
    genericError: "Could not create order. Please verify the IČO and try again.",
    submitIdle: "Continue to secure payment",
    submitLoading: "Redirecting to checkout…",
    paddleNote: "Secure one-time payment via Paddle · EU VAT / reverse-charge invoice included · No account required.",
    hasAccount: "Already have an account?",
    loginLink: "Sign in",
    registerLink: "Create account",
  },
  de: {
    plans: GUEST_PLANS_DE,
    defaultPlanId: "intl1",
    singlePlanIds: ["intl1", "intl_expert1"],
    title: "Firmenauskunft Slowakei bestellen (PDF)",
    subtitle:
      "Ohne Registrierung — geben Sie die 8-stellige slowakische IČO und Ihre geschäftliche E-Mail ein, zahlen Sie sicher über Paddle und erhalten Sie das deutsche PDF innerhalb von 10–15 Minuten.",
    icoLabel: "Slowakische Firmen-IČO (8 Ziffern)",
    icoPlaceholder: "z. B. 35707442",
    icoError: "Die IČO muss genau 8 Ziffern enthalten.",
    emailLabel: "Geschäftliche E-Mail für PDF-Zustellung & Rechnung",
    emailPlaceholder: "name@firma.de",
    planLabel: "Berichtspaket",
    multiCreditNote:
      "Der erste Bericht wird sofort für die angegebene IČO erstellt; die übrigen 5 Credits bleiben auf Ihrem Konto.",
    genericError: "Bestellung konnte nicht erstellt werden. Bitte prüfen Sie die IČO und versuchen Sie es erneut.",
    submitIdle: "Weiter zur sicheren Zahlung",
    submitLoading: "Weiterleitung zum Checkout…",
    paddleNote: "Sichere Einmalzahlung über Paddle · EU-MwSt.- / Reverse-Charge-Rechnung inklusive · Keine Registrierung nötig.",
    hasAccount: "Haben Sie bereits ein Konto?",
    loginLink: "Anmelden",
    registerLink: "Registrieren",
  },
};

function resolveOrderLang(raw: string | null): OrderLang {
  if (raw === "en" || raw === "de") return raw;
  return "sk";
}

function fireIntlCheckoutStarted(ico: string, planId: string, lang: "en" | "de") {
  try {
    fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "intl_checkout_started", ico, planId, lang }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics must never block UX
  }
}

function ObjednatForm() {
  const router = useRouter();
  const params = useSearchParams();
  const lang = resolveOrderLang(params.get("lang"));
  const isIntl = lang === "en" || lang === "de";
  const copy = ORDER_COPY[lang];

  const [ico, setIco] = useState(params.get("ico") || "");
  const [email, setEmail] = useState("");
  const planParam = params.get("plan");
  const [planId, setPlanId] = useState(
    copy.plans.some((p) => p.id === planParam) ? planParam! : copy.defaultPlanId
  );
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  // Keep planId valid if URL lang/plan query changes
  useEffect(() => {
    if (!copy.plans.some((p) => p.id === planId)) {
      const next = copy.plans.some((p) => p.id === planParam) ? planParam! : copy.defaultPlanId;
      setPlanId(next);
    }
  }, [copy.plans, copy.defaultPlanId, planId, planParam]);

  // Logged-in users keep the existing dashboard flow (credits, source picker).
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => {
        if (s?.user) {
          const icoParam = params.get("ico");
          router.replace(icoParam ? `/dashboard?ico=${icoParam}` : "/dashboard");
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => setCheckingSession(false));
  }, [params, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\d{8}$/.test(ico)) {
      setError(copy.icoError);
      return;
    }
    setLoading(true);

    if (isIntl) {
      fireIntlCheckoutStarted(ico, planId, lang);
    }

    try {
      const payload = isIntl ? { ico, email, planId, lang } : { ico, email, planId };
      const res = await fetch("/api/billing/guest-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        router.push(data.url);
      } else {
        setError(data.error || copy.genericError);
        setLoading(false);
      }
    } catch {
      setError(copy.genericError);
      setLoading(false);
    }
  };

  if (checkingSession) {
    return <div className="min-h-[50vh]" />;
  }

  const callbackQuery = new URLSearchParams();
  if (ico) callbackQuery.set("ico", ico);
  if (isIntl) callbackQuery.set("lang", lang);
  const callbackPath = `/objednat${callbackQuery.toString() ? `?${callbackQuery.toString()}` : ""}`;

  return (
    <div className="max-w-[480px] mx-auto px-4 sm:px-6 pt-10 pb-16 animate-fade-in">
      <h1 className="text-2xl font-bold tracking-tight mb-2" style={{ color: "var(--text)" }}>
        {copy.title}
      </h1>
      <p className="text-sm mb-4" style={{ color: "var(--text-secondary)" }}>
        {copy.subtitle}
      </p>

      {!isIntl && (
        <div
          className="rounded-xl px-3.5 py-2.5 mb-5 text-xs flex flex-wrap items-center justify-between gap-2"
          style={{
            background: "var(--accent-light)",
            border: "1px solid var(--accent-border)",
            color: "var(--text-secondary)",
          }}
        >
          <span>Nový používateľ? Prvý report máte zadarmo po registrácii.</span>
          <Link
            href={ico ? `/register?ico=${ico}` : "/register"}
            className="font-bold hover:underline whitespace-nowrap"
            style={{ color: "var(--accent)" }}
          >
            Získať zadarmo →
          </Link>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="ico" className="block text-sm font-medium mb-1" style={{ color: "var(--text)" }}>
            {copy.icoLabel}
          </label>
          <input
            id="ico"
            type="text"
            inputMode="numeric"
            value={ico}
            onChange={(e) => setIco(e.target.value.replace(/\D/g, "").slice(0, 8))}
            placeholder={copy.icoPlaceholder}
            required
            className="w-full rounded-lg px-3 py-2.5 text-sm"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium mb-1" style={{ color: "var(--text)" }}>
            {copy.emailLabel}
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={copy.emailPlaceholder}
            required
            className="w-full rounded-lg px-3 py-2.5 text-sm"
            style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}
          />
        </div>

        <div>
          <span className="block text-sm font-medium mb-1" style={{ color: "var(--text)" }}>
            {copy.planLabel}
          </span>
          <div className="space-y-2">
            {copy.plans.map((p) => (
              <label
                key={p.id}
                className="flex items-start gap-3 rounded-lg px-3 py-2.5 cursor-pointer text-sm"
                style={{
                  background: "var(--surface)",
                  border: `1px solid ${planId === p.id ? "var(--accent)" : "var(--border)"}`,
                  color: "var(--text)",
                }}
              >
                <input
                  type="radio"
                  name="plan"
                  value={p.id}
                  checked={planId === p.id}
                  onChange={() => setPlanId(p.id)}
                  className="mt-1 shrink-0"
                />
                <span className="flex-1">
                  <span className="block font-medium">{p.label}</span>
                  {p.description && (
                    <span className="block text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      {p.description}
                    </span>
                  )}
                </span>
                <span className="font-bold shrink-0">{p.price}</span>
              </label>
            ))}
          </div>
          {!copy.singlePlanIds.includes(planId) && (
            <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>
              {copy.multiCreditNote}
            </p>
          )}
        </div>

        {error && (
          <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full px-6 py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02]"
          style={{
            background: "var(--accent)",
            color: "var(--accent-button-text)",
            boxShadow: "var(--glow-accent)",
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? copy.submitLoading : copy.submitIdle}
        </button>
      </form>

      <p className="text-xs mt-4 text-center" style={{ color: "var(--text-muted)" }}>
        {copy.paddleNote}
      </p>

      <div
        className="mt-6 pt-4 text-center text-sm"
        style={{ borderTop: "1px solid var(--border)", color: "var(--text-secondary)" }}
      >
        {copy.hasAccount}{" "}
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(callbackPath)}`}
          className="font-medium hover:underline"
          style={{ color: "var(--accent)" }}
        >
          {copy.loginLink}
        </Link>
        <span style={{ color: "var(--border)" }}> · </span>
        <Link
          href={ico ? `/register?ico=${ico}` : "/register"}
          className="font-medium hover:underline"
          style={{ color: "var(--accent)" }}
        >
          {copy.registerLink}
        </Link>
      </div>
    </div>
  );
}

export default function ObjednatPage() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <ObjednatForm />
    </Suspense>
  );
}
