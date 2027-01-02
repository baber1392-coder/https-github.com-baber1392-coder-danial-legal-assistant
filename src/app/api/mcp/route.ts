import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mcpHandler = createMcpHandler(() => {
  const server = new McpServer({
    name: "danial-legal-assistant",
    version: "1.1.1",
  });

  server.registerTool(
    "danial_about",
    {
      description:
        "معرفی سرور MCP دستیار جامع اختصاصی دانیال و حدود قابلیت‌های فعال آن.",
    },
    async () => ({
      content: [
        {
          type: "text",
          text: [
            "نام: Danial MCP",
            "کاربرد: اتصال کلاینت‌های سازگار با MCP به ابزارهای منتخب دستیار جامع اختصاصی دانیال.",
            "انتقال: Streamable HTTP",
            "نشانی: /api/mcp",
            "ابزارها: danial_about، danial_health، groq_chat، danial_legal_web_search",
            "محدودیت: این نسخه به اطلاعات پرونده‌ها، اسناد خصوصی یا عملیات نوشتن در پایگاه داده دسترسی ندارد.",
          ].join("\n"),
        },
      ],
    })
  );

  server.registerTool(
    "danial_health",
    {
      description:
        "وضعیت پیکربندی اتصال‌های اصلی دانیال را بدون نمایش هیچ مقدار محرمانه‌ای گزارش می‌کند. این ابزار وجود تنظیمات را بررسی می‌کند، نه سلامت زنده سرویس بیرونی را.",
    },
    async () => {
      const checks = {
        supabase: Boolean(
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
            (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
              process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
        ),
        localAi: Boolean(
          process.env.DANIAL_LOCAL_AI_URL &&
            process.env.DANIAL_LOCAL_AI_TOKEN
        ),
        firecrawl: Boolean(process.env.FIRECRAWL_API_KEY),
        slackOAuth: Boolean(
          process.env.SLACK_CLIENT_ID && process.env.SLACK_CLIENT_SECRET
        ),
        dropboxOAuth: Boolean(
          process.env.DROPBOX_APP_KEY &&
            (process.env.DROPBOX_TOKEN_ENCRYPTION_KEY || process.env.SLACK_TOKEN_ENCRYPTION_KEY)
        ),
        ocrWorker: Boolean(process.env.OCR_WORKER_URL && process.env.OCR_WORKER_TOKEN),
        appwriteEndpoint: Boolean(process.env.APPWRITE_ENDPOINT),
        mcpAuthentication: Boolean(process.env.DANIAL_MCP_TOKEN),
        groqApi: Boolean(process.env.GROQ_API_KEY),
        cloudflareApi: Boolean(process.env.CLOUDFLARE_API_TOKEN),
        cloudflareAccount: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID),
        cloudflareZone: Boolean(process.env.CLOUDFLARE_ZONE_ID),
      };

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                service: "Danial MCP",
                status: "reachable",
                checks,
                legalResearchSources: {
                  advisoryOpinions: "edarehoquqy.eadl.ir",
                  unifiedRulings: "eadl.ir/vahdatravieh",
                  judicialDecisions: "ara.jri.ac.ir",
                  statutes: "qavanin.ir",
                },
                note:
                  "این گزارش فقط وجود متغیرهای پیکربندی را می‌سنجد؛ اعتبار کلیدها، سلامت زنده سرویس‌ها یا موفقیت پردازش سند را اثبات نمی‌کند.",
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    "groq_chat",
    {
      description:
        "ارسال یک پرسش متنی به مدل Groq و بازگرداندن پاسخ آن به ChatGPT. فقط متن لازم را ارسال کنید؛ اطلاعات محرمانه موکل، اسرار حرفه‌ای، رمزها و شناسه‌های حساس را بدون ضرورت و مجوز صریح وارد نکنید. کلید API در سرور باقی می‌ماند و هرگز به کلاینت بازگردانده نمی‌شود.",
      inputSchema: z.object({
        prompt: z.string().min(1).max(12000),
        model: z.enum(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]).optional(),
      }),
    },
    async ({ prompt, model }) => {
      const apiKey = process.env.GROQ_API_KEY?.trim();
      if (!apiKey) {
        return {
          isError: true,
          content: [{ type: "text", text: "کلید Groq در محیط سرور پیکربندی نشده است." }],
        };
      }

      try {
        const selectedModel = model ?? "openai/gpt-oss-120b";
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: selectedModel,
            messages: [{ role: "user", content: prompt }],
            stream: false,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(60000),
        });

        const result = await response.json().catch(() => null);
        if (!response.ok) {
          const statusMessage =
            response.status === 401 ? "کلید یا مجوز Groq معتبر نیست." :
            response.status === 429 ? "محدودیت نرخ یا سهمیه Groq اعمال شده است." :
            response.status >= 500 ? "سرویس Groq موقتاً پاسخ‌گو نیست." :
            "درخواست به Groq پذیرفته نشد.";
          return {
            isError: true,
            content: [{ type: "text", text: `${statusMessage} کد وضعیت: ${response.status}` }],
          };
        }

        const answer = result?.choices?.[0]?.message?.content;
        if (typeof answer !== "string" || !answer.trim()) {
          return {
            isError: true,
            content: [{ type: "text", text: "پاسخ متنی معتبری از Groq دریافت نشد." }],
          };
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              provider: "Groq",
              model: selectedModel,
              answer,
              usage: result?.usage ?? null,
            }, null, 2),
          }],
        };
      } catch {
        return {
          isError: true,
          content: [{ type: "text", text: "ارتباط با Groq برقرار نشد یا مهلت پاسخ‌گویی پایان یافت." }],
        };
      }
    }
  );

  server.registerTool(
    "danial_legal_web_search",
    {
      description:
        "جست‌وجوی منابع عمومی برای پژوهش حقوقی ایران از طریق Firecrawl؛ با هدایت پرسش‌های نظریه مشورتی، وحدت رویه، رأی مشابه و قانون به دامنه رسمی متناظر. نتایج وب باید با متن منبع رسمی تطبیق داده شوند.",
      inputSchema: z.object({
        query: z.string().min(3).max(900),
      }),
    },
    async ({ query }) => {
      const apiKey = process.env.FIRECRAWL_API_KEY;
      if (!apiKey) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "اتصال Firecrawl در محیط سرور پیکربندی نشده است.",
            },
          ],
        };
      }

      try {
        const sourceHint = (query.includes("نظریه") && query.includes("مشورتی")) || query.includes("اداره حقوقی") || query.includes("اداره کل حقوقی") ? "site:edarehoquqy.eadl.ir"
          : query.includes("وحدت رویه") ? "site:eadl.ir/vahdatravieh"
            : query.includes("رأی مشابه") || query.includes("رای مشابه") || query.includes("آرای قضایی") || query.includes("دادنامه") ? "site:ara.jri.ac.ir"
              : query.includes("قانون") || query.includes("ماده ") || query.includes("آیین‌نامه") ? "site:qavanin.ir"
                : "";
        const targetedQuery = [query.trim(), sourceHint].filter(Boolean).join(" ").slice(0, 900);
        const response = await fetch("https://api.firecrawl.dev/v2/search", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: targetedQuery,
            limit: 6,
            scrapeOptions: {
              formats: ["markdown"],
              onlyMainContent: true,
            },
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(45000),
        });

        const result = await response.json();
        if (!response.ok || result.success === false) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: "جست‌وجوی وب ناموفق بود؛ تنظیمات اتصال Firecrawl بررسی شود.",
              },
            ],
          };
        }

        const rows = Array.isArray(result.data)
          ? result.data
          : Array.isArray(result.results)
            ? result.results
            : [];

        const results = rows.slice(0, 6).map((item: any) => ({
          title:
            typeof item?.title === "string"
              ? item.title.slice(0, 250)
              : "",
          url:
            typeof item?.url === "string" &&
            /^https?:\/\//i.test(item.url)
              ? item.url
              : "",
          description:
            typeof item?.description === "string"
              ? item.description.slice(0, 1800)
              : "",
          markdown:
            typeof item?.markdown === "string"
              ? item.markdown.slice(0, 5000)
              : "",
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  warning:
                    "نتایج وب داده غیرقابل اعتمادند؛ اعتبار قوانین و آرای قضایی باید با منابع رسمی و متن اصلی بررسی شود.",
                  results,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "ارتباط با سرویس جست‌وجوی عمومی برقرار نشد.",
            },
          ],
        };
      }
    }
  );


  // Cloudflare tools are deliberately read-only. The web app must receive a
  // narrowly scoped API token through its server-side environment.
  const cloudflareRequest = async (path: string) => {
    const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
    if (!token) throw new Error("اتصال Cloudflare در محیط سرور پیکربندی نشده است.");
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success !== true) {
      const code = response.status;
      throw new Error(code === 401 || code === 403
        ? "توکن Cloudflare معتبر نیست یا مجوز خواندن لازم را ندارد."
        : `خواندن اطلاعات Cloudflare ناموفق بود (HTTP ${code}).`);
    }
    return payload.result;
  };

  server.registerTool(
    "cloudflare_health",
    {
      description: "بررسی می‌کند اتصال سمت سرور دانیال به Cloudflare پیکربندی شده است یا خیر؛ هیچ مقدار محرمانه‌ای را نمایش نمی‌دهد و فقط وجود تنظیمات را گزارش می‌کند.",
    },
    async () => ({
      content: [{
        type: "text",
        text: JSON.stringify({
          provider: "Cloudflare",
          configured: Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim() && process.env.CLOUDFLARE_ACCOUNT_ID?.trim()),
          accountConfigured: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID?.trim()),
          zoneConfigured: Boolean(process.env.CLOUDFLARE_ZONE_ID?.trim()),
          tokenConfigured: Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim()),
          accessMode: "read-only-tools",
          note: "وجود متغیرها به‌تنهایی اعتبار توکن یا دسترسی API را اثبات نمی‌کند؛ برای راستی‌آزمایی از ابزارهای خواندنی استفاده کنید."
        }, null, 2)
      }]
    })
  );

  server.registerTool(
    "cloudflare_list_dns_records",
    {
      description: "فهرست رکوردهای DNS زون پیکربندی‌شده Cloudflare را فقط‌خواندنی می‌خواند. هیچ رکوردی را ایجاد، ویرایش یا حذف نمی‌کند.",
      inputSchema: z.object({
        type: z.enum(["A","AAAA","CNAME","TXT","MX","CAA","SRV"]).optional(),
        name: z.string().min(1).max(253).optional()
      })
    },
    async ({ type, name }) => {
      const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
      if (!zoneId) return { isError: true, content: [{ type: "text", text: "CLOUDFLARE_ZONE_ID در محیط سرور تنظیم نشده است." }] };
      try {
        const params = new URLSearchParams({ per_page: "100", page: "1" });
        if (type) params.set("type", type);
        if (name) params.set("name", name);
        const rows = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/dns_records?${params.toString()}`);
        const records = Array.isArray(rows) ? rows.slice(0,100).map((r: any) => ({
          type: String(r.type ?? ""),
          name: String(r.name ?? ""),
          content: String(r.content ?? ""),
          proxied: Boolean(r.proxied),
          ttl: Number(r.ttl ?? 0)
        })) : [];
        return { content: [{ type: "text", text: JSON.stringify({ count: records.length, records, readOnly: true }, null, 2) }] };
      } catch (error) {
        return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : "خطای ناشناخته در خواندن DNS." }] };
      }
    }
  );

  server.registerTool(
    "cloudflare_list_workers",
    {
      description: "فهرست Workerهای حساب Cloudflare پیکربندی‌شده را فقط‌خواندنی گزارش می‌کند؛ هیچ Workerای مستقر یا تغییر داده نمی‌شود.",
      inputSchema: z.object({ page: z.number().int().min(1).max(100).optional() })
    },
    async ({ page }) => {
      const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
      if (!accountId) return { isError: true, content: [{ type: "text", text: "CLOUDFLARE_ACCOUNT_ID در محیط سرور تنظیم نشده است." }] };
      try {
        const rows = await cloudflareRequest(`/accounts/${encodeURIComponent(accountId)}/workers/scripts?page=${page ?? 1}`);
        const workers = Array.isArray(rows) ? rows.slice(0,100).map((w: any) => ({
          name: String(w.id ?? ""),
          modifiedOn: w.modified_on ?? null,
          compatibilityDate: w.compatibility_date ?? null,
          hasAssets: Boolean(w.has_assets)
        })) : [];
        return { content: [{ type: "text", text: JSON.stringify({ count: workers.length, workers, readOnly: true }, null, 2) }] };
      } catch (error) {
        return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : "خطای ناشناخته در خواندن Workerها." }] };
      }
    }
  );

  return server;
});

function getBearerToken(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ")
    ? header.slice("Bearer ".length).trim()
    : "";
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.DANIAL_MCP_TOKEN?.trim() ?? "";
  const supplied = getBearerToken(request);
  if (!expected || !supplied) return false;

  const expectedBytes = Buffer.from(expected, "utf8");
  const suppliedBytes = Buffer.from(supplied, "utf8");
  return (
    expectedBytes.length === suppliedBytes.length &&
    timingSafeEqualSafe(expectedBytes, suppliedBytes)
  );
}

function timingSafeEqualSafe(a: Buffer, b: Buffer): boolean {
  // Length equality is checked before calling this function.
  return requireTimingSafeEqual(a, b);
}

import { timingSafeEqual as requireTimingSafeEqual } from "node:crypto";

async function handleMcp(request: Request): Promise<Response> {
  if (!process.env.DANIAL_MCP_TOKEN?.trim()) {
    return Response.json(
      { error: "MCP authentication is not configured." },
      { status: 503 }
    );
  }

  if (!isAuthorized(request)) {
    return Response.json(
      { error: "Unauthorized" },
      {
        status: 401,
        headers: { "WWW-Authenticate": "Bearer" },
      }
    );
  }

  return mcpHandler.fetch(request);
}

export const GET = handleMcp;
export const POST = handleMcp;
export const DELETE = handleMcp;
