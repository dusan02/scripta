"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/LanguageProvider";

interface ExperimentEventMetric {
  total: number;
  uniqueIps: number;
}

interface WaitlistLead {
  id: string;
  email: string;
  companyIco: string | null;
  hasDebt: boolean | null;
  createdAt: string;
}

interface ExperimentsData {
  last7d: Record<string, ExperimentEventMetric>;
  last30d: Record<string, ExperimentEventMetric>;
  waitlistRecent: WaitlistLead[];
}

interface Stats {
  overview: {
    totalUsers: number;
    totalReports: number;
    reportsLast30d: number;
    reportsLast7d: number;
    reportsToday: number;
  };
  dailyData: { date: string; count: number }[];
  usersPerDay: { date: string; count: number }[];
  topRegisters: { source: string; count: number }[];
  statusBreakdown: { status: string; count: number }[];
  sourceBreakdown: Record<string, Record<string, number>>;
  targetTypeBreakdown: { targetType: string; count: number }[];
  hourlyDistribution: { hour: number; count: number }[];
  experiments?: ExperimentsData;
}

const TRACK_B_EVENTS: Array<{ key: string; label: string }> = [
  { key: "live_check_click", label: "live_check_click (Spustenie free 7-reg.)" },
  { key: "quick_check_390_click", label: "quick_check_390_click (Klik 3,90 €)" },
  { key: "quick_check_390_waitlist", label: "quick_check_390_waitlist (Waitlist e-mail)" },
  { key: "quick_check_390_upsell_14_click", label: "quick_check_390_upsell_14_click (Upsell 14 €)" },
  { key: "report_cta_click", label: "report_cta_click (CTA 14 € report)" },
];

const TRACK_A_EVENTS: Array<{ key: string; label: string }> = [
  { key: "intl_landing_view", label: "intl_landing_view (EN/DE landing)" },
  { key: "intl_cta_click", label: "intl_cta_click (EN/DE CTA klik)" },
  { key: "intl_checkout_started", label: "intl_checkout_started (EN/DE checkout)" },
];

export default function AdminStatsPage() {
  return <AdminStatsContent />;
}

