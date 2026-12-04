FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3000 INVENTORY_STORAGE=postgres
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.cjs postgres.cjs grid.js grid.css inline.js customers.cjs ./
USER node
EXPOSE 3000
CMD ["node", "server.cjs"]
