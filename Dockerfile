FROM node:20-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

RUN mkdir -p /app/data

ENV PORT=3001
ENV HOST=0.0.0.0
ENV NODE_ENV=production
ENV DB_PATH=/app/data/arixvm.sqlite

EXPOSE 3001

CMD ["node", "app.js"]
