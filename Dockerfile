# Single-service image: builds the 3D frontend, then serves it from the FastAPI backend.
FROM node:20-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=web /web/dist ./static
# No database URL baked in: set HQ_DATABASE_URL (or DATABASE_URL) on the host for Postgres.
# Without one the app falls back to SQLite at /app/data/hq.db (temporary on Render's free plan).
ENV HQ_STATIC_DIR=/app/static \
    PYTHONUNBUFFERED=1
RUN mkdir -p /app/data
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
