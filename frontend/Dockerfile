# The HMI: Angular built with Node, served by nginx, which also proxies /api and /hubs to the SCADA.
# Build from the repository root:
#   docker build -f frontend/Dockerfile -t scadalab/web:dev .

# ---------- build ----------
FROM node:22-slim AS build
WORKDIR /src
# Corepack takes the pnpm version from package.json ("packageManager").
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NX_DAEMON=false CI=true
RUN corepack enable

# Dependencies first: this layer is reused until the lock file changes.
COPY frontend/package.json frontend/pnpm-lock.yaml frontend/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
# Without the lint that `pnpm build` runs first: that is a check for a developer and CI, not for an image.
RUN pnpm exec nx build api && pnpm exec nx build hmi --excludeTaskDependencies

# ---------- run ----------
FROM nginx:1.30-alpine AS final
COPY frontend/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /src/dist/apps/hmi/browser /usr/share/nginx/html

# nginx.conf keeps the pid and the temporary files in /tmp and listens above 1024, so root is not needed.
EXPOSE 8080
USER nginx
