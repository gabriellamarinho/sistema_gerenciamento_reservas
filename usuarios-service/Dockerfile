FROM node:22-slim

WORKDIR /usuarios-service

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 3000  

CMD ["node", "server.js"]
