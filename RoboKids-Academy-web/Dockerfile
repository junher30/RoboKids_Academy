FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG API_URL=http://api:3101
ENV API_URL=$API_URL
# «venta»: muestra el aviso de datos ficticios y evita que los buscadores indexen el sitio.
ARG NEXT_PUBLIC_MODO_DEMO=
ENV NEXT_PUBLIC_MODO_DEMO=$NEXT_PUBLIC_MODO_DEMO
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3100
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3100
CMD ["node", "server.js"]
