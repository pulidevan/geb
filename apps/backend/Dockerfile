# Build context: repository root.
FROM node:24-slim AS build
RUN npm install -g pnpm@9.15.9
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @geb/backend...
WORKDIR /repo/apps/backend
RUN pnpm exec medusa build
# The build output is a standalone app with its own package.json.
WORKDIR /repo/apps/backend/.medusa/server
RUN npm install --omit=dev --no-audit --no-fund

FROM node:24-slim
ENV NODE_ENV=production PORT=9000 MEDUSA_DISABLE_TELEMETRY=true
WORKDIR /app
COPY --from=build /repo/apps/backend/.medusa/server ./
EXPOSE 9000
# Default: serve API + admin. The migrate job overrides this command.
CMD ["npx", "medusa", "start"]
