# Multi-stage single-service production build for PartRescue
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Build tools required only if better-sqlite3 needs to compile from source
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci || npm install

COPY server ./server
COPY client ./client
RUN npm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/app/server/data/partrescue.db

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/package.json ./server/
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/dist ./client/dist

RUN mkdir -p /app/server/data && chown -R node:node /app/server/data

USER node

EXPOSE 3001

CMD ["npm", "start"]
