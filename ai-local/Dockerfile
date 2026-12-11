# Self-hosted, OpenAI-compatible inference server for Danial Legal Assistant.
# The model is downloaded by llama.cpp at startup; no third-party inference API is used.
FROM ghcr.io/ggml-org/llama.cpp:server

ENV MODEL_REPO=bartowski/Qwen2.5-7B-Instruct-GGUF
ENV MODEL_FILE=Qwen2.5-7B-Instruct-Q4_K_M.gguf
ENV PORT=8080

EXPOSE 8080

CMD ["sh", "-lc", "test -n \"$DANIAL_LOCAL_AI_TOKEN\" || (echo 'DANIAL_LOCAL_AI_TOKEN is required' >&2; exit 1); exec llama-server --hf-repo \"$MODEL_REPO\" --hf-file \"$MODEL_FILE\" --host 0.0.0.0 --port \"$PORT\" --ctx-size 8192 --n-predict 2048 --api-key \"$DANIAL_LOCAL_AI_TOKEN\""]
