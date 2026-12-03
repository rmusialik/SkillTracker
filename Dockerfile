FROM node:22-slim AS builder

WORKDIR /app
ENV HUSKY=0

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV HUSKY=0

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
RUN mkdir -p /app/data && chown -R node:node /app

USER node
EXPOSE 4000

CMD ["node", "dist/course-tracker/server/server.mjs"]
