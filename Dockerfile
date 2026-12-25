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

RUN chown -R node:node /app
USER node

EXPOSE 8080
CMD ["node", "server.mjs"]
