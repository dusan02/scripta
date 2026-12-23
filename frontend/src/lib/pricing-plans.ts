export interface PricingPlan {
  id: string;
  nameKey: string;
  subtitleKey: string;
  reports: number;
  price: string;
  pricePerReport: string;
  isSubscription: boolean;
  featureKeys: string[];
  highlight: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "payg1",
    nameKey: "pricing.payg1",
    subtitleKey: "pricing.payg1Subtitle",
    reports: 1,
    price: "6,90",
    pricePerReport: "6,90",
    isSubscription: false,
    featureKeys: [
      "pricing.feat30Registre",
      "pricing.featAnalyzaFinancnychVykazov",
      "pricing.featRizikoveUpozornenia",
      "pricing.featInsolvencne",
      "pricing.featDphPravne",
      "pricing.featZaverneSkore",
      "pricing.featPdfReport",
      "pricing.featExportReportu",
    ],
    highlight: true,
  },
];

export const REPORT_INCLUDES_KEYS = [
  "pricing.inc30Registre",
  "pricing.incAiFinancna",
  "pricing.incAltman",
  "pricing.incBeneish",
  "pricing.incRizika",
  "pricing.incAiPosudok",
  "pricing.incFraudHeatmap",
  "pricing.incInsolvencie",
  "pricing.incInsolvencyScore",
  "pricing.incExekucie",
  "pricing.incDiskvalifikacie",
  "pricing.incZalozne",
  "pricing.incDph",
  "pricing.incStateLiabilities",
  "pricing.incMajetok",
  "pricing.incGoingConcern",
  "pricing.incCcc",
  "pricing.incLegalTimeline",
  "pricing.incAiOdporucania",
  "pricing.incPdfShare",
];
