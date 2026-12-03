"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type IntlLang = "en" | "de";
type IntlPlanId = "intl1" | "intl_expert1" | "intl6";

interface SearchResult {
  ico: string;
  name: string;
  city: string | null;
  latestRevenue: number | null;
  latestYear: number | null;
  href: string;
}

interface TierOption {
  id: IntlPlanId;
  name: string;
  price: string;
  unit: string;
  badge?: string;
  shortDesc: string;
  features: string[];
}

const SAMPLE_PDF_URL = "/samples/volvo-group-slovakia.pdf";

function trackIntlEvent(
  event: "intl_landing_view" | "intl_cta_click" | "intl_checkout_started",
  props: Record<string, string | number | boolean>
) {
  if (typeof window === "undefined") return;
  try {
    fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, ...props }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Analytics must never block UX
  }
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", event, props);
    }
  } catch {
    // Ignore GA errors
  }
}

function formatRevenue(rev: number | null, lang: IntlLang): string | null {
  if (rev === null || Number.isNaN(rev)) return null;
  const locale = lang === "de" ? "de-DE" : "en-IE";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(rev);
}

const COPY: Record<
  IntlLang,
  {
    altLangHref: string;
    altLangLabel: string;
    eyebrow: string;
    h1: string;
    subtitle: string;
    trustMetrics: { value: string; label: string }[];
    sampleLinkLabel: string;
    sampleNote: string;
    formTitle: string;
    formSubtitle: string;
    companyLabel: string;
    companyPlaceholder: string;
    searchingLabel: string;
    noResultsHint: string;
    icoDetectedLabel: string;
    changeCompany: string;
    emailLabel: string;
    emailPlaceholder: string;
    tierLabel: string;
    tiers: TierOption[];
    multiCreditNote: string;
    submitLabel: (price: string) => string;
    submittingLabel: string;
    trustFooter: string;
    errors: {
      invalidIco: string;
      invalidEmail: string;
      generic: string;
    };
    comparisonTitle: string;
    comparisonSubtitle: string;
    comparisonColVerifa: string;
    comparisonColBrokers: string;
    comparisonRows: { feature: string; verifa: string; brokers: string }[];
    insideTitle: string;
    insideSubtitle: string;
    insideCards: { title: string; items: string[] }[];
    pricingTitle: string;
    pricingSubtitle: string;
    pricingSelectBtn: string;
    faqTitle: string;
    faqs: { q: string; a: string }[];
    bottomCtaTitle: string;
    bottomCtaSubtitle: string;
    bottomCtaBtn: string;
  }
