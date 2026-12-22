"use client";

import { useEffect, useState } from "react";

type Status = "checking" | "connected" | "error";

export default function AppwriteConnectionStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let active = true;

    fetch("/api/integrations/appwrite/status", {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const result = await response.json() as { status?: string; message?: string };
        if (!response.ok || result.status !== "connected") {
          throw new Error(result.message || "Appwrite connection check failed.");
        }
        if (active) setStatus("connected");
        console.info("[Appwrite] Project connection successful.");
      })
      .catch((error: unknown) => {
        if (active) setStatus("error");
        console.error("[Appwrite] Project connection failed:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <span
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: 12,
        left: 12,
        zIndex: 1000,
        padding: "6px 10px",
        borderRadius: 8,
        fontSize: 12,
        background: status === "connected" ? "#e8f7ee" : status === "error" ? "#fdecec" : "#f2f2f2",
        color: status === "connected" ? "#176b37" : status === "error" ? "#9b1c1c" : "#555",
        border: "1px solid currentColor",
      }}
    >
      {status === "connected" ? "Appwrite: متصل" : status === "error" ? "Appwrite: خطا در اتصال" : "Appwrite: در حال بررسی اتصال"}
    </span>
  );
}
