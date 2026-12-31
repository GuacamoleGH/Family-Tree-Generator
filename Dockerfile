FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY scripts/setup.mjs scripts/setup.mjs
RUN npm run setup
COPY tsconfig.json vite.config.ts playwright.config.ts index.html ./
COPY src/ src/
RUN npm run build

FROM node:24-alpine
WORKDIR /app
RUN mkdir pb_data && chown node:node pb_data
COPY --from=build /build/dist ./dist
COPY --from=build /build/.tools/pocketbase ./pocketbase
COPY --from=build /build/node_modules/fflate ./node_modules/fflate
COPY pb_migrations/ pb_migrations/
COPY pb_hooks/ pb_hooks/
COPY scripts/restore.mjs scripts/production.mjs scripts/
USER node
EXPOSE 8090
CMD ["node","scripts/production.mjs"]