> = {
  en: {
    altLangHref: "/de/firmenauskunft-slowakei",
    altLangLabel: "Deutsch (DE)",
    eyebrow: "28 Official Slovak Registries · Instant PDF · Paddle VAT Invoice",
    h1: "Verify Any Slovak Company in 10 Minutes — Official Registries, State Debts, Executions & Financial Risk Report (PDF)",
    subtitle:
      "Due diligence before wiring an advance payment or signing a supplier contract in Slovakia. Automated live extraction from 28 official Slovak state registries, 5-year RÚZ financial statements, and an executive risk verdict in English.",
    trustMetrics: [
      { value: "28", label: "Live SK State Registries" },
      { value: "5 Years", label: "RÚZ Financial Analysis" },
      { value: "~10 Min", label: "Automated PDF Delivery" },
      { value: "EU VAT", label: "Paddle B2B Invoice" },
    ],
    sampleLinkLabel: "View Sample PDF Report (Volvo Group Slovakia)",
    sampleNote: "Reports ordered on this page are generated in English.",
    formTitle: "Order Slovak Company Risk Report",
    formSubtitle: "No account required. Enter company name or 8-digit IČO and your work email.",
    companyLabel: "Slovak Company Name or 8-digit IČO",
    companyPlaceholder: "e.g. 35707442 or company name...",
    searchingLabel: "Searching Slovak registry...",
    noResultsHint: "No match found — enter the exact 8-digit IČO directly.",
    icoDetectedLabel: "8-digit IČO ready",
    changeCompany: "Change",
    emailLabel: "Work Email (PDF delivery & invoice)",
    emailPlaceholder: "name@company.com",
    tierLabel: "Select Report Tier",
    tiers: [
      {
        id: "intl1",
        name: "Standard Report",
        price: "€29",
        unit: "1 PDF report",
        shortDesc: "28 official registries, 5-year financials & English AI Auditor Verdict",
        features: [
          "All 28 live Slovak state registries (ORSR, ŽRSR, RPO, RPVS, VAT)",
          "Tax, Social & Health Insurance debt checks",
          "Court executions (CRPE) & insolvency registers",
          "5-year RÚZ financials, Altman Z-Score & Piotroski F-Score",
          "Executive Auditor Verdict in English (PDF)",
        ],
      },
      {
        id: "intl_expert1",
        name: "Expert Report",
        price: "€49",
        unit: "1 PDF report",
        badge: "Recommended",
        shortDesc: "Deep forensic audit, ownership network risks & priority processing",
        features: [
          "Everything in Standard Report",
          "Deep forensic accounting & manipulation indicators (Beneish M-Score)",
          "Extended director & beneficial owner (UBO) network check",
          "Linked distressed entities & historical red-flag timeline",
          "Priority generation & full English PDF + VAT invoice",
        ],
      },
      {
        id: "intl6",
        name: "Pack of 6 Reports",
        price: "€149",
        unit: "€24.83 / report",
        shortDesc: "For procurement, logistics & compliance teams screening multiple suppliers",
        features: [
          "6 full English PDF reports (1st generated immediately)",
          "Remaining 5 credits stay on your account (never expire)",
          "Full 28-registry & 5-year financial coverage per company",
          "Single consolidated Paddle EU VAT invoice",
        ],
      },
    ],
    multiCreditNote:
      "Your first PDF report is generated immediately for the selected IČO. The remaining 5 credits are saved to your account.",
    submitLabel: (price) => `Order PDF Report — ${price}`,
    submittingLabel: "Redirecting to secure checkout...",
    trustFooter: "One-time payment via Paddle · No subscription · EU VAT / reverse-charge invoice included",
    errors: {
      invalidIco: "Please select a Slovak company or enter a valid 8-digit IČO.",
      invalidEmail: "Please enter a valid work email address.",
      generic: "Unable to create checkout session. Please verify the IČO and try again.",
    },
    comparisonTitle: "Why B2B Buyers Use Verifa Instead of Credit Brokers",
    comparisonSubtitle:
      "Traditional international credit brokers charge €40–€100+ and take 1–3 business days for shallow register extracts. Verifa queries Slovak state sources directly.",
    comparisonColVerifa: "Verifa.sk",
    comparisonColBrokers: "Infoproff / Experian / Brokers",
    comparisonRows: [
      {
        feature: "Price per report",
        verifa: "€29 – €49 (or €24.83 in 6-pack)",
        brokers: "€40 – €100+ per company",
      },
      {
        feature: "Delivery time",
        verifa: "~10 minutes (automated, 24/7)",
        brokers: "1 – 3 business days",
      },
      {
        feature: "Official Slovak registries",
        verifa: "28 live official state registries",
        brokers: "Basic commercial extract (3–5 sources)",
      },
      {
        feature: "Tax, Social & Health debts",
        verifa: "Included (FS SR, Soc. poisťovňa, VšZP, Dôvera, Union)",
        brokers: "Often omitted or billed as add-on",
      },
      {
        feature: "Executions & insolvencies",
        verifa: "Live CRPE executions & Bankruptcy Register",
        brokers: "Delayed or incomplete coverage",
      },
      {
        feature: "5-Year RÚZ Financials",
        verifa: "Full P&L, balance sheet, Altman Z & Piotroski F",
        brokers: "Summary figures only or extra fee",
      },
      {
        feature: "Language & Executive Verdict",
        verifa: "Clean English PDF + AI Auditor Verdict",
        brokers: "Raw Slovak or literal machine translation",
      },
      {
        feature: "Contract / Onboarding",
        verifa: "None — instant guest checkout + Paddle VAT invoice",
        brokers: "Account approval or annual subscription",
      },
    ],
    insideTitle: "What’s Inside Every PDF Report",
    insideSubtitle:
      "Structured for procurement managers, CFOs, freight forwarders, and legal teams verifying a Slovak counterparty.",
    insideCards: [
      {
        title: "28 Official Slovak Registries (Live)",
        items: [
          "Commercial Register (ORSR) & Trade Register (ŽRSR)",
          "Register of Legal Entities (RPO) & UBO Register (RPVS)",
          "VAT / DPH registration & blacklisted taxpayer status",
        ],
      },
      {
        title: "State Tax & Insurance Debts",
        items: [
          "Financial Administration (Finančná správa SR) tax arrears",
          "Social Insurance Agency (Sociálna poisťovňa) debtor list",
          "All 3 Slovak health insurers: VšZP, Dôvera, Union",
        ],
      },
      {
        title: "Court Executions & Insolvencies",
        items: [
          "Central Register of Executions (CRPE) active proceedings",
          "Register of Bankruptcies & Restructurings (RÚ)",
          "Liquidation, strike-off & Commercial Bulletin alerts",
        ],
      },
      {
        title: "5-Year RÚZ Financial Analysis",
        items: [
          "Revenue, net profit, equity, assets & liabilities trend",
          "Liquidity, leverage, ROA/ROE & working capital ratios",
          "Altman Z-Score, Piotroski F-Score & distress warning flags",
        ],
      },
      {
        title: "Directors, Owners & History",
        items: [
          "Statutory directors, signing rules & shareholder structure",
          "Historical changes in seat, ownership & management",
          "Connections to distressed or indebted Slovak entities",
        ],
      },
      {
        title: "Executive Auditor Verdict (English)",
        items: [
          "Overall Verifa Risk Score (0–100) & risk classification",
          "Concise red-flag summary for non-Slovak decision makers",
          "Clear commercial recommendation before wiring funds",
        ],
      },
    ],
    pricingTitle: "Transparent One-Time Pricing",
    pricingSubtitle: "No recurring subscription. Instant EU VAT invoice issued by Paddle at checkout.",
    pricingSelectBtn: "Select & Order",
    faqTitle: "Frequently Asked Questions",
    faqs: [
      {
        q: "What is an IČO and where do I find it?",
        a: "IČO (Identifikačné číslo organizácie) is the 8-digit Slovak company registration number printed on every Slovak invoice, contract, or website footer. If you don't have it, simply type the company name in the search box above to find it automatically.",
      },
      {
        q: "How fast will I receive the PDF report?",
        a: "Immediately after payment confirmation, our automated pipeline queries all 28 Slovak registries and RÚZ financial filings. The finished PDF is delivered to your email within 10–15 minutes.",
      },
      {
        q: "Do I receive a valid EU B2B VAT invoice?",
        a: "Yes. Payments are processed by Paddle (Merchant of Record). You can enter your company name and EU VAT ID during checkout to receive a compliant invoice with reverse-charge VAT where applicable.",
      },
      {
        q: "What language is the report written in?",
        a: "Reports ordered from this page are generated in English, including the executive auditor verdict, risk indicators, and financial tables. Official Slovak registry names and identifiers (IČO, DIČ, ORSR) are preserved for legal traceability.",
      },
      {
        q: "Where does Verifa get its data?",
        a: "All data is pulled directly from official Slovak Republic state registries and public financial archives (ORSR, RÚZ, Finančná správa SR, Sociálna poisťovňa, VšZP, Dôvera, Union, CRPE, RPVS, Obchodný vestník) — never scraped from stale third-party directories.",
      },
      {
        q: "What if the company is newly founded and has no financial statements yet?",
        a: "You still receive all 28 live registry checks, ownership and director history, VAT status, state debt checks, execution/insolvency screening, and a risk verdict noting the absence of filed financial history.",
      },
    ],
    bottomCtaTitle: "Ready to verify your Slovak counterparty?",
    bottomCtaSubtitle: "Get an official 28-registry due diligence PDF in English in ~10 minutes.",
    bottomCtaBtn: "Start Company Check",
  },
  de: {
    altLangHref: "/en/slovakia-company-check",
    altLangLabel: "English (EN)",
    eyebrow: "28 amtliche slowakische Register · Sofort-PDF · MwSt.-Rechnung via Paddle",
    h1: "Firmenauskunft Slowakei in 10 Minuten — Handelsregister, Steuerschulden, Exekutionen & Bilanzanalyse auf Deutsch (PDF)",
    subtitle:
      "Prüfen Sie Ihren slowakischen Lieferanten, Subunternehmer oder Geschäftspartner vor Vorauszahlung oder Vertragsabschluss. Automatisierte Live-Abfrage aus 28 slowakischen Staatsregistern, 5-Jahres-RÚZ-Bilanzen und klarem Risiko-Urteil auf Deutsch.",
    trustMetrics: [
      { value: "28", label: "Amtliche SK-Register" },
      { value: "5 Jahre", label: "RÚZ-Bilanzanalyse" },
      { value: "~10 Min", label: "Autom. PDF-Zustellung" },
      { value: "EU-MwSt.", label: "Paddle B2B-Rechnung" },
    ],
    sampleLinkLabel: "Muster-PDF ansehen (Volvo Group Slovakia)",
    sampleNote: "Über diese Seite bestellte Berichte werden auf Deutsch erstellt.",
    formTitle: "Firmenauskunft Slowakei bestellen",
    formSubtitle: "Ohne Registrierung. Firmennamen oder 8-stellige IČO sowie geschäftliche E-Mail eingeben.",
    companyLabel: "Slowakischer Firmenname oder 8-stellige IČO",
    companyPlaceholder: "z. B. 35707442 oder Firmenname...",
    searchingLabel: "Durchsuche slowakisches Register...",
    noResultsHint: "Kein Treffer — geben Sie die exakte 8-stellige IČO direkt ein.",
    icoDetectedLabel: "8-stellige IČO erkannt",
    changeCompany: "Ändern",
    emailLabel: "Geschäftliche E-Mail (PDF-Zustellung & Rechnung)",
    emailPlaceholder: "name@firma.de",
    tierLabel: "Berichtspaket wählen",
    tiers: [
      {
        id: "intl1",
        name: "Standard-Bericht",
        price: "29 €",
        unit: "1 PDF-Bericht",
        shortDesc: "28 amtliche Register, 5-Jahres-Bilanzen & deutsches KI-Prüfurteil",
        features: [
          "Alle 28 amtlichen slowakischen Register (ORSR, ŽRSR, RPO, RPVS, USt.)",
          "Prüfung auf Steuer-, Sozial- und Krankenkassenschulden",
          "Zwangsvollstreckungen (CRPE) & Insolvenzregister",
          "5-Jahres-RÚZ-Bilanzanalyse, Altman Z-Score & Piotroski F-Score",
          "Management-Risikourteil auf Deutsch (PDF)",
        ],
      },
      {
        id: "intl_expert1",
        name: "Experten-Bericht",
        price: "49 €",
        unit: "1 PDF-Bericht",
        badge: "Empfohlen",
        shortDesc: "Forensische Tiefenprüfung, Eigentümernetzwerk & Prioritätsverarbeitung",
        features: [
          "Alle Inhalte des Standard-Berichts",
          "Forensische Bilanzprüfung & Manipulationsindikatoren (Beneish M-Score)",
          "Erweiterte Prüfung der Geschäftsführer & wirtschaftlich Berechtigten (UBO)",
          "Verknüpfte Problemfirmen & historische Warnsignale",
          "Priorisierte Erstellung, deutsches PDF & EU-MwSt.-Rechnung",
        ],
      },
      {
        id: "intl6",
        name: "6er-Paket Berichte",
        price: "149 €",
        unit: "24,83 € / Bericht",
        shortDesc: "Für Einkauf, Speditionen & Compliance-Teams mit laufender Lieferantenprüfung",
        features: [
          "6 vollständige deutsche PDF-Berichte (1. Bericht startet sofort)",
          "5 verbleibende Credits im Konto (unbegrenzt gültig)",
          "Voller Umfang aus 28 Registern & 5-Jahres-Finanzdaten je Firma",
          "Eine gebündelte Paddle EU-MwSt.-Rechnung",
        ],
      },
    ],
    multiCreditNote:
      "Ihr erster PDF-Bericht wird sofort für die gewählte IČO erstellt. Die übrigen 5 Credits bleiben auf Ihrem Konto gespeichert.",
    submitLabel: (price) => `PDF-Bericht bestellen — ${price}`,
    submittingLabel: "Weiterleitung zum sicheren Checkout...",
    trustFooter: "Einmalzahlung über Paddle · Kein Abo · EU-MwSt.- / Reverse-Charge-Rechnung inklusive",
    errors: {
      invalidIco: "Bitte wählen Sie eine slowakische Firma oder geben Sie eine gültige 8-stellige IČO ein.",
      invalidEmail: "Bitte geben Sie eine gültige geschäftliche E-Mail-Adresse ein.",
      generic: "Bestellung konnte nicht erstellt werden. Bitte prüfen Sie die IČO und versuchen Sie es erneut.",
    },
    comparisonTitle: "Warum B2B-Einkäufer Verifa statt klassischer Auskunfteien nutzen",
    comparisonSubtitle:
      "Internationale Wirtschaftsauskunfteien verlangen 40–100 €+ und benötigen 1–3 Werktage für knappe Registerauszüge. Verifa fragt slowakische Staatsregister direkt ab.",
    comparisonColVerifa: "Verifa.sk",
    comparisonColBrokers: "Infoproff / Experian / Auskunfteien",
    comparisonRows: [
      {
        feature: "Preis pro Auskunft",
        verifa: "29 € – 49 € (bzw. 24,83 € im 6er-Paket)",
        brokers: "40 € – 100 €+ pro Firma",
      },
      {
        feature: "Lieferzeit",
        verifa: "~10 Minuten (automatisiert, 24/7)",
        brokers: "1 – 3 Werktage",
      },
      {
        feature: "Amtliche slowakische Register",
        verifa: "28 amtliche Staatsregister (Live-Abfrage)",
        brokers: "Basis-Handelsregisterauszug (3–5 Quellen)",
      },
      {
        feature: "Steuer-, Sozial- & Krankenkassenschulden",
        verifa: "Inklusive (FS SR, Soc. poisťovňa, VšZP, Dôvera, Union)",
        brokers: "Oft nicht enthalten oder Aufpreis",
      },
      {
        feature: "Exekutionen & Insolvenzen",
        verifa: "Aktuelle CRPE-Exekutionen & Insolvenzregister",
        brokers: "Zeitverzögert oder unvollständig",
      },
      {
        feature: "5-Jahres-RÚZ-Bilanzen",
        verifa: "Volle GuV, Bilanz, Altman Z & Piotroski F",
        brokers: "Nur Eckdaten oder kostenpflichtiges Upgrade",
      },
      {
        feature: "Sprache & Risikourteil",
        verifa: "Klares deutsches PDF + KI-Prüfurteil",
        brokers: "Slowakischer Rohauszug oder Maschinenübersetzung",
      },
      {
        feature: "Vertrag / Onboarding",
        verifa: "Keiner — Sofort-Checkout + Paddle-Rechnung",
        brokers: "Kontoeröffnung oder Jahresvertrag",
      },
    ],
    insideTitle: "Was jeder PDF-Bericht enthält",
    insideSubtitle:
      "Konzipiert für Einkaufsleiter, CFOs, Speditionen und Rechtsabteilungen bei der Prüfung slowakischer Geschäftspartner.",
    insideCards: [
      {
        title: "28 amtliche slowakische Register",
        items: [
          "Handelsregister (ORSR) & Gewerberegister (ŽRSR)",
          "Register juristischer Personen (RPO) & UBO-Register (RPVS)",
          "USt.-/DPH-Status & Liste auffälliger Steuerpflichtiger",
        ],
      },
      {
        title: "Steuer- & Sozialversicherungsschulden",
        items: [
          "Steuerrückstände bei der Finanzverwaltung (Finančná správa SR)",
          "Schuldnerliste der Sozialversicherung (Sociálna poisťovňa)",
          "Alle 3 slowakischen Krankenkassen: VšZP, Dôvera, Union",
        ],
      },
      {
        title: "Exekutionen & Insolvenzverfahren",
        items: [
          "Zentrales Exekutionsregister (CRPE) — laufende Verfahren",
          "Insolvenz- und Restrukturierungsregister (RÚ)",
          "Liquidation, Amtslöschung & Handelsblatt-Meldungen",
        ],
      },
      {
        title: "5-Jahres-RÚZ-Bilanzanalyse",
        items: [
          "Umsatz, Jahresüberschuss, Eigenkapital & Verschuldung",
          "Liquidität, Verschuldungsgrad, ROA/ROE & Working Capital",
          "Altman Z-Score, Piotroski F-Score & Krisenindikatoren",
        ],
      },
      {
        title: "Geschäftsführer, Gesellschafter & Historie",
        items: [
          "Vertretungsberechtigte, Zeichnungsregeln & Eigentümerstruktur",
          "Historische Sitz-, Eigentümer- und Managementwechsel",
          "Verflechtungen mit insolventen oder verschuldeten Firmen",
        ],
      },
      {
        title: "Prüfurteil auf Deutsch",
        items: [
          "Verifa Risk Score (0–100) & eindeutige Risikoeinstufung",
          "Kompakte Zusammenfassung aller Warnsignale auf Deutsch",
          "Klare Handlungsempfehlung vor Zahlung oder Vertragsschluss",
        ],
      },
    ],
    pricingTitle: "Transparente Einmalpreise",
    pricingSubtitle: "Kein laufendes Abo. Sofortige EU-MwSt.-Rechnung durch Paddle direkt beim Checkout.",
    pricingSelectBtn: "Auswählen & bestellen",
    faqTitle: "Häufig gestellte Fragen",
    faqs: [
      {
        q: "Was ist die IČO und wo finde ich sie?",
        a: "Die IČO (Identifikačné číslo organizácie) ist die 8-stellige slowakische Firmennummer, die auf jeder slowakischen Rechnung, jedem Vertrag und im Impressum steht. Falls Sie die IČO nicht zur Hand haben, geben Sie einfach den Firmennamen oben in das Suchfeld ein.",
      },
      {
        q: "Wie schnell erhalte ich die Firmenauskunft als PDF?",
        a: "Direkt nach Zahlungsbestätigung fragt unser System automatisiert alle 28 slowakischen Register sowie die RÚZ-Jahresabschlüsse ab. Das fertige PDF erhalten Sie innerhalb von 10–15 Minuten per E-Mail.",
      },
      {
        q: "Erhalte ich eine ordnungsgemäße EU-B2B-Rechnung?",
        a: "Ja. Die Zahlungsabwicklung erfolgt über Paddle (Merchant of Record). Im Checkout können Sie Ihren Firmennamen und Ihre USt-IdNr. (UID) angeben und erhalten eine konforme Rechnung (inkl. Reverse-Charge, sofern anwendbar).",
      },
      {
        q: "In welcher Sprache wird der Bericht geliefert?",
        a: "Alle über diese Seite bestellten Berichte werden vollständig auf Deutsch erstellt — inklusive Risikourteil, Kennzahlen und Erläuterungen. Amtliche slowakische Kennungen (IČO, DIČ, ORSR) bleiben zur rechtlichen Nachvollziehbarkeit erhalten.",
      },
      {
        q: "Woher stammen die Daten?",
        a: "Alle Angaben werden direkt aus amtlichen slowakischen Staatsregistern und offiziellen Bilanzarchiven bezogen (ORSR, RÚZ, Finančná správa SR, Sociálna poisťovňa, VšZP, Dôvera, Union, CRPE, RPVS, Obchodný vestník).",
      },
      {
        q: "Was gilt bei neu gegründeten Firmen ohne vorliegende Bilanzen?",
        a: "Sie erhalten dennoch alle 28 Live-Registerabfragen, Eigentümer- und Geschäftsführerdaten, USt.-Status, Schuldner- und Exekutionsprüfungen sowie ein Risikourteil mit Hinweis auf die fehlende Bilanzhistorie.",
      },
    ],
    bottomCtaTitle: "Slowakischen Geschäftspartner jetzt prüfen?",
    bottomCtaSubtitle: "Amtliche 28-Register-Firmenauskunft auf Deutsch als PDF in ~10 Minuten.",
    bottomCtaBtn: "Firmenprüfung starten",
  },
};

