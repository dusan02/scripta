import type { Metadata } from "next";
import { CrossBorderLanding } from "@/components/cross-border-landing";

export const revalidate = 86400;

const SITE_URL = "https://verifa.sk";

export const metadata: Metadata = {
  title: { absolute: "Slovakia Company Check in 10 Minutes — Official Registries, Debts & PDF Risk Report | Verifa.sk" },
  description:
    "Verify any Slovak company before wiring money or signing a contract. 25 live official Slovak registries, tax/social/health debts, executions, 5-year RÚZ financials & English AI Auditor Verdict in one PDF for €6.90.",
  alternates: {
    canonical: `${SITE_URL}/en/slovakia-company-check`,
    languages: {
      en: `${SITE_URL}/en/slovakia-company-check`,
      de: `${SITE_URL}/de/firmenauskunft-slowakei`,
      "x-default": `${SITE_URL}/en/slovakia-company-check`,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: `${SITE_URL}/en/slovakia-company-check`,
    siteName: "Verifa.sk",
    title: "Verify Any Slovak Company in 10 Minutes — Official Risk Report (PDF)",
    description:
      "25 live Slovak state registries, tax & insurance debts, court executions, 5-year RÚZ financials and an English executive verdict. €6.90 one-time, no subscription required.",
    images: [{ url: `${SITE_URL}/og-verifa.png`, width: 1200, height: 630, alt: "Verifa.sk Slovakia Company Check" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Verify Any Slovak Company in 10 Minutes — Official Risk Report (PDF)",
    description:
      "25 live Slovak official registries, state debts, executions & 5-year RÚZ financial analysis in English PDF for €6.90.",
    images: [`${SITE_URL}/og-verifa.png`],
  },
};

export default function SlovakiaCompanyCheckPage() {
  return <CrossBorderLanding lang="en" />;
}
