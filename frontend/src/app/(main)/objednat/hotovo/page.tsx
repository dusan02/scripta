import Link from "next/link";

const COPY = {
  sk: {
    title: "Objednávka prijatá",
    p1: "Platba bola úspešná a váš report sa práve generuje. Po dokončení vám príde e-mail s odkazom — zvyčajne do 15 minút.",
    p2: "Zároveň sme vám poslali e-mail s odkazom na nastavenie hesla k vášmu novému účtu, kde nájdete report aj po prihlásení.",
    cta: "Späť na hlavnú stránku",
    href: "/",
  },
  en: {
    title: "Order Confirmed",
    p1: "Payment succeeded and your Slovak company forensic PDF report is now being generated in English. We will email you the download link once ready — typically within 10–15 minutes.",
    p2: "We also sent a link to set a password for your Verifa.sk account so you can access your report archive anytime.",
    cta: "Back to Slovakia Company Check",
    href: "/en/slovakia-company-check",
  },
  de: {
    title: "Bestellung bestätigt",
    p1: "Die Zahlung war erfolgreich und Ihr forensischer PDF-Bericht auf Deutsch wird jetzt erstellt. Sobald er fertig ist, erhalten Sie den Download-Link per E-Mail — in der Regel innerhalb von 10–15 Minuten.",
    p2: "Zusätzlich haben wir Ihnen einen Link gesendet, mit dem Sie ein Passwort für Ihr Verifa.sk-Konto festlegen können, um jederzeit auf Ihre Berichte zuzugreifen.",
    cta: "Zurück zur Firmenauskunft Slowakei",
    href: "/de/firmenauskunft-slowakei",
  },
} as const;

export default function ObjednatHotovoPage({
  searchParams,
}: {
  searchParams?: { lang?: string };
}) {
  const rawLang = searchParams?.lang?.toLowerCase();
  const c = rawLang === "en" ? COPY.en : rawLang === "de" ? COPY.de : COPY.sk;

  return (
    <div className="max-w-[520px] mx-auto px-4 sm:px-6 pt-16 pb-16 text-center animate-fade-in">
      <div
        className="w-14 h-14 mx-auto mb-5 rounded-full flex items-center justify-center"
        style={{ background: "var(--accent-light)", border: "1px solid var(--accent-border)" }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--accent)" }}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <h1 className="text-2xl font-bold tracking-tight mb-3" style={{ color: "var(--text)" }}>
        {c.title}
      </h1>
      <p className="text-sm leading-relaxed mb-2" style={{ color: "var(--text-secondary)" }}>
        {c.p1}
      </p>
      <p className="text-sm leading-relaxed mb-6" style={{ color: "var(--text-secondary)" }}>
        {c.p2}
      </p>
      <Link
        href={c.href}
        className="inline-block px-6 py-2.5 rounded-lg font-bold text-sm"
        style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
      >
        {c.cta}
      </Link>
    </div>
  );
}
