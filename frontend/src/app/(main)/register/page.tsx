"use client";

import { useState, FormEvent, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Logo from "@/components/Logo";
import Link from "next/link";
import { trackSignup } from "@/lib/analytics";
import { useTheme } from "@/components/ThemeProvider";
import { useT } from "@/components/LanguageProvider";
import AuthPageShell from "@/components/auth/AuthPageShell";
import ErrorAlert from "@/components/auth/ErrorAlert";
import PasswordInput from "@/components/auth/PasswordInput";
import OAuthButtons from "@/components/auth/OAuthButtons";
import Spinner from "@/components/auth/Spinner";

function RegisterForm() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const t = useT();
  const searchParams = useSearchParams();
  const rawIco = (searchParams.get("ico") || "").replace(/\D/g, "").slice(0, 8);
  const prefilledIco = rawIco.length === 8 ? rawIco : "";
  const dashboardCallback = prefilledIco ? `/dashboard?ico=${prefilledIco}` : "/dashboard";
  const loginHref = prefilledIco
    ? `/login?callbackUrl=${encodeURIComponent(dashboardCallback)}`
    : "/login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  const passwordStrength = (() => {
    if (!password) return 0;
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return Math.min(score, 4);
  })();

  const strengthLabels = [t("register.velmiSlabe"), t("register.slabe"), t("register.stredne"), t("register.silne"), t("register.velmiSilne")];
  const strengthColors = ["#EF4444", "#F59E0B", "#EAB308", "#22C55E", "#16A34A"];

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || t("register.zlyhalo"));
        setLoading(false);
        return;
      }

      if (prefilledIco) {
        try {
          localStorage.setItem(
            "verifa-pending-ico",
            JSON.stringify({ ico: prefilledIco, ts: Date.now() })
          );
        } catch {
          // ignore storage errors
        }
      }
      setEmailSent(true);
      trackSignup("email");
    } catch {
      setError(t("register.neocakavana"));
    } finally {
      setLoading(false);
    }
  }

  if (emailSent) {
    return (
      <AuthPageShell maxWidth={420} variant="center">
        <div
          className="scale-in"
          style={{
            padding: "32px 20px",
            background: "var(--surface)",
            borderRadius: "16px",
            boxShadow: "0 20px 40px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0,0,0,0.05)",
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "24px" }}>
            <Logo size="lg" />
          </div>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📧</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: "var(--text)" }}>Skontrolujte svoj e-mail</h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 8 }}>
            Poslali sme verifikačný odkaz na <strong>{email}</strong>.
          </p>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 24 }}>
            Kliknite na odkaz v e-maile pre aktiváciu vášho účtu.
          </p>
          <Link
            href={loginHref}
            style={{
              display: "block",
              padding: "12px",
              background: "var(--surface-hover)",
              color: "var(--text)",
              fontWeight: 500,
              fontSize: 14,
              borderRadius: "8px",
              border: "1px solid var(--border)",
              textDecoration: "none",
            }}
          >
            Späť na prihlásenie
          </Link>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell maxWidth={380} variant="bottom">
      {/* Card */}
      <div
        className="scale-in"
        style={{
          padding: "28px 20px",
          width: "100%",
          boxSizing: "border-box",
          background: "var(--surface)",
          borderRadius: "16px",
          boxShadow: "0 20px 40px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0,0,0,0.05)",
          border: "1px solid",
          borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.4)",
        }}
      >
        {/* Logo */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "12px", width: "100%" }}>
          <Logo size="lg" />
        </div>
        <h1 style={{ textAlign: "center", fontSize: 20, fontWeight: 700, color: "var(--text)", margin: prefilledIco ? "0 0 12px" : "0 0 28px" }}>
          {t("register.registracia")}
        </h1>
        {prefilledIco && (
          <div
            style={{
              textAlign: "center",
              fontSize: 12,
              fontWeight: 600,
              color: "var(--accent)",
              background: "var(--accent-light)",
              border: "1px solid var(--accent-border)",
              borderRadius: 8,
              padding: "8px 12px",
              marginBottom: 20,
            }}
          >
            IČO {prefilledIco} · pripravené na preverenie po aktivácii účtu
          </div>
        )}

        {error && <ErrorAlert message={error} />}

        <form onSubmit={handleSubmit} noValidate autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Email */}
          <div>
            <label htmlFor="register-email" className="label" style={{ display: "block", marginBottom: "8px" }}>{t("register.email")}</label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="jan@advokacia.sk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              className="input"
              style={{ width: "100%", padding: "12px 14px", boxSizing: "border-box" }}
            />
          </div>

          {/* Password */}
          <div>
            <PasswordInput
              id="register-password"
              label={t("register.hesloMin8")}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              disabled={loading}
            />
            {password && (
              <div className="mt-2 fade-in">
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map(i => (
                    <div
                      key={i}
                      className="h-1 flex-1 rounded-full transition-colors duration-200"
                      style={{ background: i < passwordStrength ? strengthColors[passwordStrength] : "var(--border)" }}
                    />
                  ))}
                </div>
                <span className="text-[11px] mt-1 block" style={{ color: strengthColors[passwordStrength] }}>
                  {strengthLabels[passwordStrength]}
                </span>
              </div>
            )}
          </div>

          {/* Consent checkbox */}
          <div className="flex items-start gap-2" style={{ marginTop: "4px" }}>
            <input
              id="register-consent"
              name="consent"
              type="checkbox"
              required
              style={{ marginTop: 3, flexShrink: 0 }}
            />
            <label htmlFor="register-consent" className="text-[12px] block" style={{ color: "var(--text-secondary)", lineHeight: 1.5 }}>
              {"Súhlasím s "}
              <a href="/terms" className="inline" style={{ color: "var(--accent)", textDecoration: "none" }}>podmienkami používania</a>
              {", "}
              <a href="/privacy" className="inline" style={{ color: "var(--accent)", textDecoration: "none" }}>zásadami ochrany osobných údajov</a>
              {" a "}
              <a href="/dpa" className="inline" style={{ color: "var(--accent)", textDecoration: "none" }}>dohodou o spracúvaní údajov (DPA)</a>
              {"."}
            </label>
          </div>

          {/* Submit */}
          <button
            id="register-submit-btn"
            type="submit"
            disabled={loading}
            className="btn-primary"
            style={{ width: "100%", marginTop: "12px", padding: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", boxSizing: "border-box" }}
          >
            {loading ? (
              <><Spinner /> {t("register.spracuvam")}</>
            ) : (
              t("register.zaregistrovatSa")
            )}
          </button>
        </form>

        {/* Divider + Social Registrations — only if OAuth providers are configured */}
        <OAuthButtons callbackUrl={dashboardCallback} />

        <div style={{ textAlign: "center", marginTop: "24px", fontSize: "14px", color: "#fff", padding: "10px 16px", borderRadius: "8px", background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}>
          {t("register.uzMateUcet")}{" "}
          <Link
            href={loginHref}
            style={{ color: "#fff", textDecoration: "underline", fontWeight: 500 }}
          >
            {t("register.prihlasitSa")}
          </Link>
        </div>
      </div>

      {/* Footer */}
      <p
        style={{ textAlign: "center", fontSize: "13px", marginTop: "24px", color: "#fff", padding: "8px 14px", borderRadius: "8px", background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}
      >
        {t("register.urceneAdvokatom")}{" "}
        <a
          href="mailto:info@verifa.sk"
          style={{ color: "#10b981", textDecoration: "underline", fontWeight: 600 }}
        >
          {t("register.kontakt")}
        </a>
      </p>
    </AuthPageShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
      <RegisterForm />
    </Suspense>
  );
}
