export type AssistantProvider = "grok" | "danial-local" | "groq" | "sambanova" | "openai";
export type AssistantRuntimeConfig = {
  provider: AssistantProvider | null;
  model: string | null;
  localAiBaseUrl: string;
  localAiToken: string;
  configuredProviders: Array<{ provider: AssistantProvider; model: string; label: string }>;
};

function safeLocalAiUrl() {
  const token = process.env.DANIAL_LOCAL_AI_TOKEN?.trim() || "";
  let baseUrl = "";
  try {
    const configuredUrl = process.env.DANIAL_LOCAL_AI_URL?.trim();
    if (configuredUrl) {
      const parsed = new URL(configuredUrl);
      if (parsed.protocol === "https:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
        baseUrl = parsed.toString().replace(/\/$/, "");
      }
    }
  } catch {
    baseUrl = "";
  }
  return { token, baseUrl };
}

/** Single source of truth for provider order, model defaults and status reporting. */
export function getAssistantRuntimeConfig(): AssistantRuntimeConfig {
  const local = safeLocalAiUrl();
  const configuredProviders: AssistantRuntimeConfig["configuredProviders"] = [];

  if (process.env.GROK_API_KEY?.trim()) {
    configuredProviders.push({ provider: "grok", model: process.env.GROK_MODEL?.trim() || "grok-4.7", label: "Grok (xAI)" });
  }
  if (local.baseUrl && local.token) {
    configuredProviders.push({ provider: "danial-local", model: process.env.DANIAL_LOCAL_AI_MODEL?.trim() || "Qwen2.5-7B-Instruct", label: "موتور محلی دانیال" });
  }
  if (process.env.GROQ_API_KEY?.trim()) {
    configuredProviders.push({ provider: "groq", model: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b", label: "Groq" });
  }
  if (process.env.SAMBANOVA_API_KEY?.trim()) {
    configuredProviders.push({ provider: "sambanova", model: process.env.SAMBANOVA_MODEL?.trim() || "Meta-Llama-3.3-70B-Instruct", label: "SambaNova" });
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    configuredProviders.push({ provider: "openai", model: process.env.OPENAI_MODEL?.trim() || "gpt-6.2-sol", label: "OpenAI" });
  }

  const selected = configuredProviders[0];
  return {
    provider: selected?.provider ?? null,
    model: selected?.model ?? null,
    localAiBaseUrl: local.baseUrl,
    localAiToken: local.token,
    configuredProviders,
  };
}

export function assistantProviderLabel(provider: AssistantProvider | null): string {
  switch (provider) {
    case "grok": return "Grok (xAI)";
    case "danial-local": return "موتور محلی دانیال";
    case "groq": return "Groq";
    case "sambanova": return "SambaNova";
    case "openai": return "OpenAI";
    default: return "پیکربندی نشده";
  }
}
