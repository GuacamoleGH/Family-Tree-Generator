FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY scripts/setup.mjs scripts/setup.mjs
RUN npm run setup && ./.tools/pocketbase --version
COPY tsconfig.json vite.config.ts index.html ./
COPY src/ src/
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production PRODUCTION=true
WORKDIR /app
RUN mkdir -m 0700 pb_data geo_data && chown node:node pb_data geo_data
COPY --from=build /build/dist ./dist
COPY --from=build --chmod=0555 /build/.tools/pocketbase ./pocketbase
COPY --from=build /build/node_modules/fflate ./node_modules/fflate
COPY pb_migrations/ pb_migrations/
COPY pb_hooks/ pb_hooks/
COPY scripts/config.mjs scripts/production.mjs scripts/restore.mjs scripts/geonames.mjs scripts/
USER node
RUN test -w pb_data && test -s dist/index.html && ./pocketbase --version \
    && node --input-type=module -e "await import('./scripts/production.mjs'); await import('./scripts/restore.mjs')"
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=5 \
  CMD ["wget", "-q", "-T", "4", "-O", "/dev/null", "http://127.0.0.1:8090/api/health"]
CMD ["node", "scripts/production.mjs"]