function AdminStatsContent() {
  const t = useT();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to load stats");
        }
        return res.json();
      })
      .then((data) => setStats(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-muted-foreground">{t("admin.nacitavam")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  if (!stats) return null;

  const maxDaily = Math.max(...stats.dailyData.map((d) => d.count), 1);
  const maxUsers = Math.max(...stats.usersPerDay.map((d) => d.count), 1);
  const maxHourly = Math.max(...stats.hourlyDistribution.map((d) => d.count), 1);
  const maxReg = Math.max(...stats.topRegisters.map((d) => d.count), 1);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold">{t("admin.statistiky")}</h1>

      {/* ── Overview cards ──────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label={t("admin.userovCelkom")} value={stats.overview.totalUsers} />
        <StatCard label={t("admin.reportovCelkom")} value={stats.overview.totalReports} />
        <StatCard label={t("admin.reportov30dni")} value={stats.overview.reportsLast30d} />
        <StatCard label={t("admin.reportov7dni")} value={stats.overview.reportsLast7d} />
        <StatCard label={t("admin.dnes")} value={stats.overview.reportsToday} />
      </div>

      {/* ── 7-dňové monetizačné experimenty (Track A + Track B) ── */}
      {stats.experiments && <ExperimentsSection experiments={stats.experiments} />}

      {/* ── Reports per day ─────────────────────────── */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t("admin.reportyZaDen")}</h2>
        <div className="flex items-end gap-1 h-40 bg-muted/30 rounded-lg p-3">
          {stats.dailyData.length === 0 ? (
            <p className="text-sm text-muted-foreground m-auto">{t("admin.ziadneData")}</p>
          ) : (
            stats.dailyData.map((d) => (
              <div
                key={d.date}
                className="flex-1 bg-blue-500/70 rounded-t hover:bg-blue-500 transition-colors"
                style={{ height: `${(d.count / maxDaily) * 100}%` }}
                title={`${d.date}: ${d.count}`}
              />
            ))
          )}
        </div>
        {stats.dailyData.length > 0 && (
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>{stats.dailyData[0]?.date}</span>
            <span>{stats.dailyData[stats.dailyData.length - 1]?.date}</span>
          </div>
        )}
      </section>

      {/* ── Active users per day ────────────────────── */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t("admin.aktivniUseri")}</h2>
        <div className="flex items-end gap-1 h-32 bg-muted/30 rounded-lg p-3">
          {stats.usersPerDay.length === 0 ? (
            <p className="text-sm text-muted-foreground m-auto">{t("admin.ziadneData")}</p>
          ) : (
            stats.usersPerDay.map((d) => (
              <div
                key={d.date}
                className="flex-1 bg-green-500/70 rounded-t hover:bg-green-500 transition-colors"
                style={{ height: `${(d.count / maxUsers) * 100}%` }}
                title={`${d.date}: ${d.count}`}
              />
            ))
          )}
        </div>
      </section>

      {/* ── Top registers ───────────────────────────── */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t("admin.najvyhladavanejsie")}</h2>
        <div className="space-y-2">
          {stats.topRegisters.map((r) => (
            <div key={r.source} className="flex items-center gap-3">
              <span className="text-sm w-48 truncate">{r.source}</span>
              <div className="flex-1 bg-muted/30 rounded h-6 overflow-hidden">
                <div
                  className="bg-purple-500/70 h-full rounded transition-all"
                  style={{ width: `${(r.count / maxReg) * 100}%` }}
                />
              </div>
              <span className="text-sm font-mono w-12 text-right">{r.count}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Hourly distribution ─────────────────────── */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t("admin.rozlozenieDna")}</h2>
        <div className="flex items-end gap-1 h-32 bg-muted/30 rounded-lg p-3">
          {stats.hourlyDistribution.map((d) => (
            <div
              key={d.hour}
              className="flex-1 bg-orange-500/70 rounded-t hover:bg-orange-500 transition-colors"
              style={{ height: `${(d.count / maxHourly) * 100}%` }}
              title={`${d.hour}:00 — ${d.count}`}
            />
          ))}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>0:00</span>
          <span>6:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>23:00</span>
        </div>
      </section>

      {/* ── Status + target type ────────────────────── */}
      <div className="grid sm:grid-cols-2 gap-6">
        <section>
          <h2 className="text-lg font-semibold mb-3">{t("admin.stavReportov")}</h2>
          <div className="space-y-2">
            {stats.statusBreakdown.map((s) => (
              <div key={s.status} className="flex justify-between text-sm">
                <span className={statusColor(s.status)}>{s.status}</span>
                <span className="font-mono">{s.count}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">{t("admin.typVyhladavania")}</h2>
          <div className="space-y-2">
            {stats.targetTypeBreakdown.map((tt) => (
              <div key={tt.targetType} className="flex justify-between text-sm">
                <span>{tt.targetType === "COMPANY" ? t("admin.firmaIco") : t("admin.osoba")}</span>
                <span className="font-mono">{tt.count}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ── Source success/failure table ────────────── */}
      <section>
        <h2 className="text-lg font-semibold mb-3">{t("admin.uspesnostScraperov")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 px-3">{t("admin.register")}</th>
                <th className="text-right py-2 px-3 text-green-600">SUCCESS</th>
                <th className="text-right py-2 px-3 text-red-500">FAILED</th>
                <th className="text-right py-2 px-3 text-yellow-600">UNAVAILABLE</th>
                <th className="text-right py-2 px-3">{t("admin.celkom")}</th>
                <th className="text-right py-2 px-3">{t("admin.uspesnost")}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(stats.sourceBreakdown)
                .sort(([, a], [, b]) => (b.SUCCESS || 0) + (b.FAILED || 0) - ((a.SUCCESS || 0) + (a.FAILED || 0)))
                .map(([source, counts]) => {
                  const total = Object.values(counts).reduce((s, n) => s + n, 0);
                  const success = counts.SUCCESS || 0;
                  const failed = counts.FAILED || 0;
                  const unavail = counts.UNAVAILABLE || 0;
                  const rate = total > 0 ? ((success / total) * 100).toFixed(0) : "—";
                  return (
                    <tr key={source} className="border-b border-muted/30 hover:bg-muted/20">
                      <td className="py-2 px-3">{source}</td>
                      <td className="py-2 px-3 text-right text-green-600">{success}</td>
                      <td className="py-2 px-3 text-right text-red-500">{failed}</td>
                      <td className="py-2 px-3 text-right text-yellow-600">{unavail}</td>
                      <td className="py-2 px-3 text-right font-mono">{total}</td>
                      <td className="py-2 px-3 text-right">
                        {rate !== "—" ? `${rate}%` : "—"}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ExperimentsSection({ experiments }: { experiments: ExperimentsData }) {
  const last7d = experiments.last7d ?? {};
  const last30d = experiments.last30d ?? {};
  const waitlistRecent = Array.isArray(experiments.waitlistRecent) ? experiments.waitlistRecent : [];

  const clicks7d = last7d.quick_check_390_click?.total ?? 0;
  const waitlist7d = last7d.quick_check_390_waitlist?.total ?? 0;
  const conv7d = clicks7d > 0 ? `${((waitlist7d / clicks7d) * 100).toFixed(1)} %` : "—";

  const clicks30d = last30d.quick_check_390_click?.total ?? 0;
  const waitlist30d = last30d.quick_check_390_waitlist?.total ?? 0;
  const conv30d = clicks30d > 0 ? `${((waitlist30d / clicks30d) * 100).toFixed(1)} %` : "—";

  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("sk-SK", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  return (
    <section className="bg-card border rounded-xl p-5 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">7-dňové monetizačné experimenty (Track A + Track B)</h2>
          <p className="text-xs text-muted-foreground">
            Server-side funnel metriky z AnalyticsEvent (vrátane používateľov bez cookie súhlasu)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md border font-mono">
            Waitlist/Click 7d: <strong>{conv7d}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-md border font-mono">
            30d: <strong>{conv30d}</strong>
          </span>
        </div>
      </div>

      {/* Track B table (SK 3,90 €) */}
      <div>
        <h3 className="text-sm font-semibold mb-2">Track B — SK Expresný semafor (3,90 €)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left py-2 px-3">Event</th>
                <th className="text-right py-2 px-3">7d</th>
                <th className="text-right py-2 px-3">7d unik. IP</th>
                <th className="text-right py-2 px-3">30d</th>
                <th className="text-right py-2 px-3">30d unik. IP</th>
              </tr>
            </thead>
            <tbody>
              {TRACK_B_EVENTS.map((ev) => {
                const m7 = last7d[ev.key] ?? { total: 0, uniqueIps: 0 };
                const m30 = last30d[ev.key] ?? { total: 0, uniqueIps: 0 };
                return (
                  <tr key={ev.key} className="border-b border-muted/30 hover:bg-muted/20">
                    <td className="py-2 px-3 font-mono text-xs">{ev.label}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">{m7.total}</td>
                    <td className="py-2 px-3 text-right font-mono text-muted-foreground">{m7.uniqueIps}</td>
                    <td className="py-2 px-3 text-right font-mono">{m30.total}</td>
                    <td className="py-2 px-3 text-right font-mono text-muted-foreground">{m30.uniqueIps}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Track A table (EN/DE 29-49 €) */}
      <div>
        <h3 className="text-sm font-semibold mb-2">Track A — Cross-border EN / DE (29–49 €)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left py-2 px-3">Event</th>
                <th className="text-right py-2 px-3">7d</th>
                <th className="text-right py-2 px-3">7d unik. IP</th>
                <th className="text-right py-2 px-3">30d</th>
                <th className="text-right py-2 px-3">30d unik. IP</th>
              </tr>
            </thead>
            <tbody>
              {TRACK_A_EVENTS.map((ev) => {
                const m7 = last7d[ev.key] ?? { total: 0, uniqueIps: 0 };
                const m30 = last30d[ev.key] ?? { total: 0, uniqueIps: 0 };
                return (
                  <tr key={ev.key} className="border-b border-muted/30 hover:bg-muted/20">
                    <td className="py-2 px-3 font-mono text-xs">{ev.label}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">{m7.total}</td>
                    <td className="py-2 px-3 text-right font-mono text-muted-foreground">{m7.uniqueIps}</td>
                    <td className="py-2 px-3 text-right font-mono">{m30.total}</td>
                    <td className="py-2 px-3 text-right font-mono text-muted-foreground">{m30.uniqueIps}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Waitlist Leads table */}
      <div>
        <h3 className="text-sm font-semibold mb-2">
          Posledné waitlist leady ({waitlistRecent.length})
        </h3>
        {waitlistRecent.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">Zatiaľ žiadne waitlist záznamy.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="text-left py-2 px-3">E-mail</th>
                  <th className="text-left py-2 px-3">IČO</th>
                  <th className="text-left py-2 px-3">Dlh</th>
                  <th className="text-right py-2 px-3">Čas</th>
                </tr>
              </thead>
              <tbody>
                {waitlistRecent.map((lead) => (
                  <tr key={lead.id} className="border-b border-muted/30 hover:bg-muted/20">
                    <td className="py-2 px-3 font-mono text-xs">{lead.email || "—"}</td>
                    <td className="py-2 px-3 font-mono text-xs">{lead.companyIco || "—"}</td>
                    <td className="py-2 px-3 text-xs">
                      {lead.hasDebt === true ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-600">
                          Dlh
                        </span>
                      ) : lead.hasDebt === false ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-500/15 text-green-600">
                          Čistá
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-muted-foreground">
                      {fmtDate(lead.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function statusColor(status: string): string {
  switch (status) {
    case "COMPLETED": return "text-green-600";
    case "FAILED": return "text-red-500";
    case "PARTIAL": return "text-yellow-600";
    case "PROCESSING": return "text-blue-500";
    case "PENDING": return "text-muted-foreground";
    default: return "";
  }
}
