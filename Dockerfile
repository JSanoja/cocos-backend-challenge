# One Dockerfile, two images: `--target core-api` and `--target bff` (ADR-019).
# No .env inside the image: variables arrive at runtime from docker compose.

ARG NODE_IMAGE=node:26-alpine

# ---- build: compile both apps with the dev toolchain -------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY apps ./apps
COPY libs ./libs
RUN npm run build

# ---- deps: production node_modules only (webpack keeps them external) --------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- runtime base ------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
USER node

# ---- core-api: TCP microservice, never published outside the compose network -
FROM runtime AS core-api
COPY --from=build --chown=node:node /app/dist/apps/core-api ./dist/apps/core-api
EXPOSE 4001
CMD ["node", "dist/apps/core-api/main.js"]

# ---- bff: the only HTTP entry point --------------------------------------------
FROM runtime AS bff
COPY --from=build --chown=node:node /app/dist/apps/bff ./dist/apps/bff
EXPOSE 3000
CMD ["node", "dist/apps/bff/main.js"]
