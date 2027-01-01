# Owner-only site diagnostics

Web app release target: 1.2.0.

When an authenticated owner or admin asks the assistant about site structure, version, access, integrations, or health, the chat route gathers a bounded diagnostic snapshot.

Checks:
- Supabase: verifies the authenticated session can read the active office row.
- OCR worker: performs a live GET /health check and reports Tesseract language/self-test status.
- Appwrite: calls the configured project's databases endpoint and distinguishes a paused project from authentication/permission failures.
- Dropbox and Slack: checks whether per-office integration records exist; this is not a token-validity test.
- Firecrawl, Cloudflare, and MCP: reports configuration presence only unless a separate live test is explicitly implemented.

Security:
- Diagnostic context is only added for owner/admin roles.
- No API keys, bearer tokens, cookies, document contents, or client records are returned.
- Case access continues to use the authenticated Supabase session, active office scope, and RLS.
- A configured environment variable is not evidence that the remote service is healthy.
