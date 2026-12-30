FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

COPY package.json ./
COPY lib ./lib
COPY public ./public
COPY data ./data
COPY server.mjs ./

RUN addgroup -g 10001 -S appuser \
    && adduser -u 10001 -S -G appuser -H -D appuser \
    && chown -R 10001:10001 /app
USER 10001:10001

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/api/data || exit 1

CMD ["node", "server.mjs"]
