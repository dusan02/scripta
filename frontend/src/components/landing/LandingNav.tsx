"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/Logo";
import { useT, useLang } from "@/components/LanguageProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useScrollLock, useScrolled, useHideOnScroll } from "@/components/useNav";
import { HamburgerButton, MobileMenuBackdrop } from "@/components/NavShared";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { localizePath, delocalizePath } from "@/lib/i18n";

const NAV_ITEMS = [
  { hash: "#obsah", key: "home.navFeatures" },
  { hash: "#ukazka", key: "nav.reporty" },
  { hash: "#registre", key: "home.navRegistries" },
  { hash: "#pricing", key: "home.navPricing" },
];

export default function LandingNav() {
  const t = useT();
  const { lang } = useLang();
  const pathname = usePathname();
  const { data: session } = useSession();
  const scrolled = useScrolled(20);
  const authBarVisible = useHideOnScroll(100);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useScrollLock(mobileMenuOpen);

  const isAuthenticated = !!session?.user?.id;

  // On the landing page, hash links scroll to sections.
  // On other pages, link to /landing sections with lang prefix.
  // Note: we use /landing (not /) because middleware redirects / to /dashboard
  // for authenticated users, which would break hash navigation.
  const { path: realPath } = delocalizePath(pathname);
  const isLanding = realPath === "/" || realPath === "/landing";
  const navHref = (hash: string) => {
    if (isLanding) return hash;
    return `${localizePath("/landing", lang)}${hash}`;
  };

  // Localized link helper
  const lhref = (path: string) => localizePath(path, lang);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "glass-nav" : "border-b border-transparent"
      }`}
      style={!scrolled ? { background: "var(--bg)" } : undefined}
    >
      {/* Top bar */}
      <div className="max-w-[1200px] mx-auto px-4 flex items-center justify-between h-16">
        {/* Left: Logo + desktop nav links */}
        <div className="flex items-center gap-6">
          <Link href={lhref("/")} className="flex items-center no-underline">
            <Logo size="sm" />
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-5">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.hash}
                href={navHref(item.hash)}
                className="text-sm font-medium leading-9 transition-colors hover:text-[var(--accent)]"
                style={{ color: "var(--text-secondary)" }}
              >
                {t(item.key)}
              </a>
            ))}
            <Link
              href={lhref("/screener")}
              className="text-sm font-medium leading-9 transition-colors hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)" }}
            >
              {t("nav.screener")}
            </Link>
          </div>
        </div>

        {/* Right: controls + auth buttons */}
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle size="md" />
            <LanguageSwitcher />
            {isAuthenticated ? (
              <Link
                href={lhref("/dashboard")}
                className="inline-flex items-center h-9 px-5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
              >
                {t("nav.overenie")}
              </Link>
            ) : (
              <>
                <Link
                  href={lhref("/register")}
                  className="inline-flex items-center h-9 px-4 rounded-lg text-sm font-medium border transition-all hover:opacity-80"
                  style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}
                >
                  {t("home.navRegister")}
                </Link>
                <Link
                  href={lhref("/login")}
                  className="inline-flex items-center h-9 px-5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                  style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
                >
                  {t("home.navLogin")}
                </Link>
              </>
            )}
          </div>

          {/* Mobile: theme + language + hamburger */}
          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle size="sm" />
            <LanguageSwitcher />
            <HamburgerButton
              open={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            />
          </div>
        </div>
      </div>

      {/* Mobile: Register + Login below top bar */}
      <div
        className="md:hidden max-w-[1200px] mx-auto px-4 flex gap-2 overflow-hidden transition-all duration-250"
        style={{
          opacity: authBarVisible ? 1 : 0,
          transform: authBarVisible ? "translateY(0)" : "translateY(-100%)",
          maxHeight: authBarVisible ? 60 : 0,
        }}
      >
        {isAuthenticated ? (
          <Link
            href={lhref("/dashboard")}
            className="flex-1 text-center text-sm font-semibold leading-10 h-10 rounded-lg transition-all hover:opacity-90"
            style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
          >
            {t("nav.overenie")}
          </Link>
        ) : (
          <>
            <Link
              href={lhref("/register")}
              className="flex-1 text-center text-sm font-semibold leading-10 h-10 rounded-lg border transition-all hover:opacity-80"
              style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}
            >
              {t("home.navRegister")}
            </Link>
            <Link
              href={lhref("/login")}
              className="flex-1 text-center text-sm font-semibold leading-10 h-10 rounded-lg transition-all hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
            >
              {t("home.navLogin")}
            </Link>
          </>
        )}
      </div>

      {/* Mobile dropdown menu */}
      <MobileMenuBackdrop open={mobileMenuOpen} onClick={() => setMobileMenuOpen(false)} />
      {mobileMenuOpen && (
        <div
          className="md:hidden relative z-50 px-4 pb-4 pt-2 flex flex-col rounded-b-lg shadow-lg slide-down"
          style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.hash}
              href={navHref(item.hash)}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center text-sm font-medium py-4 min-h-[48px] border-b transition-colors hover:text-[var(--accent)]"
              style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}
            >
              {t(item.key)}
            </a>
          ))}
          <Link
            href={lhref("/screener")}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center text-sm font-medium py-4 min-h-[48px] border-b transition-colors hover:text-[var(--accent)]"
            style={{ color: "var(--text-secondary)", borderColor: "var(--border)" }}
          >
            {t("nav.screener")}
          </Link>
          {isAuthenticated ? (
            <Link
              href={lhref("/dashboard")}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center text-sm font-bold py-4 min-h-[48px] rounded-lg mt-3 transition-all hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
            >
              {t("nav.overenie")}
            </Link>
          ) : (
            <Link
              href={lang === "en" || lang === "de" ? `/objednat?lang=${lang}&plan=intl1` : lhref("/objednat")}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center text-sm font-bold py-4 min-h-[48px] rounded-lg mt-3 transition-all hover:opacity-90"
              style={{ background: "var(--accent)", color: "var(--accent-button-text)" }}
            >
              {t("home.heroCtaRegister")}
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