export function CrossBorderLanding({ lang }: { lang: IntlLang }) {
  const t = COPY[lang];
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<SearchResult | null>(null);
  const [ico, setIco] = useState("");
  const [email, setEmail] = useState("");
  const [planId, setPlanId] = useState<IntlPlanId>("intl1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Fire landing page view once on mount
  useEffect(() => {
    trackIntlEvent("intl_landing_view", {
      lang,
      path: typeof window !== "undefined" ? window.location.pathname : "",
    });
  }, [lang]);

  // Close search dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Debounced company search
  useEffect(() => {
    if (selectedCompany) return;
    const trimmed = query.trim();
    const digitsOnly = trimmed.replace(/\s+/g, "");

    if (/^\d{8}$/.test(digitsOnly)) {
      setIco(digitsOnly);
    } else {
      setIco("");
    }

    if (trimmed.length < 3) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/companies/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const list: SearchResult[] = Array.isArray(data?.results) ? data.results : [];
          setResults(list);
          setDropdownOpen(true);
        }
      } catch {
        // Ignore abort / network errors during typing
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedCompany]);

  const activeTier = t.tiers.find((tier) => tier.id === planId) || t.tiers[0];

  const handleSelectCompany = (item: SearchResult) => {
    setSelectedCompany(item);
    setIco(item.ico);
    setQuery(item.name);
    setDropdownOpen(false);
    setError("");
  };

  const handleClearCompany = () => {
    setSelectedCompany(null);
    setIco("");
    setQuery("");
    setResults([]);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const handleTierSelect = (id: IntlPlanId, source: "hero_form" | "pricing_section") => {
    setPlanId(id);
    trackIntlEvent("intl_cta_click", {
      lang,
      planId: id,
      source,
      ...(ico ? { ico } : {}),
    });
    if (source === "pricing_section") {
      const formEl = document.getElementById("order-form");
      if (formEl) {
        formEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setTimeout(() => searchInputRef.current?.focus(), 350);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const resolvedIco = (ico || query.replace(/\s+/g, "")).trim();
    if (!/^\d{8}$/.test(resolvedIco)) {
      setError(t.errors.invalidIco);
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t.errors.invalidEmail);
      return;
    }

    setSubmitting(true);
    trackIntlEvent("intl_checkout_started", {
      lang,
      planId,
      ico: resolvedIco,
    });

    try {
      const res = await fetch("/api/billing/guest-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ico: resolvedIco,
          email: cleanEmail,
          planId,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        router.push(data.url);
      } else {
        setError(data?.error || t.errors.generic);
        setSubmitting(false);
      }
    } catch {
      setError(t.errors.generic);
      setSubmitting(false);
    }
  };

  return (
    <div style={{ background: "var(--bg)", color: "var(--text)" }}>
      {/* ─── HERO + INSTANT ORDER FORM ─── */}
      <section
        className="border-b"
        style={{
          borderColor: "var(--border)",
          background:
            "radial-gradient(1200px 500px at 15% 0%, var(--accent-light), transparent 65%)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14 sm:pt-12 sm:pb-20">
          {/* Top bar: eyebrow + EN/DE switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <span
              className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 rounded-full"
              style={{
                background: "var(--accent-light)",
                color: "var(--accent)",
                border: "1px solid var(--accent-border)",
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: "var(--accent)" }}
                aria-hidden="true"
              />
              {t.eyebrow}
            </span>

            <Link
              href={t.altLangHref}
              className="text-xs font-medium px-3 py-1 rounded-lg transition-colors hover:opacity-80"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                color: "var(--text-secondary)",
              }}
            >
              {t.altLangLabel}
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left column: Headline, value prop, trust strip, sample PDF */}
            <div className="lg:col-span-7 space-y-6">
              <h1
                className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight leading-tight"
                style={{ color: "var(--text)" }}
              >
                {t.h1}
              </h1>

              <p
                className="text-sm sm:text-base leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {t.subtitle}
              </p>

              {/* 4 crisp B2B metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {t.trustMetrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl p-3.5"
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div
                      className="text-lg font-bold tracking-tight"
                      style={{ color: "var(--accent)" }}
                    >
                      {m.value}
                    </div>
                    <div
                      className="text-xs mt-0.5 leading-snug"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Sample PDF link */}
              <div
                className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                }}
              >
                <div>
                  <a
                    href={SAMPLE_PDF_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
                    style={{ color: "var(--accent)" }}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                    </svg>
                    {t.sampleLinkLabel}
                  </a>
                  <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                    {t.sampleNote}
                  </p>
                </div>
                <a
                  href={SAMPLE_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold px-3 py-2 rounded-lg text-center shrink-0 transition-opacity hover:opacity-85"
                  style={{
                    background: "var(--accent-light)",
                    color: "var(--accent)",
                    border: "1px solid var(--accent-border)",
                  }}
                >
                  PDF ↗
                </a>
              </div>
            </div>

            {/* Right column: Instant Order Form */}
            <div
              id="order-form"
              className="lg:col-span-5 rounded-2xl p-5 sm:p-6 shadow-sm"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <h2
                className="text-lg font-bold tracking-tight"
                style={{ color: "var(--text)" }}
              >
                {t.formTitle}
              </h2>
              <p className="text-xs mt-1 mb-4" style={{ color: "var(--text-secondary)" }}>
                {t.formSubtitle}
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Company search or 8-digit IČO */}
                <div ref={searchBoxRef} className="relative">
                  <label
                    htmlFor="intl-company-search"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: "var(--text)" }}
                  >
                    {t.companyLabel}
                  </label>

                  {selectedCompany ? (
                    <div
                      className="rounded-lg px-3 py-2.5 flex items-center justify-between gap-2"
                      style={{
                        background: "var(--accent-light)",
                        border: "1px solid var(--accent-border)",
                      }}
                    >
                      <div className="min-w-0">
                        <div
                          className="text-sm font-semibold truncate"
                          style={{ color: "var(--text)" }}
                        >
                          {selectedCompany.name}
                        </div>
                        <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                          IČO {selectedCompany.ico}
                          {selectedCompany.city ? ` · ${selectedCompany.city}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearCompany}
                        className="text-xs font-semibold px-2.5 py-1 rounded-md shrink-0"
                        style={{
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {t.changeCompany}
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        ref={searchInputRef}
                        id="intl-company-search"
                        type="text"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setError("");
                        }}
                        onFocus={() => {
                          if (results.length > 0) setDropdownOpen(true);
                        }}
                        placeholder={t.companyPlaceholder}
                        autoComplete="off"
                        required
                        className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                        style={{
                          background: "var(--bg)",
                          border: `1px solid ${ico ? "var(--accent)" : "var(--border)"}`,
                          color: "var(--text)",
                        }}
                      />

                      {ico && !dropdownOpen && (
                        <p
                          className="text-xs mt-1 font-medium"
                          style={{ color: "var(--accent)" }}
                        >
                          ✓ {t.icoDetectedLabel}: {ico}
                        </p>
                      )}

                      {searching && (
                        <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                          {t.searchingLabel}
                        </p>
                      )}

                      {dropdownOpen && (
                        <div
                          className="absolute left-0 right-0 mt-1 rounded-xl shadow-lg overflow-hidden z-30 max-h-64 overflow-y-auto"
                          style={{
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                          }}
                        >
                          {results.length > 0 ? (
                            results.map((item) => {
                              const rev = formatRevenue(item.latestRevenue, lang);
                              return (
                                <button
                                  key={item.ico}
                                  type="button"
                                  onClick={() => handleSelectCompany(item)}
                                  className="w-full text-left px-3 py-2.5 border-b last:border-b-0 transition-colors hover:opacity-90"
                                  style={{
                                    borderColor: "var(--border)",
                                    background: "var(--surface)",
                                  }}
                                >
                                  <div
                                    className="text-sm font-medium truncate"
                                    style={{ color: "var(--text)" }}
                                  >
                                    {item.name}
                                  </div>
                                  <div
                                    className="text-xs flex items-center justify-between gap-2 mt-0.5"
                                    style={{ color: "var(--text-muted)" }}
                                  >
                                    <span>
                                      IČO {item.ico}
                                      {item.city ? ` · ${item.city}` : ""}
                                    </span>
                                    {rev && (
                                      <span className="shrink-0">
                                        {rev}
                                        {item.latestYear ? ` (${item.latestYear})` : ""}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          ) : (
                            <div
                              className="px-3 py-2.5 text-xs"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {t.noResultsHint}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="intl-email"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: "var(--text)" }}
                  >
                    {t.emailLabel}
                  </label>
                  <input
                    id="intl-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError("");
                    }}
                    placeholder={t.emailPlaceholder}
                    required
                    className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                    style={{
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      color: "var(--text)",
                    }}
                  />
                </div>

                {/* Tier Picker */}
                <div>
                  <span
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: "var(--text)" }}
                  >
                    {t.tierLabel}
                  </span>
                  <div className="space-y-2">
                    {t.tiers.map((tier) => {
                      const active = planId === tier.id;
                      return (
                        <label
                          key={tier.id}
                          className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 cursor-pointer transition-colors"
                          style={{
                            background: active ? "var(--accent-light)" : "var(--bg)",
                            border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                          }}
                        >
                          <input
                            type="radio"
                            name="intl-plan"
                            value={tier.id}
                            checked={active}
                            onChange={() => handleTierSelect(tier.id, "hero_form")}
                            className="mt-1 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="text-sm font-semibold"
                                style={{ color: "var(--text)" }}
                              >
                                {tier.name}
                              </span>
                              {tier.badge && (
                                <span
                                  className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded"
                                  style={{
                                    background: "var(--accent)",
                                    color: "var(--accent-button-text)",
                                  }}
                                >
                                  {tier.badge}
                                </span>
                              )}
                            </div>
                            <p
                              className="text-xs mt-0.5 leading-snug"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {tier.shortDesc}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className="text-sm font-bold"
                              style={{ color: "var(--text)" }}
                            >
                              {tier.price}
                            </div>
                            <div
                              className="text-[11px]"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {tier.unit}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  {planId === "intl6" && (
                    <p
                      className="text-xs mt-2 leading-snug"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {t.multiCreditNote}
                    </p>
                  )}
                </div>

                {error && (
                  <p className="text-xs font-medium" style={{ color: "var(--danger)" }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-5 py-3 rounded-xl font-bold text-sm transition-all hover:opacity-95"
                  style={{
                    background: "var(--accent)",
                    color: "var(--accent-button-text)",
                    opacity: submitting ? 0.65 : 1,
                    cursor: submitting ? "not-allowed" : "pointer",
                  }}
                >
                  {submitting ? t.submittingLabel : t.submitLabel(activeTier.price)}
                </button>
              </form>

              <p
                className="text-[11px] mt-3 text-center leading-relaxed"
                style={{ color: "var(--text-muted)" }}
              >
                {t.trustFooter}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── COMPARISON VS CREDIT BROKERS ─── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text)" }}
          >
            {t.comparisonTitle}
          </h2>
          <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {t.comparisonSubtitle}
          </p>
        </div>

        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr
                  className="border-b"
                  style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                >
                  <th
                    className="py-3.5 px-4 font-semibold text-xs uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    &nbsp;
                  </th>
                  <th
                    className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider"
                    style={{ color: "var(--accent)" }}
                  >
                    {t.comparisonColVerifa}
                  </th>
                  <th
                    className="py-3.5 px-4 font-semibold text-xs uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {t.comparisonColBrokers}
                  </th>
                </tr>
              </thead>
              <tbody>
                {t.comparisonRows.map((row) => (
                  <tr
                    key={row.feature}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <td
                      className="py-3 px-4 font-medium align-top"
                      style={{ color: "var(--text)" }}
                    >
                      {row.feature}
                    </td>
                    <td
                      className="py-3 px-4 font-semibold align-top"
                      style={{ color: "var(--text)", background: "var(--accent-light)" }}
                    >
                      {row.verifa}
                    </td>
                    <td
                      className="py-3 px-4 align-top"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {row.brokers}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── WHAT'S INSIDE THE PDF ─── */}
      <section
        className="border-y"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <div className="max-w-2xl mb-8">
            <h2
              className="text-xl sm:text-2xl font-bold tracking-tight"
              style={{ color: "var(--text)" }}
            >
              {t.insideTitle}
            </h2>
            <p
              className="text-sm mt-2 leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {t.insideSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.insideCards.map((card) => (
              <div
                key={card.title}
                className="rounded-xl p-5"
                style={{
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                }}
              >
                <h3
                  className="text-sm font-bold mb-3"
                  style={{ color: "var(--text)" }}
                >
                  {card.title}
                </h3>
                <ul className="space-y-2">
                  {card.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="mt-0.5 shrink-0"
                        style={{ color: "var(--accent)" }}
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PRICING CARDS ─── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
        <div className="max-w-2xl mb-8">
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ color: "var(--text)" }}
          >
            {t.pricingTitle}
          </h2>
          <p className="text-sm mt-2" style={{ color: "var(--text-secondary)" }}>
            {t.pricingSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {t.tiers.map((tier) => {
            const highlighted = Boolean(tier.badge);
            return (
              <div
                key={tier.id}
                className="rounded-2xl p-6 flex flex-col justify-between"
                style={{
                  background: "var(--surface)",
                  border: `1px solid ${highlighted ? "var(--accent)" : "var(--border)"}`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-base font-bold" style={{ color: "var(--text)" }}>
                      {tier.name}
                    </h3>
                    {tier.badge && (
                      <span
                        className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full"
                        style={{
                          background: "var(--accent-light)",
                          color: "var(--accent)",
                          border: "1px solid var(--accent-border)",
                        }}
                      >
                        {tier.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-3xl font-black" style={{ color: "var(--text)" }}>
                      {tier.price}
                    </span>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {tier.unit}
                    </span>
                  </div>

                  <p
                    className="text-xs mb-5 leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {tier.shortDesc}
                  </p>

                  <ul className="space-y-2.5 mb-6">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs leading-snug"
                        style={{ color: "var(--text)" }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="mt-0.5 shrink-0"
                          style={{ color: "var(--accent)" }}
                          aria-hidden="true"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleTierSelect(tier.id, "pricing_section")}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-all hover:opacity-90"
                  style={
                    highlighted
                      ? {
                          background: "var(--accent)",
                          color: "var(--accent-button-text)",
                        }
                      : {
                          background: "var(--accent-light)",
                          color: "var(--accent)",
                          border: "1px solid var(--accent-border)",
                        }
                  }
                >
                  {t.pricingSelectBtn} ({tier.price})
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section
        className="border-t"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-16">
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight mb-6"
            style={{ color: "var(--text)" }}
          >
            {t.faqTitle}
          </h2>

          <dl className="space-y-3" itemScope itemType="https://schema.org/FAQPage">
            {t.faqs.map((faq) => (
              <div
                key={faq.q}
                className="rounded-xl p-4 sm:p-5"
                style={{
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                }}
                itemScope
                itemProp="mainEntity"
                itemType="https://schema.org/Question"
              >
                <dt
                  className="text-sm font-bold mb-1.5"
                  style={{ color: "var(--text)" }}
                  itemProp="name"
                >
                  {faq.q}
                </dt>
                <dd
                  className="text-xs sm:text-sm leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                  itemScope
                  itemProp="acceptedAnswer"
                  itemType="https://schema.org/Answer"
                >
                  <span itemProp="text">{faq.a}</span>
                </dd>
              </div>
            ))}
          </dl>

          {/* Bottom CTA */}
          <div
            className="mt-10 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              background: "var(--accent-light)",
              border: "1px solid var(--accent-border)",
            }}
          >
            <div>
              <h3 className="text-lg font-bold" style={{ color: "var(--text)" }}>
                {t.bottomCtaTitle}
              </h3>
              <p className="text-xs sm:text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
                {t.bottomCtaSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleTierSelect(planId, "pricing_section")}
              className="px-5 py-3 rounded-xl font-bold text-sm shrink-0 transition-opacity hover:opacity-90"
              style={{
                background: "var(--accent)",
                color: "var(--accent-button-text)",
              }}
            >
              {t.bottomCtaBtn}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
