FROM node:24-alpine
WORKDIR /app
COPY . .
RUN npm install
EXPOSE ${PORT}
CMD ["npm", "start"]
