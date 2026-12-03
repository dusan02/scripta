/**
 * Unit and contract tests for monetization experiments:
 * - Guest checkout report language encoding/parsing (src/lib/guest-checkout.ts)
 * - Director / "white-horse" risk summary computation (src/lib/director-risk.ts)
 * - International Paddle plans & credit mapping (src/lib/billing/paddle.ts)
 * - Static contract assertions on middleware, billing webhook, and analytics whitelist
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { createRequire } from "module";

import {
  encodeGuestPlanId,
  parseGuestPlanId,
  VALID_REPORT_LANGUAGES,
} from "../guest-checkout";
import {
  computeDirectorRiskSummary,
  TROUBLED_LEGAL_STATUSES,
} from "../director-risk";

const FRONTEND_ROOT = process.cwd();
const require = createRequire(import.meta.url);

// ─── 1. Guest checkout planId & report language encoding ──────────────────────

describe("Guest checkout planId encoding & parsing", () => {
  it("encodes all non-default valid report languages as planId:lang", () => {
    const nonDefaultLangs = VALID_REPORT_LANGUAGES.filter((l) => l !== "sk");
    assert.deepEqual(nonDefaultLangs, ["en", "de", "cs", "hu", "pl"]);

    for (const lang of nonDefaultLangs) {
      assert.equal(encodeGuestPlanId("intl1", lang), `intl1:${lang}`);
      assert.equal(encodeGuestPlanId("intl1", `  ${lang.toUpperCase()}  `), `intl1:${lang}`);
    }
  });

  it("normalizes 'cz' (any case/whitespace) to 'cs' when encoding and parsing", () => {
    assert.equal(encodeGuestPlanId("intl1", "cz"), "intl1:cs");
    assert.equal(encodeGuestPlanId("payg1", " CZ "), "payg1:cs");
    assert.deepEqual(parseGuestPlanId("intl1:cz"), {
      basePlanId: "intl1",
      reportLanguage: "cs",
    });
    assert.deepEqual(parseGuestPlanId("intl1:CZ"), {
      basePlanId: "intl1",
      reportLanguage: "cs",
    });
  });

  it("keeps default 'sk' and omitted language unencoded for backwards compatibility", () => {
    assert.equal(encodeGuestPlanId("payg1"), "payg1");
    assert.equal(encodeGuestPlanId("payg1", undefined), "payg1");
    assert.equal(encodeGuestPlanId("payg1", ""), "payg1");
    assert.equal(encodeGuestPlanId("payg1", "sk"), "payg1");
    assert.equal(encodeGuestPlanId("payg1", "SK"), "payg1");
    assert.equal(encodeGuestPlanId("intl1", " sk "), "intl1");
  });

  it("falls back to unencoded planId on unknown language and parses unknown suffix as 'sk'", () => {
    assert.equal(encodeGuestPlanId("intl1", "fr"), "intl1");
    assert.equal(encodeGuestPlanId("intl1", "xx"), "intl1");

    assert.deepEqual(parseGuestPlanId("intl1:fr"), {
      basePlanId: "intl1",
      reportLanguage: "sk",
    });
    assert.deepEqual(parseGuestPlanId("intl1:"), {
      basePlanId: "intl1",
      reportLanguage: "sk",
    });
    assert.deepEqual(parseGuestPlanId("payg10:unknown"), {
      basePlanId: "payg10",
      reportLanguage: "sk",
    });
  });

  it("preserves backwards compatibility for legacy unencoded payg1, payg10, and payg50", () => {
    for (const plan of ["payg1", "payg10", "payg50"]) {
      assert.equal(encodeGuestPlanId(plan), plan);
      assert.equal(encodeGuestPlanId(plan, "sk"), plan);
      assert.deepEqual(parseGuestPlanId(plan), {
        basePlanId: plan,
        reportLanguage: "sk",
      });
    }
  });

  it("round-trips every valid report language through encodeGuestPlanId -> parseGuestPlanId", () => {
    for (const lang of VALID_REPORT_LANGUAGES) {
      const encoded = encodeGuestPlanId("intl_expert1", lang);
      const parsed = parseGuestPlanId(encoded);
      assert.deepEqual(parsed, {
        basePlanId: "intl_expert1",
        reportLanguage: lang,
      });
    }
  });
});

// ─── 2. Director / "white-horse" risk summary ─────────────────────────────────

describe("computeDirectorRiskSummary", () => {
  it("returns zeroed summary with hasRiskSignal=false for empty, null, or undefined input", () => {
    const expected = {
      totalLinkedFirms: 0,
      troubledFirmsCount: 0,
      troubledStatuses: [],
      hasRiskSignal: false,
    };
    assert.deepEqual(computeDirectorRiskSummary([]), expected);
    assert.deepEqual(computeDirectorRiskSummary(null), expected);
    assert.deepEqual(computeDirectorRiskSummary(undefined), expected);
  });

  it("reports hasRiskSignal=false when all linked firms are active/healthy", () => {
    const result = computeDirectorRiskSummary([
      { ico: "11111111", legalStatus: "ACTIVE" },
      { ico: "22222222", legalStatus: "active" },
      { ico: "33333333", legalStatus: "REGISTERED" },
    ]);
    assert.deepEqual(result, {
      totalLinkedFirms: 3,
      troubledFirmsCount: 0,
      troubledStatuses: [],
      hasRiskSignal: false,
    });
  });

  it("flags each troubled legalStatus individually (LIQUIDATION, BANKRUPT, RESTRUCTURING, DISSOLVED)", () => {
    const expectedTroubled = ["LIQUIDATION", "BANKRUPT", "RESTRUCTURING", "DISSOLVED"];
    assert.deepEqual(Array.from(TROUBLED_LEGAL_STATUSES).sort(), [...expectedTroubled].sort());

    for (const status of expectedTroubled) {
      const result = computeDirectorRiskSummary([{ ico: "12345678", legalStatus: status }]);
      assert.deepEqual(result, {
        totalLinkedFirms: 1,
        troubledFirmsCount: 1,
        troubledStatuses: [status],
        hasRiskSignal: true,
      });
    }
  });

  it("handles multiple troubled firms, deduplicates troubledStatuses, and normalizes case/whitespace", () => {
    const result = computeDirectorRiskSummary([
      { ico: "10000001", legalStatus: "liquidation" },
      { ico: "10000002", legalStatus: "  LIQUIDATION " },
      { ico: "10000003", legalStatus: "Bankrupt" },
      { ico: "10000004", legalStatus: "restructuring" },
      { ico: "10000005", legalStatus: "dissolved" },
    ]);
    assert.equal(result.totalLinkedFirms, 5);
    assert.equal(result.troubledFirmsCount, 5);
    assert.equal(result.hasRiskSignal, true);
    assert.deepEqual(result.troubledStatuses, [
      "LIQUIDATION",
      "BANKRUPT",
      "RESTRUCTURING",
      "DISSOLVED",
    ]);
  });

  it("handles mixed healthy, troubled, and null/undefined legalStatus entries", () => {
    const result = computeDirectorRiskSummary([
      { ico: "20000001", legalStatus: "ACTIVE" },
      { ico: "20000002", legalStatus: null },
      { ico: "20000003", legalStatus: undefined },
      { ico: "20000004" },
      { ico: "20000005", legalStatus: "" },
      { ico: "20000006", legalStatus: "BANKRUPT" },
      { ico: "20000007", legalStatus: "DISSOLVED" },
    ]);
    assert.deepEqual(result, {
      totalLinkedFirms: 7,
      troubledFirmsCount: 2,
      troubledStatuses: ["BANKRUPT", "DISSOLVED"],
      hasRiskSignal: true,
    });
  });

  it("returns hasRiskSignal=false when all links have null/undefined/blank legalStatus", () => {
    const result = computeDirectorRiskSummary([
      { ico: "30000001", legalStatus: null },
      { ico: "30000002", legalStatus: undefined },
      { ico: "30000003", legalStatus: "   " },
    ]);
    assert.deepEqual(result, {
      totalLinkedFirms: 3,
      troubledFirmsCount: 0,
      troubledStatuses: [],
      hasRiskSignal: false,
    });
  });
});

// ─── 3. Paddle international plans (PLAN_CREDITS_MAP & PADDLE_PRICE_MAP) ──────

describe("Paddle international plans mapping", () => {
  function loadFreshPaddleModule(): {
    PLAN_CREDITS_MAP: Record<string, number>;
    PADDLE_PRICE_MAP: Record<string, { priceId: string; credits: number; planName: string }>;
  } {
    const resolved = require.resolve("../billing/paddle");
    delete require.cache[resolved];
    return require(resolved);
  }

  it("maps intl1 (1 credit), intl_expert1 (1 credit), and intl6 (6 credits) in PLAN_CREDITS_MAP and PADDLE_PRICE_MAP", () => {
    const { PLAN_CREDITS_MAP, PADDLE_PRICE_MAP } = loadFreshPaddleModule();

    assert.equal(PLAN_CREDITS_MAP.intl1, 1);
    assert.equal(PLAN_CREDITS_MAP.intl_expert1, 1);
    assert.equal(PLAN_CREDITS_MAP.intl6, 6);

    assert.equal(PADDLE_PRICE_MAP.intl1.credits, 1);
    assert.equal(PADDLE_PRICE_MAP.intl1.planName, "intl1");

    assert.equal(PADDLE_PRICE_MAP.intl_expert1.credits, 1);
    assert.equal(PADDLE_PRICE_MAP.intl_expert1.planName, "intl_expert1");

    assert.equal(PADDLE_PRICE_MAP.intl6.credits, 6);
    assert.equal(PADDLE_PRICE_MAP.intl6.planName, "intl6");
  });

  it("keeps intl6 priceId empty when PADDLE_PRICE_INTL_6 is unset — never falls back to 1-credit price", () => {
    const savedEnv = {
      PADDLE_PRICE_1: process.env.PADDLE_PRICE_1,
      PADDLE_PRICE_INTL_1: process.env.PADDLE_PRICE_INTL_1,
      PADDLE_PRICE_INTL_EXPERT_1: process.env.PADDLE_PRICE_INTL_EXPERT_1,
      PADDLE_PRICE_INTL_6: process.env.PADDLE_PRICE_INTL_6,
    };

    try {
      process.env.PADDLE_PRICE_1 = "pri_test_single_credit";
      delete process.env.PADDLE_PRICE_INTL_1;
      delete process.env.PADDLE_PRICE_INTL_EXPERT_1;
      delete process.env.PADDLE_PRICE_INTL_6;

      const { PADDLE_PRICE_MAP } = loadFreshPaddleModule();

      assert.equal(
        PADDLE_PRICE_MAP.intl6.priceId,
        "",
        "intl6 must have empty priceId when PADDLE_PRICE_INTL_6 is unset (never fall back to PADDLE_PRICE_1)"
      );
      assert.equal(
        PADDLE_PRICE_MAP.intl1.priceId,
        "",
        "intl1 must fail closed when PADDLE_PRICE_INTL_1 is unset (never silently charge €14)"
      );
      assert.equal(
        PADDLE_PRICE_MAP.intl_expert1.priceId,
        "",
        "intl_expert1 must fail closed when PADDLE_PRICE_INTL_EXPERT_1 is unset"
      );
    } finally {
      for (const [key, val] of Object.entries(savedEnv)) {
        if (val === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = val;
        }
      }
      // Reload cache with original environment so subsequent tests are unaffected
      loadFreshPaddleModule();
    }
  });
});

// ─── 4. Static contract assertions ────────────────────────────────────────────

describe("Monetization experiments static contract assertions", () => {
  it("middleware.ts passes EN/DE cross-border landing pages through statically without rewrite", () => {
    const src = fs.readFileSync(path.join(FRONTEND_ROOT, "src/middleware.ts"), "utf8");
    const blockStart = src.indexOf('pathname === "/en/slovakia-company-check"');
    assert.ok(blockStart !== -1, "middleware must explicitly match /en/slovakia-company-check");
    assert.ok(
      src.includes('pathname === "/de/firmenauskunft-slowakei"'),
      "middleware must explicitly match /de/firmenauskunft-slowakei"
    );

    const blockSlice = src.slice(blockStart, blockStart + 400);
    assert.ok(
      blockSlice.includes("NextResponse.next()"),
      "EN/DE landing pages must pass through via NextResponse.next()"
    );
    assert.ok(
      !blockSlice.includes("NextResponse.rewrite"),
      "EN/DE landing pages must NOT be rewritten so they stay static/ISR-cacheable"
    );
  });

  it("billing webhook treats intl* plans as one-time 'addon' credit batches", () => {
    const src = fs.readFileSync(
      path.join(FRONTEND_ROOT, "src/app/api/billing/webhook/route.ts"),
      "utf8"
    );
    assert.ok(
      src.includes('event.planName?.startsWith("intl")'),
      "webhook must classify intl* plans as one-time purchases"
    );
    assert.ok(
      src.includes('const source = isOneTime ? "addon" : "subscription"'),
      "webhook must assign 'addon' source to one-time (payg*/intl*) plans"
    );
  });

  it("analytics event route whitelists all 7 new experiment events", () => {
    const src = fs.readFileSync(
      path.join(FRONTEND_ROOT, "src/app/api/analytics/event/route.ts"),
      "utf8"
    );
    const setMatch = src.match(/const ALLOWED_EVENTS\s*=\s*new Set\(\[([\s\S]*?)\]\);/);
    assert.ok(setMatch, "ALLOWED_EVENTS Set must exist in analytics/event/route.ts");

    const allowedBlock = setMatch[1];
    const expectedExperimentEvents = [
      "report_cta_click",
      "quick_check_390_click",
      "quick_check_390_waitlist",
      "quick_check_390_upsell_14_click",
      "intl_landing_view",
      "intl_cta_click",
      "intl_checkout_started",
    ];

    for (const eventName of expectedExperimentEvents) {
      assert.ok(
        allowedBlock.includes(`"${eventName}"`),
        `Expected experiment event "${eventName}" to be whitelisted in ALLOWED_EVENTS`
      );
    }
  });
});
