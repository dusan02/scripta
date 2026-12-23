import Link from "next/link";
import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { buildCompanyUrl } from "@/lib/slug";
import { getLangFromHeaders } from "@/lib/seo";
import { localizePath, type Lang } from "@/lib/i18n";

const FEATURED_COPY: Record<Lang, { title: string; subtitle: string }> = {
  sk: {
    title: "Najväčšie slovenské firmy",
    subtitle: "Preverte finančné údaje a rizikové signály týchto firiem v ich verejných profiloch na Verifa.sk.",
  },
  cz: {
    title: "Největší slovenské firmy",
    subtitle: "Prověřte finanční údaje a rizikové signály těchto firem v jejich veřejných profilech na Verifa.sk.",
  },
  de: {
    title: "Größte slowakische Unternehmen",
    subtitle: "Prüfen Sie Finanzdaten und Risikosignale dieser Unternehmen in ihren öffentlichen Profilen auf Verifa.sk.",
  },
  en: {
    title: "Largest Slovak companies",
    subtitle: "Check financial data and risk signals of these companies in their public profiles on Verifa.sk.",
  },
  hu: {
    title: "Legnagyobb szlovák vállalatok",
    subtitle: "Tekintse meg e vállalatok pénzügyi adatait és kockázati jeleit nyilvános profiljukban a Verifa.sk oldalon.",
  },
  pl: {
    title: "Największe słowackie firmy",
    subtitle: "Sprawdź dane finansowe i sygnały ryzyka tych spółek w ich publicznych profilach na Verifa.sk.",
  },
};

const getCachedFeaturedFirms = unstable_cache(
  async (limit: number) => {
    const rows = await prisma.company.findMany({
      where: {
        fsCount: { gte: 2 },
        latestRevenue: { not: null },
      },
      select: {
        ico: true,
        name: true,
        city: true,
        latestRevenue: true,
      },
      orderBy: { latestRevenue: "desc" },
      take: limit,
    });
    return rows.map((r) => ({
      ico: r.ico,
      name: r.name,
      city: r.city,
      latestRevenue: r.latestRevenue ? r.latestRevenue.toString() : null,
    }));
  },
  ["glossary-featured-firms"],
  { revalidate: 3600 }
);

/**
 * Featured firms section for glossary pages — internal linking from
 * high-traffic glossary pages (e.g. /slovnik/orsr with 16k impressions)
 * to top company pages, helping Google discover them via internal links.
 *
 * Fetches the largest companies by revenue from the DB (cached 1h).
 */
export async function GlossaryFeaturedFirms({ limit = 12, lang: propLang }: { limit?: number; lang?: Lang }) {
  let firms: Array<{ ico: string; name: string | null; city: string | null; latestRevenue: string | null }> = [];
  try {
    firms = await getCachedFeaturedFirms(limit);
  } catch {
    return null;
  }

  if (firms.length === 0) return null;

  let lang: Lang = propLang || "sk";
  if (!propLang) {
    try {
      const h = await headers();
      lang = getLangFromHeaders(h);
    } catch {
      // fallback to sk
    }
  }

  const { title, subtitle } = FEATURED_COPY[lang] ?? FEATURED_COPY.sk;

  return (
    <div style={{ marginTop: 48, marginBottom: 48 }}>
      <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>
        {title}
      </h3>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 20, lineHeight: 1.6 }}>
        {subtitle}
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 12 }}>
        {firms.map((f) => (
          <Link
            key={f.ico}
            href={localizePath(buildCompanyUrl(f.ico, f.name), lang as any)}
            style={{
              display: "block",
              padding: "14px 18px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              textDecoration: "none",
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {f.name || `IČO ${f.ico}`}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
              {f.city ? `${f.city} · ` : ""}IČO {f.ico}
              {f.latestRevenue && ` · ${formatRevenue(f.latestRevenue)}`}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function formatRevenue(rev: string): string {
  const n = parseFloat(rev);
  if (isNaN(n)) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M €`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k €`;
  return `${n.toFixed(0)} €`;
}

