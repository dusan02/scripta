import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const [, error] = await requireAdmin(req);
    if (error) return error;

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    // ── Overview ──────────────────────────────────────────
    const [
      totalUsers,
      totalReports,
      reportsLast30d,
      reportsToday,
      reportsLast7d,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.reportRequest.count({ where: { deletedAt: null } }),
      prisma.reportRequest.count({ where: { createdAt: { gte: thirtyDaysAgo }, deletedAt: null } }),
      prisma.reportRequest.count({ where: { createdAt: { gte: todayStart }, deletedAt: null } }),
      prisma.reportRequest.count({ where: { createdAt: { gte: sevenDaysAgo }, deletedAt: null } }),
    ]);

    // ── Reports per day + unique active users per day (last 30 days) ───
    // Single query, derive both metrics in JS
    const recentReports = await prisma.reportRequest.findMany({
      where: { createdAt: { gte: thirtyDaysAgo }, deletedAt: null },
      select: { userId: true, createdAt: true },
    });

    const dailyMap: Record<string, number> = {};
    const usersPerDayMap: Record<string, Set<string>> = {};
    for (const r of recentReports) {
      const day = r.createdAt.toISOString().slice(0, 10);
      dailyMap[day] = (dailyMap[day] || 0) + 1;
      if (!usersPerDayMap[day]) usersPerDayMap[day] = new Set();
      usersPerDayMap[day].add(r.userId);
    }
    const dailyData = Object.entries(dailyMap)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const usersPerDay = Object.entries(usersPerDayMap)
      .map(([date, users]) => ({ date, count: users.size }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // ── Most requested registers ──────────────────────────
    const sourceCounts = await prisma.reportSource.groupBy({
      by: ["sourceType"],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    });
    const topRegisters = sourceCounts.map((s) => ({
      source: s.sourceType,
      count: s._count.id,
    }));

    // ── Success / failure rates ───────────────────────────
    const statusCounts = await prisma.reportRequest.groupBy({
      by: ["status"],
      where: { createdAt: { gte: thirtyDaysAgo }, deletedAt: null },
      _count: { id: true },
    });
    const statusBreakdown = statusCounts.map((s) => ({
      status: s.status,
      count: s._count.id,
    }));

    // ── Source success/failure ────────────────────────────
    const sourceStatusCounts = await prisma.reportSource.groupBy({
      by: ["sourceType", "status"],
      where: { createdAt: { gte: thirtyDaysAgo } },
      _count: { id: true },
    });
    const sourceBreakdown: Record<string, Record<string, number>> = {};
    for (const s of sourceStatusCounts) {
      if (!sourceBreakdown[s.sourceType]) sourceBreakdown[s.sourceType] = {};
      sourceBreakdown[s.sourceType][s.status] = s._count.id;
    }

    // ── Target type breakdown ─────────────────────────────
    const targetTypeCounts = await prisma.reportRequest.groupBy({
      by: ["targetType"],
      where: { createdAt: { gte: thirtyDaysAgo }, deletedAt: null },
      _count: { id: true },
    });
    const targetTypeBreakdown = targetTypeCounts.map((t) => ({
      targetType: t.targetType,
      count: t._count.id,
    }));

    // ── Hourly distribution (last 7 days) ─────────────────
    const last7dReports = await prisma.reportRequest.findMany({
      where: { createdAt: { gte: sevenDaysAgo }, deletedAt: null },
      select: { createdAt: true },
    });
    const hourlyMap: Record<number, number> = {};
    for (let h = 0; h < 24; h++) hourlyMap[h] = 0;
    for (const r of last7dReports) {
      hourlyMap[r.createdAt.getHours()]++;
    }
    const hourlyDistribution = Object.entries(hourlyMap).map(([hour, count]) => ({
      hour: parseInt(hour),
      count,
    }));

    // ── Experiment funnel (Track A + Track B) ─────────────
    const EXPERIMENT_EVENTS = [
      "live_check_click",
      "live_check_completed",
      "report_cta_click",
      "quick_check_390_click",
      "quick_check_390_waitlist",
      "quick_check_390_upsell_14_click",
      "intl_landing_view",
      "intl_cta_click",
      "intl_checkout_started",
    ] as const;

    const [experimentRows, waitlistRows] = await Promise.all([
      prisma.analyticsEvent.findMany({
        where: {
          event: { in: [...EXPERIMENT_EVENTS] },
          createdAt: { gte: thirtyDaysAgo },
        },
        select: { event: true, ipHash: true, createdAt: true },
      }),
      prisma.analyticsEvent.findMany({
        where: { event: "quick_check_390_waitlist" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, companyIco: true, props: true, createdAt: true },
      }),
    ]);

    const initBuckets = () => {
      const totals: Record<string, number> = {};
      const ips: Record<string, Set<string>> = {};
      for (const ev of EXPERIMENT_EVENTS) {
        totals[ev] = 0;
        ips[ev] = new Set<string>();
      }
      return { totals, ips };
    };

    const bucket7d = initBuckets();
    const bucket30d = initBuckets();
    const sevenDaysMs = sevenDaysAgo.getTime();

    for (const row of experimentRows) {
      bucket30d.totals[row.event] = (bucket30d.totals[row.event] || 0) + 1;
      if (row.ipHash) {
        bucket30d.ips[row.event]?.add(row.ipHash);
      }
      if (row.createdAt.getTime() >= sevenDaysMs) {
        bucket7d.totals[row.event] = (bucket7d.totals[row.event] || 0) + 1;
        if (row.ipHash) {
          bucket7d.ips[row.event]?.add(row.ipHash);
        }
      }
    }

    const toMetrics = (b: ReturnType<typeof initBuckets>) => {
      const out: Record<string, { total: number; uniqueIps: number }> = {};
      for (const ev of EXPERIMENT_EVENTS) {
        out[ev] = {
          total: b.totals[ev] || 0,
          uniqueIps: b.ips[ev]?.size || 0,
        };
      }
      return out;
    };

    const waitlistRecent = waitlistRows.map((row) => {
      const p =
        row.props && typeof row.props === "object" && !Array.isArray(row.props)
          ? (row.props as Record<string, unknown>)
          : null;
      const email = typeof p?.email === "string" ? p.email : "";
      const hasDebt =
        typeof p?.hasDebt === "boolean"
          ? p.hasDebt
          : typeof p?.has_debt === "boolean"
            ? p.has_debt
            : null;
      return {
        id: row.id,
        email,
        companyIco: row.companyIco ?? null,
        hasDebt,
        createdAt: row.createdAt.toISOString(),
      };
    });

    return NextResponse.json({
      overview: {
        totalUsers,
        totalReports,
        reportsLast30d,
        reportsLast7d,
        reportsToday,
      },
      dailyData,
      usersPerDay,
      topRegisters,
      statusBreakdown,
      sourceBreakdown,
      targetTypeBreakdown,
      hourlyDistribution,
      experiments: {
        last7d: toMetrics(bucket7d),
        last30d: toMetrics(bucket30d),
        waitlistRecent,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/stats error", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
