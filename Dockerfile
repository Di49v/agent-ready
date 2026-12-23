FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim

WORKDIR /app

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

# Copy workspace manifests first for layer caching
COPY pyproject.toml uv.lock ./
COPY packages/schema/pyproject.toml packages/schema/
COPY packages/runtime-sdk/pyproject.toml packages/runtime-sdk/
COPY packages/test-kit/pyproject.toml packages/test-kit/
COPY apps/mock-store/pyproject.toml apps/mock-store/
COPY apps/control-plane/pyproject.toml apps/control-plane/
COPY apps/agent-service/pyproject.toml apps/agent-service/
COPY apps/gateway/pyproject.toml apps/gateway/

# Copy Python source trees (excludes apps/web)
COPY packages ./packages
COPY apps/mock-store ./apps/mock-store
COPY apps/control-plane ./apps/control-plane
COPY apps/agent-service ./apps/agent-service
COPY apps/gateway ./apps/gateway

RUN uv sync --frozen --no-dev --package agentready-gateway

EXPOSE 8000

CMD ["sh", "-c", "uv run --no-sync --package agentready-gateway uvicorn agentready_gateway.main:app --host 0.0.0.0 --port ${PORT:-8000}"]