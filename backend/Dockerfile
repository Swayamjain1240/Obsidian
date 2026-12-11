# Production image for the Obsidian API.
# Build from the repository root: docker build -f backend/Dockerfile -t obsidian-backend .
FROM node:22.19.0-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace @obsidian/backend --include-workspace-root=false --no-audit --no-fund

FROM dependencies AS build
COPY backend/tsconfig.json backend/
COPY backend/src backend/src
RUN npm run build --workspace @obsidian/backend

FROM node:22.19.0-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=4000
ENV SNAPSHOT_ROOT=/data/obsidian-workspaces
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace @obsidian/backend --include-workspace-root=false --omit=dev --no-audit --no-fund \
  && npm cache clean --force \
  && mkdir -p /data/obsidian-workspaces \
  && chown -R node:node /data
COPY --from=build /app/backend/dist backend/dist
USER node
EXPOSE 4000
VOLUME ["/data/obsidian-workspaces"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health/live').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/dist/server.js"]
