import { Paddle, Environment, EventName } from "@paddle/paddle-node-sdk";
import type { PaymentProviderAdapter, WebhookResult, CheckoutParams, CheckoutResult, PortalResult } from "./types";

export const PLAN_CREDITS_MAP: Record<string, number> = {
  payg1: 1,
  payg10: 10,
  payg50: 50,
  // International one-time plans (EN/DE cross-border)
  intl1: 1,
  intl_expert1: 1,
  intl6: 6,
  // Subscription plans (for future use — not yet active in Paddle)
  freelance: 5,
  firma: 20,
  korporat: 40,
  addon5: 5,
  addon: 5,
};

export const PADDLE_PRICE_MAP: Record<string, { priceId: string; credits: number; planName: string }> = {
  payg1:  { priceId: process.env.PADDLE_PRICE_1  || "", credits: 1,  planName: "payg1" },
  payg10: { priceId: process.env.PADDLE_PRICE_10 || "", credits: 10, planName: "payg10" },
  payg50: { priceId: process.env.PADDLE_PRICE_50 || "", credits: 50, planName: "payg50" },
  // International one-time plans — fail closed when env vars are unset so
  // international buyers are never silently charged €14 or misattributed to payg1.
  intl1:        { priceId: process.env.PADDLE_PRICE_INTL_1        || "", credits: 1, planName: "intl1" },
  intl_expert1: { priceId: process.env.PADDLE_PRICE_INTL_EXPERT_1 || "", credits: 1, planName: "intl_expert1" },
  intl6:        { priceId: process.env.PADDLE_PRICE_INTL_6        || "", credits: 6, planName: "intl6" },
  // Subscription plans (env vars must be set when activated)
  freelance: { priceId: process.env.PADDLE_PRICE_FREELANCE || "", credits: 5,  planName: "freelance" },
  firma:     { priceId: process.env.PADDLE_PRICE_FIRMA     || "", credits: 20, planName: "firma" },
  korporat:  { priceId: process.env.PADDLE_PRICE_KORPORAT  || "", credits: 40, planName: "korporat" },
  addon5:    { priceId: process.env.PADDLE_PRICE_ADDON5    || "", credits: 5,  planName: "addon" },
};

/**
 * Reverse lookup: verified Paddle price_id → internal plan entry.
 * This is the AUTHORITATIVE source for plan + credits — custom_data.planId
 * is client-controllable and must never determine granted credits.
 */
function planByPriceId(priceId: string | undefined | null): { priceId: string; credits: number; planName: string } | null {
  if (!priceId) return null;
  return Object.values(PADDLE_PRICE_MAP).find((p) => p.priceId && p.priceId === priceId) || null;
}

let _paddle: Paddle | null = null;
function getPaddle(): Paddle {
  if (!_paddle) {
    const apiKey = process.env.PADDLE_API_KEY;
    if (!apiKey && process.env.NODE_ENV === "production") {
      throw new Error("[PADDLE] PADDLE_API_KEY must be set in production.");
    }
    const env = process.env.PADDLE_ENVIRONMENT === "production" ? Environment.production : Environment.sandbox;
    _paddle = new Paddle(apiKey || "", { environment: env });
  }
  return _paddle;
}

export class PaddleAdapter implements PaymentProviderAdapter {
  readonly providerName = "PADDLE" as const;

