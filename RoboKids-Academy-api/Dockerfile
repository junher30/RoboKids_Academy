FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3101
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3101
CMD ["node", "dist/src/main.js"]
