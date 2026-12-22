import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [count, validBatches] = await Promise.all([
      prisma.reportRequest.count({
        where: {
          userId: session.user.id,
          deletedAt: null,
          createdAt: { gte: startOfMonth },
        },
      }),
      prisma.creditBatch.aggregate({
        where: {
          userId: session.user.id,
          remaining: { gt: 0 },
          expiresAt: { gt: now },
        },
        _sum: { remaining: true },
      }),
    ]);

    const remaining = validBatches._sum.remaining ?? 0;

    const res = NextResponse.json({ usedThisMonth: count, remaining });
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to fetch credits" }, { status: 500 });
  }
}
