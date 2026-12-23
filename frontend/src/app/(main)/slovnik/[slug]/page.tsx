import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { glossaryTerms, getGlossaryTerm } from "@/lib/glossary";
import { getLangFromHeaders, getHreflangAlternates, getOgLocale } from "@/lib/seo";
import { safeJsonLd } from "@/lib/seo/safe-json-ld";
import { GlossaryFeaturedFirms } from "@/components/glossary-featured-firms";
import { PublicCompanySearch } from "@/components/PublicCompanySearch";

export function generateStaticParams() {
  return glossaryTerms.map((term) => ({ slug: term.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const term = getGlossaryTerm(slug);
  if (!term) {
    return { title: "Pojem nenájdený" };
  }

  const h = await headers();
  const lang = getLangFromHeaders(h);
  const path = `/slovnik/${term.slug}`;

  const title = term.seoTitle || `${term.title} — čo to je a ako ho využiť | Verifa.sk`;

  return {
    title: { absolute: title },
    description: term.shortDescription,
    alternates: {
      canonical: `https://verifa.sk${path}`,
      languages: getHreflangAlternates(path),
    },
    openGraph: {
      title: `${title} | Verifa.sk`,
      description: term.shortDescription,
      type: "article",
      locale: getOgLocale(lang),
    },
  };
}

/** Render inline markdown: **bold** and [text](url) links. */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, j) => {
    const key = `${keyPrefix}-${j}`;
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key} style={{ color: "var(--text)" }}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <Link key={key} href={linkMatch[2]} style={{ color: "var(--accent)", fontWeight: 600 }}>
          {linkMatch[1]}
        </Link>
      );
    }
    return part;
  });
}

function renderMarkdown(md: string): React.ReactNode {
  const lines = md.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${elements.length}`} style={{ margin: "0 0 16px 0", paddingLeft: 24, display: "flex", flexDirection: "column", gap: 8 }}>
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("## ")) {
      flushList();
      elements.push(
        <h2 key={`h2-${i}`} style={{ fontSize: 22, fontWeight: 700, marginTop: 32, marginBottom: 12 }}>
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("- **")) {
      const boldEnd = line.indexOf("**", 4);
      const boldText = line.slice(4, boldEnd);
      const restText = line.slice(boldEnd + 2);
      listItems.push(
        <li key={`li-${i}`} style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.7 }}>
          <strong style={{ color: "var(--text)" }}>{boldText}</strong>
          {renderInline(restText, `rest-${i}`)}
        </li>
      );
    } else if (line.startsWith("- ")) {
      listItems.push(
        <li key={`li-${i}`} style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.7 }}>
          {renderInline(line.slice(2), `li-${i}`)}
        </li>
      );
    } else if (line.trim() === "") {
      flushList();
    } else {
      flushList();
      elements.push(
        <p key={`p-${i}`} style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.7, marginBottom: 16 }}>
          {renderInline(line, `p-${i}`)}
        </p>
      );
    }
  }
  flushList();
  return elements;
}

export default function GlossaryTermPage({ params }: { params: { slug: string } }) {
  const term = getGlossaryTerm(params.slug);
  if (!term) notFound();

  const related = glossaryTerms.filter((t) => t.slug !== term.slug).slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: term.title,
        description: term.shortDescription,
        url: `https://verifa.sk/slovnik/${term.slug}`,
        author: { "@type": "Organization", name: "Verifa.sk", url: "https://verifa.sk" },
        publisher: { "@type": "Organization", name: "Verifa.sk", url: "https://verifa.sk" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Verifa.sk", item: "https://verifa.sk" },
          { "@type": "ListItem", position: 2, name: "Slovník", item: "https://verifa.sk/slovnik" },
          { "@type": "ListItem", position: 3, name: term.title, item: `https://verifa.sk/slovnik/${term.slug}` },
        ],
      },
    ],
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <div className="content-page" style={{ maxWidth: 800, margin: "0 auto", padding: "120px 24px 80px" }}>
        <Link
          href="/slovnik"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, color: "var(--text-muted)", textDecoration: "none", marginBottom: 24 }}
        >
          ← Slovník pojmov
        </Link>

        <span style={{ display: "inline-block", fontSize: 12, fontWeight: 600, color: "var(--accent)", background: "var(--accent-light)", border: "1px solid var(--accent-border)", padding: "4px 12px", borderRadius: 999, marginBottom: 16 }}>
          {term.category}
        </span>

        <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 16 }}>
          {term.title}
        </h1>

        <p style={{ fontSize: 17, color: "var(--text-secondary)", lineHeight: 1.6, marginBottom: 24 }}>
          {term.shortDescription}
        </p>

        {/* Instant company search box — turns /slovnik/orsr (45k Google impressions)
            into an interactive ORSR/RÚZ lookup tool right above the fold */}
        <div
          style={{
            padding: "20px",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 16,
            marginBottom: 36,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", marginBottom: 10 }}>
            Vyhľadávanie firmy v ORSR a finančných registroch (518 000+ subjektov):
          </div>
          <PublicCompanySearch variant="hero" />
        </div>

        <div style={{ marginBottom: 48 }}>
          {renderMarkdown(term.fullDescription)}
        </div>

        <div style={{ padding: "32px 24px", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, textAlign: "center", marginBottom: 48 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>Overte firmu v reporte</h3>
          <p style={{ fontSize: 15, color: "var(--text-secondary)", marginBottom: 24, maxWidth: 500, margin: "0 auto 24px" }}>
            Vygenerujte Business Risk Report a získajte {term.title} pre vašu cieľovú firmu.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/objednat"
              style={{
                display: "inline-block",
                background: "var(--accent)",
                color: "var(--accent-button-text)",
                padding: "14px 32px",
                borderRadius: 12,
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 15,
              }}
            >
              Objednať report — 6,90 € →
            </Link>
            <Link
              href="/screener"
              style={{
                display: "inline-block",
                background: "transparent",
                color: "var(--text)",
                padding: "14px 32px",
                borderRadius: 12,
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 15,
                border: "1px solid var(--border)",
              }}
            >
              Vyhľadať firmu
            </Link>
          </div>
        </div>

        {/* Internal linking: top firms by revenue — helps Google discover company pages */}
        <GlossaryFeaturedFirms />

        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Súvisiace pojmy</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/slovnik/${r.slug}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  padding: "14px 20px",
                  textDecoration: "none",
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{r.title}</span>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>→</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
