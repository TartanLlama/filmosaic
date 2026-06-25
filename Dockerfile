# ---- Build stage ----
FROM node:24-alpine AS build

WORKDIR /usr/local/app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy source
COPY . .

# ---- Runtime stage ----
FROM node:24-alpine

RUN apk add --no-cache fontconfig ttf-dejavu

WORKDIR /usr/local/app

COPY --from=build /usr/local/app /usr/local/app

ENV NODE_ENV=production
ENV FILMOSAIC_PORT=3890

EXPOSE 3890
CMD ["node", "dist/index.js"]