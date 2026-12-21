import { NextResponse } from "next/server";
import { getUserOffice } from "@/lib/supabase/office";

export const dynamic = "force-dynamic";

type Provider = "grok" | "groq" | "sambanova" | "openai";

function getProviderConfig() {
  const providers: Array<{
    id: Provider;
    label: string;
    configured: boolean;
    model: string;
    endpoint: string;
    key: string;
  }> = [
    {
      id: "grok",
      label: "Grok (xAI)",
      configured: Boolean(process.env.GROK_API_KEY || process.env.XAI_API_KEY),
      model: process.env.GROK_MODEL || process.env.XAI_MODEL || "grok-4.7",
      endpoint: "https://api.grok.com/v1/models",
      key: process.env.GROK_API_KEY || process.env.XAI_API_KEY || "",
    },
    {
      id: "groq",
      label: "Groq",
      configured: Boolean(process.env.GROQ_API_KEY),
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      endpoint: "https://api.groq.com/openai/v1/models",
      key: process.env.GROQ_API_KEY || "",
    },
    {
      id: "sambanova",
      label: "SambaNova",
      configured: Boolean(process.env.SAMBANOVA_API_KEY),
      model: process.env.SAMBANOVA_MODEL || "Meta-Llama-3.3-70B-Instruct",
      endpoint: "https://api.sambanova.ai/v1/models",
      key: process.env.SAMBANOVA_API_KEY || "",
    },
    {
      id: "openai",
      label: "OpenAI",
      configured: Boolean(process.env.OPENAI_API_KEY),
      model: process.env.OPENAI_MODEL || "gpt-6.1-sol",
      endpoint: "https://api.openai.com/v1/models",
      key: process.env.OPENAI_API_KEY || "",
    },
  ];

  const active = providers.find((provider) => provider.configured) ?? null;
  const fallbacks = active
    ? providers.slice(providers.findIndex((provider) => provider.id === active.id) + 1).filter((provider) => provider.configured)
    : [];

  return {
    providers: providers.map(({ id, label, configured, model }) => ({ id, label, configured, model })),
    activeProvider: active ? { id: active.id, label: active.label, model: active.model } : null,
    fallbackProviders: fallbacks.map(({ id, label, model }) => ({ id, label, model })),
    selectionOrder: ["Grok (xAI)", "Groq", "SambaNova", "OpenAI"],
    localModel: {
      integrated: false,
      label: "Qwen / KoboldCpp محلی",
      detail: "در مسیر تولید پاسخ فعلی وب‌اپ متصل نیست؛ وجود نصب محلی به معنی اتصال وب‌اپ نیست.",
    },
    webSearch: { configured: Boolean(process.env.FIRECRAWL_API_KEY) },
  };
}

export async function GET() {
  const context = await getUserOffice();
  if (!context.office || (context.role !== "owner" && context.role !== "admin")) {
    return NextResponse.json({ error: "دسترسی به مرکز مدیریت هوش مصنوعی فقط برای مالک و مدیر دفتر مجاز است." }, { status: 403 });
  }

  return NextResponse.json(getProviderConfig(), {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function POST() {
  const context = await getUserOffice();
  if (!context.office || (context.role !== "owner" && context.role !== "admin")) {
    return NextResponse.json({ error: "دسترسی به آزمون اتصال فقط برای مالک و مدیر دفتر مجاز است." }, { status: 403 });
  }

  const config = getProviderConfig();
  const active = config.activeProvider;
  if (!active) {
    return NextResponse.json({
      ok: false,
      status: "not_configured",
      message: "هیچ ارائه‌دهنده‌ای در مسیر فعلی دستیار پیکربندی نشده است.",
    }, { status: 200 });
  }

  const provider = active.id === "grok"
    ? { endpoint: "https://api.grok.com/v1/models", key: process.env.GROK_API_KEY || process.env.XAI_API_KEY || "" }
    : active.id === "groq"
      ? { endpoint: "https://api.groq.com/openai/v1/models", key: process.env.GROQ_API_KEY || "" }
      : active.id === "sambanova"
        ? { endpoint: "https://api.sambanova.ai/v1/models", key: process.env.SAMBANOVA_API_KEY || "" }
        : { endpoint: "https://api.openai.com/v1/models", key: process.env.OPENAI_API_KEY || "" };

  const started = Date.now();
  try {
    const response = await fetch(provider.endpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${provider.key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return NextResponse.json({
        ok: false,
        status: response.status === 401 || response.status === 403 ? "authentication_failed" : "provider_error",
        provider: active.label,
        model: active.model,
        httpStatus: response.status,
        latencyMs: Date.now() - started,
        message: response.status === 401 || response.status === 403
          ? "ارائه‌دهنده کلید فعلی را نپذیرفت؛ مقدار کلید نمایش داده نمی‌شود."
          : "ارائه‌دهنده به درخواست فهرست مدل‌ها پاسخ موفق نداد.",
      });
    }

    const models = Array.isArray(payload?.data) ? payload.data : [];
    const modelAvailable = models.some((item: { id?: string }) => item?.id === active.model);
    return NextResponse.json({
      ok: true,
      status: "authenticated",
      provider: active.label,
      model: active.model,
      modelListed: modelAvailable,
      modelListCount: models.length,
      httpStatus: response.status,
      latencyMs: Date.now() - started,
      message: modelAvailable
        ? "احراز هویت API موفق است و شناسه مدل در فهرست قابل دسترس دیده شد. تولید پاسخ واقعی جداگانه آزموده نشده است."
        : "احراز هویت API موفق است، اما شناسه مدل انتخاب‌شده در فهرست برگشتی دیده نشد؛ دسترسی مدل باید جداگانه بررسی شود.",
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json({
      ok: false,
      status: timedOut ? "timeout" : "network_error",
      provider: active.label,
      model: active.model,
      latencyMs: Date.now() - started,
      message: timedOut ? "مهلت آزمون اتصال به پایان رسید." : "ارتباط شبکه با ارائه‌دهنده برقرار نشد.",
    });
  }
}
