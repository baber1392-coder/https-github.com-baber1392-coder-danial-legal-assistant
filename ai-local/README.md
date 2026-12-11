# Danial Self-Hosted AI

This service runs a quantized Qwen2.5 7B Instruct model using llama.cpp. Inference is performed by this service; it does not call SambaNova, Groq, or another hosted model API.

## Deployment requirements

- A dedicated Docker web service with at least 16 GB RAM recommended for this 7B Q4 model. CPU-only inference works but is slower than a GPU.
- Persistent model cache/storage is strongly recommended. Without it, the model may be downloaded again after a restart or redeploy.
- Set `DANIAL_LOCAL_AI_TOKEN` to a long random secret in the hosting provider's secret environment settings. Never commit it.
- Expose the service on its assigned `PORT`. The llama.cpp server protects its OpenAI-compatible API with the configured API key.

## Connect the Next.js application

Set these server-side environment variables on the existing Danial web service:

- `DANIAL_LOCAL_AI_URL`: HTTPS base URL of this model service, without a trailing path.
- `DANIAL_LOCAL_AI_TOKEN`: the same secret configured on the model service.
- `DANIAL_LOCAL_AI_MODEL`: `Qwen2.5-7B-Instruct`

The application API route keeps Supabase authentication and office-membership authorization. The model service must not be exposed without its API key.

## Important

The existing Render web app currently uses the free plan. That plan is not suitable for hosting a 7B model. Do not deploy this model service on a paid compute plan without reviewing and approving its price. A 16 GB RAM CPU service is the practical starting point; a GPU host will be faster.
