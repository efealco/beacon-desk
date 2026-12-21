# API server image. The web app is static and deployed separately (GitHub Pages or any CDN).
FROM node:22-slim AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build:server

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Workspace manifests are needed so npm can resolve the server's dependency tree.
COPY package.json package-lock.json ./
COPY packages ./packages
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --omit=dev --workspace @beacon/server && npm cache clean --force
COPY --from=build /app/apps/server/dist apps/server/dist
USER node
EXPOSE 8787
CMD ["node", "--enable-source-maps", "apps/server/dist/main.js"]
