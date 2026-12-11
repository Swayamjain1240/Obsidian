# Production image for the Obsidian web app.
# Build from the repository root: docker build -f frontend/Dockerfile -t obsidian-frontend .
FROM node:22.19.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
RUN npm ci --workspace @obsidian/frontend --include-workspace-root=false --no-audit --no-fund
COPY frontend frontend
RUN npm run build --workspace @obsidian/frontend

FROM nginx:1.27-alpine
# Same-origin API proxy keeps the session cookie first-party.
ENV BACKEND_UPSTREAM=backend:4000
COPY infra/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --quiet --spider http://127.0.0.1/ || exit 1
