"use client";

import { useState, useEffect } from "react";
import { useT } from "@/components/LanguageProvider";

/**
 * Verifies real server reachability instead of blindly trusting `navigator.onLine`,
 * which frequently returns false negatives on macOS/Windows with corporate VPNs
 * (FortiClient, Cisco AnyConnect, virtual network interfaces).
 */
async function isServerReachable(parentSignal: AbortSignal): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  const onParentAbort = () => controller.abort();
  parentSignal.addEventListener("abort", onParentAbort, { once: true });

  try {
    await fetch("/api/health", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
    parentSignal.removeEventListener("abort", onParentAbort);
  }
}

export default function OfflineIndicator() {
  const t = useT();
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const lifecycle = new AbortController();

    const verifyConnectivity = async () => {
      if (navigator.onLine) {
        setIsOffline(false);
        return;
      }
      const reachable = await isServerReachable(lifecycle.signal);
      if (!lifecycle.signal.aborted) {
        setIsOffline(!reachable);
      }
    };

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => {
      void verifyConnectivity();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (!navigator.onLine) {
      void verifyConnectivity();
    }

    return () => {
      lifecycle.abort();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[100] flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium fade-in"
      style={{
        background: "var(--danger)",
        color: "#fff",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="1" y1="1" x2="23" y2="23" />
        <path d="M16.72 11.06A10.94 10.94 0 0125 20M5.28 11.06A10.94 10.94 0 0025 20M12 5v14M2 12h2M20 12h2" />
      </svg>
      <span>{t("global.offline")}</span>
      <button
        type="button"
        onClick={() => setIsOffline(false)}
        aria-label="Close"
        className="ml-2 px-1.5 py-0.5 rounded opacity-80 hover:opacity-100 transition-opacity"
      >
        ×
      </button>
    </div>
  );
}
