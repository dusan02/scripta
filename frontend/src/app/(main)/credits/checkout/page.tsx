"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/components/LanguageProvider";
import { trackCheckoutComplete, trackCheckoutStarted } from "@/lib/analytics";

declare global {
  interface Window {
    Paddle?: {
      Initialized?: boolean;
      Environment: { set: (env: string) => void };
      Initialize: (opts: {
        token: string;
        pwCustomer?: { id: string };
        eventCallback?: (data: any) => void;
      }) => void;
      Update: (opts: {
        pwCustomer?: { id: string };
        eventCallback?: (data: any) => void;
      }) => void;
      Checkout: {
        open: (opts: {
          items?: { priceId: string; quantity: number }[];
          transactionId?: string;
          customer?: { email: string };
          customData?: Record<string, string>;
          settings?: {
            successUrl?: string;
            displayMode?: "overlay" | "inline";
            theme?: "light" | "dark";
          };
        }) => void;
      };
    };
  }
}

function CheckoutContent() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();
  const [status, setStatus] = useState<"loading" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const isGuestParam = params.get("guest") === "1";

  useEffect(() => {
    const planId = params.get("planId");
    const isGuest = params.get("guest") === "1";

    if (!planId) {
      setStatus("error");
      setErrorMsg(t("checkout.missingParams"));
      return;
    }

    const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
    if (!token) {
      setStatus("error");
      setErrorMsg(t("checkout.noToken"));
      return;
    }

    let cancelled = false;

    // Fetch checkout context from httpOnly cookie (set by /api/billing/checkout or /api/billing/guest-checkout)
    const initCheckout = async () => {
      try {
        const ctxUrl = isGuest
          ? "/api/billing/checkout-context?guest=1"
          : "/api/billing/checkout-context";
        const ctxRes = await fetch(ctxUrl);
        if (cancelled) return;
        if (!ctxRes.ok) {
          setStatus("error");
          setErrorMsg(t("checkout.error"));
          return;
        }
        const ctx = await ctxRes.json();
        const { priceId, userId, guestId, email, paddleCustomerId, credits } = ctx;

        if (!priceId || (!userId && !guestId)) {
          setStatus("error");
          setErrorMsg(t("checkout.missingParams"));
          return;
        }

        // Load Paddle.js if not already loaded
        const loadPaddle = (): Promise<void> => {
          if (window.Paddle) return Promise.resolve();
          return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Failed to load Paddle.js"));
            document.head.appendChild(script);
          });
        };

        await loadPaddle();
        if (cancelled) return;

        if (!window.Paddle) {
          setStatus("error");
          setErrorMsg(t("checkout.error"));
          return;
        }

        if (!window.Paddle.Initialized && process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT === "sandbox") {
          window.Paddle.Environment.set("sandbox");
        }

        // Paddle.js v2 emits lifecycle events under `data.name` (keep `data.event` fallback).
        const guestLangParam = params.get("lang");
        const guestIcoParam = (params.get("ico") || "").replace(/\D/g, "").slice(0, 8);
        const safeGuestLang =
          guestLangParam === "en" || guestLangParam === "de" ? guestLangParam : null;
        const guestDonePath = safeGuestLang
          ? `/objednat/hotovo?lang=${safeGuestLang}`
          : "/objednat/hotovo";
        const backQs = new URLSearchParams();
        if (guestIcoParam.length === 8) backQs.set("ico", guestIcoParam);
        if (safeGuestLang) backQs.set("lang", safeGuestLang);
        const guestBackPath = backQs.toString() ? `/objednat?${backQs.toString()}` : "/objednat";

        const handlePaddleEvent = (data: any) => {
          const eventName = data?.name || data?.event;
          if (eventName === "checkout.completed") {
            const txnId = data?.data?.transaction_id || data?.data?.id;
            trackCheckoutComplete(planId || "", Number(credits) || 0);
            // Guest checkouts have no session — skip the (auth-required)
            // confirm call; the webhook is the source of truth anyway.
            if (guestId) {
              router.replace(guestDonePath);
              return;
            }
            if (txnId) {
              fetch("/api/billing/confirm", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transactionId: txnId }),
              }).catch((err) => {
                console.error("[checkout] confirm failed:", err);
              }).finally(() => {
                // DISABLED_CREDITS_PAGE: was /credits?success=1
                router.replace("/dashboard?payment=success");
              });
            } else {
              // DISABLED_CREDITS_PAGE: was /credits?success=1
              router.replace("/dashboard?payment=success");
            }
          }
          if (eventName === "checkout.closed") {
            // DISABLED_CREDITS_PAGE: was /credits
            router.replace(guestId ? guestBackPath : "/dashboard?payment=canceled");
          }
          if (eventName === "checkout.error") {
            console.error("[checkout] Paddle checkout error:", data);
            setStatus("error");
            setErrorMsg(t("checkout.error"));
          }
        };

        // Paddle.Initialize() may only be called once per page load; subsequent
        // SPA navigations must use Paddle.Update() to refresh eventCallback/pwCustomer.
        if (window.Paddle.Initialized) {
          window.Paddle.Update({
            ...(paddleCustomerId ? { pwCustomer: { id: paddleCustomerId } } : {}),
            eventCallback: handlePaddleEvent,
          });
        } else {
          window.Paddle.Initialize({
            token,
            ...(paddleCustomerId ? { pwCustomer: { id: paddleCustomerId } } : {}),
            eventCallback: handlePaddleEvent,
          });
        }

        // DISABLED_CREDITS_PAGE: was /credits?success=1
        const successPath = guestId ? guestDonePath : "/dashboard?payment=success";
        window.Paddle.Checkout.open({
          items: [{ priceId, quantity: 1 }],
          customer: email ? { email } : undefined,
          customData: guestId ? { guestId, planId } : { userId, planId },
          settings: {
            successUrl: `${window.location.origin}${successPath}`,
            displayMode: "overlay",
            theme: "light",
          },
        });

        trackCheckoutStarted(planId);
      } catch (err) {
        if (cancelled) return;
        console.error("[checkout] Failed to initialize:", err);
        setStatus("error");
        setErrorMsg(t("checkout.error"));
      }
    };

    initCheckout();
    return () => {
      cancelled = true;
    };
  }, [params, router, t]);

  if (status === "error") {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: "1rem" }}>
        <p style={{ color: "var(--danger)", fontSize: "1.1rem" }}>{errorMsg}</p>
        <button
          // DISABLED_CREDITS_PAGE: was /credits
          onClick={() => router.replace(isGuestParam ? "/objednat" : "/dashboard")}
          style={{ padding: "0.6rem 1.5rem", background: "var(--accent)", color: "var(--accent-button-text)", border: "none", borderRadius: "8px", cursor: "pointer" }}
        >
          {t("checkout.back")}
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
      <div style={{ textAlign: "center", gap: "1rem", display: "flex", flexDirection: "column" }}>
        <div style={{ width: "40px", height: "40px", border: "3px solid var(--border)", borderTopColor: "var(--accent)", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto" }} />
        <p style={{ color: "var(--text-muted)", fontSize: "0.95rem" }}>{t("checkout.loading")}</p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }} />
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
