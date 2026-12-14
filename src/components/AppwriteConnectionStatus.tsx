"use client";

import { useEffect, useState } from "react";
import { pingAppwrite } from "@/lib/appwrite";

type Status = "checking" | "connected" | "error";

export default function AppwriteConnectionStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let active = true;

    pingAppwrite()
      .then(() => {
        if (active) setStatus("connected");
        console.info("[Appwrite] Connection successful.");
      })
      .catch((error: unknown) => {
        if (active) setStatus("error");
        console.error("[Appwrite] Connection failed:", error);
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
