# OMNI HMOS — Production Build & Deployment Guide

## 1. Environment Configuration
The compiled production bundle (`dist/`) never relies on Vite development proxies (`vite.config.ts`) or `localhost` / devtunnel targets:
- **`VITE_API_BASE_URL`**: Defaults to `/api/v1` (recommended behind HTTPS reverse proxy such as Nginx or Vercel rewrites so `HttpOnly` JWT cookies and `csrftoken` cookies share origin seamlessly).
- **`VITE_WS_BASE_URL`**: Defaults dynamically to `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`.
- **`VITE_APP_ENV`**: Set to `production` at build time.
- **No Secret Leakage**: Private keys, DB credentials, and Django signing secrets must never use the `VITE_` prefix.

## 2. Docker & Nginx Deployment
- [Dockerfile](Dockerfile) builds `dist/` with Node 20 and serves static assets via `nginx:alpine` using [nginx.conf](nginx.conf).
- [nginx.conf](nginx.conf) configures:
  - `try_files $uri $uri/ /index.html;` SPA fallback routing
  - Immutable 1-year cache headers on `/assets/*`
  - Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`)
- Root [docker-compose.yml](../docker-compose.yml) and [nginx/nginx.conf](../nginx/nginx.conf) route `/api/` to Gunicorn (`backend:8000`) and `/ws/` to Daphne ASGI (`daphne:8001`).

## 3. Vercel SPA Hosting
- [vercel.json](vercel.json) rewrites all client paths (`/(.*)`) to `/index.html`. Ensure `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` point to the HTTPS/WSS backend domain or Vercel proxy rewrites, and Django `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` authorize the frontend domain.
