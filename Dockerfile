FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000
ENV DATABASE_PATH=/app/data/app.db

EXPOSE 3000

CMD ["npm", "start"]