  async handleWebhook(body: string, signature: string): Promise<WebhookResult[]> {
    const paddle = getPaddle();
    const secretKey = process.env.PADDLE_WEBHOOK_SECRET;
    if (!secretKey && process.env.NODE_ENV === "production") {
      throw new Error("[PADDLE] PADDLE_WEBHOOK_SECRET must be set in production.");
    }

    const eventData = await paddle.webhooks.unmarshal(
      body,
      secretKey || "",
      signature,
    );

    if (!eventData) {
      throw new Error("[PADDLE] Webhook unmarshal returned null — invalid signature or payload.");
    }

    const eventId = (eventData as any).eventId || (eventData as any).event_id || undefined;
    const results: WebhookResult[] = [];

    switch (eventData.eventType) {
      case EventName.TransactionCompleted: {
        const txn = eventData.data as any;
        const customData = txn.customData || txn.custom_data || {};
        // custom_data.userId is the correlation key only (set server-side in
        // the checkout context cookie). It does NOT influence credit amounts.
        // Guest checkouts carry custom_data.guestId instead — resolved to a
        // user in the webhook route via the GuestCheckout record.
        const userId = customData.userId;
        const guestCheckoutId = customData.guestId;

        if (!userId && !guestCheckoutId) {
          console.error("[PADDLE] transaction.completed: missing userId and guestId in custom_data", customData);
          break;
        }

        // AUTHORITATIVE credit determination: take price_id from the verified
        // transaction items and map it through the server-side PADDLE_PRICE_MAP.
        // custom_data.planId is client-controllable (sent from the browser via
        // Paddle.js) and must never decide how many credits are granted.
        const items: any[] = txn.items || [];
        const priceId: string | undefined =
          items[0]?.price_id || items[0]?.priceId || items[0]?.price?.id || undefined;
        const plan = planByPriceId(priceId);

        if (!plan) {
          console.error(
            `[PADDLE] transaction.completed: price_id "${priceId}" is not mapped in PADDLE_PRICE_MAP — rejecting credit grant ` +
              `(custom_data.planId="${customData.planId}" is NOT trusted as a credit source)`
          );
          break;
        }

        results.push({
          type: "payment.succeeded",
          userId,
          guestCheckoutId,
          customerEmail:
            txn.customer?.email || txn.customerEmail || txn.customer_email || undefined,
          credits: plan.credits,
          planName: plan.planName,
          providerReference: txn.id,
          eventId,
          paddleCustomerId: txn.customerId || txn.customer_id,
        });
        break;
      }

      case EventName.AdjustmentUpdated: {
        const adj = eventData.data as any;
        const action = adj.action;
        const status = adj.status;

        if (status !== "approved") {
          break;
        }

        if (action !== "refund" && action !== "chargeback") {
          break;
        }

        const transactionId = adj.transactionId || adj.transaction_id;
        if (!transactionId) {
          console.error("[PADDLE] adjustment.updated: missing transactionId");
          break;
        }

        // Paddle SDK's AdjustmentNotification does not expose custom_data.
        // Fetch the original transaction to get custom_data (userId, planId).
        const customData = adj.customData || adj.custom_data || {};
        let userId = customData.userId;
        let guestCheckoutId = customData.guestId;
        let planId = customData.planId;

        let originalChargeAmount = 0;
        let transientLookupFailure = false;
        let forbiddenLookup = false;
        if (transactionId) {
          try {
            getPaddle();
            const baseUrl = process.env.PADDLE_ENVIRONMENT === "production"
              ? "https://api.paddle.com"
              : "https://sandbox-api.paddle.com";
            const apiKey = process.env.PADDLE_API_KEY;
            const txnRes = await fetch(`${baseUrl}/transactions/${transactionId}`, {
              headers: { Authorization: `Bearer ${apiKey}` },
              signal: AbortSignal.timeout(5000),
            });
            if (txnRes.ok) {
              const txnData = (await txnRes.json()).data;
              const txnCustomData = txnData?.custom_data || {};
              if (!userId) userId = txnCustomData.userId;
              if (!guestCheckoutId) guestCheckoutId = txnCustomData.guestId;
              // Prefer the authoritative price_id → plan mapping over
              // client-controllable custom_data.planId for revocation amounts.
              const fetchedPriceId: string | undefined =
                txnData?.items?.[0]?.price_id || txnData?.items?.[0]?.price?.id || undefined;
              const fetchedPlan = planByPriceId(fetchedPriceId);
              planId = fetchedPlan?.planName || txnCustomData.planId || planId;
              originalChargeAmount = parseFloat(
                txnData?.details?.totals?.total || txnData?.totals?.total || "0"
              );
            } else if (txnRes.status >= 500 || txnRes.status === 429) {
              transientLookupFailure = true;
              console.error(`[PADDLE] adjustment.updated: Paddle API returned ${txnRes.status} for transaction ${transactionId}`);
            } else if (txnRes.status === 401 || txnRes.status === 403) {
              // Granular API key lacks transaction.read scope — allow webhook
              // route to resolve userId + credits from local WalletTransaction / GuestCheckout.
              forbiddenLookup = true;
              console.warn(`[PADDLE] adjustment.updated: Paddle API returned ${txnRes.status} for transaction ${transactionId} — falling back to DB lookup`);
            }
          } catch (fetchErr) {
            transientLookupFailure = true;
            console.error("[PADDLE] adjustment.updated: failed to fetch transaction:", fetchErr);
          }
        }

        if (!userId && !guestCheckoutId) {
          if (transientLookupFailure) {
            const err = new Error(
              `[PADDLE] adjustment.updated: temporary error fetching transaction ${transactionId} — retry required`
            );
            err.name = "PaddleTransientApiError";
            throw err;
          }
          if (!forbiddenLookup) {
            console.error("[PADDLE] adjustment.updated: missing userId/guestId — not in adjustment custom_data and transaction fetch failed");
            break;
          }
        }

        const totals = adj.totals || {};
        const refundAmount = parseFloat(totals.total || "0");
        const isChargeback = adj.action === "chargeback";

        let creditsToRevoke = -1;
        if (planId && PLAN_CREDITS_MAP[planId]) {
          const originalCredits = PLAN_CREDITS_MAP[planId];
          if (isChargeback) {
            creditsToRevoke = originalCredits;
          } else if (refundAmount > 0 && originalChargeAmount > 0 && refundAmount >= originalChargeAmount) {
            creditsToRevoke = originalCredits;
          } else if (refundAmount > 0 && originalChargeAmount > 0) {
            creditsToRevoke = Math.min(
              originalCredits,
              Math.ceil((refundAmount / originalChargeAmount) * originalCredits)
            );
          } else {
            creditsToRevoke = originalCredits;
          }
        }

        results.push({
          type: "charge.refunded",
          userId,
          guestCheckoutId,
          credits: creditsToRevoke,
          planName: planId || undefined,
          providerReference: adj.id,
          originalProviderReference: transactionId,
          eventId,
        });
        break;
      }

      case EventName.SubscriptionCanceled: {
        const sub = eventData.data as any;
        const customData = sub.customData || sub.custom_data || {};
        const userId = customData.userId;

        if (!userId) {
          console.error("[PADDLE] subscription.canceled: missing userId in custom_data");
          break;
        }

        const endsAt = sub.canceledAt || sub.canceled_at
          ? new Date(sub.canceledAt || sub.canceled_at)
          : new Date();

        results.push({
          type: "subscription.canceled",
          userId,
          credits: 0,
          providerReference: sub.id,
          endsAt,
          eventId,
        });
        break;
      }

      case EventName.SubscriptionUpdated: {
        const sub = eventData.data as any;
        const customData = sub.customData || sub.custom_data || {};
        const userId = customData.userId;

        if (!userId) {
          break;
        }

        const status = sub.status;

        if (status === "active") {
          // Reactivation or plan change
          const currentPeriodEnd = sub.nextBilledAt || sub.next_billed_at
            ? new Date(sub.nextBilledAt || sub.next_billed_at)
            : undefined;

          results.push({
            type: "subscription.reactivated",
            userId,
            credits: 0,
            providerReference: sub.id,
            currentPeriodEnd,
            eventId,
          });
        } else if (status === "paused" || status === "past_due") {
          results.push({
            type: "payment.failed",
            userId,
            credits: 0,
            providerReference: sub.id,
            eventId,
          });
        }
        break;
      }

      default:
        break;
    }

    return results;
  }

  async createCheckoutSession(params: CheckoutParams): Promise<CheckoutResult> {
    const { planId, userId, userEmail } = params;
    const plan = PADDLE_PRICE_MAP[planId];

    if (!plan || !plan.priceId) {
      throw new Error("Invalid plan");
    }

    // Client-side overlay checkout: return URL with only planId (public info).
    // userId and email are stored in a short-lived httpOnly cookie set by the
    // checkout API route, and retrieved by the checkout page via
    // /api/billing/checkout-context. This avoids leaking userId in the URL.
    const params_ = new URLSearchParams({ planId });
    return { url: `/credits/checkout?${params_.toString()}` };
  }

  async createPortalSession(_userEmail: string): Promise<PortalResult> {
    throw new Error("Paddle customer portal not yet implemented — subscriptions coming later.");
  }
}
