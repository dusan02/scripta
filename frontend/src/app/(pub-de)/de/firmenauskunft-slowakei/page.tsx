import type { Metadata } from "next";
import { CrossBorderLanding } from "@/components/cross-border-landing";

export const revalidate = 86400;

const SITE_URL = "https://verifa.sk";

export const metadata: Metadata = {
  title: { absolute: "Firmenauskunft Slowakei in 10 Minuten — Handelsregister, Schulden & Bilanzanalyse (PDF) | Verifa.sk" },
  description:
    "Prüfen Sie slowakische Unternehmen vor Vorauszahlung oder Vertragsabschluss. 25 amtliche slowakische Register, Steuerschulden, Exekutionen, 5-Jahres-RÚZ-Bilanzen & deutsches Prüfurteil als PDF für 6,90 €.",
  alternates: {
    canonical: `${SITE_URL}/de/firmenauskunft-slowakei`,
    languages: {
      de: `${SITE_URL}/de/firmenauskunft-slowakei`,
      en: `${SITE_URL}/en/slovakia-company-check`,
      "x-default": `${SITE_URL}/en/slovakia-company-check`,
    },
  },
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: `${SITE_URL}/de/firmenauskunft-slowakei`,
    siteName: "Verifa.sk",
    title: "Firmenauskunft Slowakei in 10 Minuten — Handelsregister, Schulden & Bilanzanalyse (PDF)",
    description:
      "25 amtliche slowakische Register, Steuer- & Sozialschulden, Exekutionen, 5-Jahres-RÚZ-Bilanzen und deutsches Risikourteil. 6,90 € einmalig, ohne Abo.",
    images: [{ url: `${SITE_URL}/og-verifa.png`, width: 1200, height: 630, alt: "Verifa.sk Firmenauskunft Slowakei" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Firmenauskunft Slowakei in 10 Minuten — Amtlicher Risikobericht (PDF)",
    description:
      "25 amtliche slowakische Register, Steuerschulden, Exekutionen & 5-Jahres-Bilanzanalyse auf Deutsch als PDF für 6,90 €.",
    images: [`${SITE_URL}/og-verifa.png`],
  },
};

export default function FirmenauskunftSlowakeiPage() {
  return <CrossBorderLanding lang="de" />;
}
