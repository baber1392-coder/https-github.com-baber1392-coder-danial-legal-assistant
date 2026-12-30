# Cloudflare Edge staging for Danial

This isolated Worker proxies to the existing Render Next.js service. It does not change production DNS, Render settings, Supabase, or the existing production Worker.

- Source: cloudflare/worker.js
- Config: wrangler.toml
- Worker name: danial-edge-staging-2026-12-31
- workers.dev enabled; no custom-domain or route declaration.
- HTTPS-only upstream.
- No secrets are embedded in source.
- Authorization and cookies are forwarded to the application; Render remains responsible for authentication and office-level authorization.
- Responses are marked no-store; case/session content is not cached.

## Staging checks
1. Deploy only this staging Worker.
2. Check /_edge/health, /api/health, and the sign-in page.
3. Check an unauthenticated protected endpoint returns the application's expected 401/redirect.
4. Check a nonexistent path returns the upstream 404.
5. Do not use real client files or case records.
6. Do not attach justi.ir or change production DNS until tests pass and production cutover is separately approved.

This is an edge gateway, not an AI model or a replacement for Danial MCP. Legal workflows and MCP tools continue to run in the Render application.
