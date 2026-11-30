FROM node:22-alpine
RUN apk add --no-cache openssl

EXPOSE 3000

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json* ./

RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Generate the Prisma Client for this image (no database connection needed).
RUN npx prisma generate

RUN npm run build

# On start, "docker-start" runs "prisma migrate deploy" (applies pending
# migrations to the database from DATABASE_URL, never resets data) and then
# starts the server. DATABASE_URL must be set as a runtime environment variable.

CMD ["npm", "run", "docker-start"]
