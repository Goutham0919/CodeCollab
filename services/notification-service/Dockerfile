FROM node:20-alpine AS base
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

FROM base AS deps
COPY package*.json ./
RUN npm ci --omit=dev

FROM base AS final
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
RUN chown -R appuser:appgroup /app
USER appuser
EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=5s \
  CMD wget -qO- http://localhost:3005/health || exit 1
CMD ["node", "src/index.js"]
