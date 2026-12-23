FROM node:22.23.1-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY data/transactions.json data/extracted-reports.json ./data/
COPY data/source-reports ./data/source-reports
RUN npm run import && chown -R node:node /app
USER node
ENV HOST=0.0.0.0 PORT=3333
EXPOSE 3333
CMD ["npm","run","serve"]
