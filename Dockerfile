FROM node:20-alpine

WORKDIR /app

# Bağımlılık katmanını önbelleğe almak için önce package dosyalarını kopyala
COPY package*.json ./
RUN npm install --omit=dev

# Sadece gerekli uygulama dosyalarını imaja dahil et
COPY server.js ./
COPY src ./src
COPY public ./public

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.js"]
