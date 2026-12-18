FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json server.js index.html app.js styles.css admin.html admin.js uftb-mark.png ./
USER node
EXPOSE 3000
CMD ["npm", "start"]
