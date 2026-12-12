# Optional hosted model gateway

This Docker service is an optional deployment for operators who already have a compatible host. It is not required for the free Windows 8 local setup.

The recommended no-subscription path for the user's Windows 8 / 8 GB RAM computer is documented in `local-windows8/README.fa.md`. It uses KoboldCpp and a Qwen2.5-1.5B-Instruct Q4_K_M model locally.

Do not deploy this Docker service to a paid host unless the owner has reviewed and approved the recurring price. A Render-hosted server cannot reach `localhost` on the user's home computer. Do not configure `DANIAL_LOCAL_AI_URL` to a private PC address and expect the Render server to reach it.

If this optional service is used on a separately managed host, keep `DANIAL_LOCAL_AI_TOKEN` in server-side secret settings, require HTTPS, and do not expose the model endpoint publicly without access control.
