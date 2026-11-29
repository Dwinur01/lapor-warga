FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY web/package.json ./web/
RUN npm ci --workspace=server

COPY server ./server
RUN npx prisma generate --schema=server/prisma/schema.prisma
RUN npm run build --workspace=server

FROM node:20-alpine AS runner
WORKDIR /app/server
ENV NODE_ENV=production

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/server/package.json ./package.json
COPY --from=builder /app/server/dist ./dist
COPY --from=builder /app/server/prisma ./prisma
RUN mkdir -p /app/server/uploads

EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy --schema=prisma/schema.prisma && node dist/server.js"]
