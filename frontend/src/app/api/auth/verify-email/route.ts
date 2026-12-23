import { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token";
import { rateLimit, rateLimitResponse } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  // Rate limit: 20 attempts per 15 min per IP (prevents token brute-force, even though 32-byte tokens are impractical to guess)
  const rl = await rateLimit(req, { windowMs: 15 * 60 * 1000, maxRequests: 20, failClosed: true });
  if (!rl.allowed) return rateLimitResponse(rl);

  const token = req.nextUrl.searchParams.get("token");

  if (!token) {
    return NextResponse.json({ message: "Chýba verifikačný token." }, { status: 400 });
  }

  const hashedToken = hashToken(token);

  const verificationRecord = await prisma.verificationToken.findUnique({
    where: { token: hashedToken },
  });

  if (!verificationRecord) {
    return NextResponse.json({ message: "Neplatný verifikačný token." }, { status: 400 });
  }

  if (verificationRecord.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { id: verificationRecord.id } });
    return NextResponse.json({ message: "Verifikačný token expiroval. Zareistrujte sa znova." }, { status: 400 });
  }

  // Atomic verification: mark emailVerified and delete the one-time token.
  // Accounts start with 0 credits; reports are purchased pay-per-report.
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { email: verificationRecord.email, emailVerified: null },
      data: { emailVerified: new Date() },
    });

    await tx.verificationToken.delete({ where: { id: verificationRecord.id } });

    return updated.count;
  });

  if (result === 0) {
    return NextResponse.json({ message: "Účet je už aktivovaný." });
  }

  return NextResponse.json({ message: "Účet bol úspešne aktivovaný. Môžete sa prihlásiť." });
}
