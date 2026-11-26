FROM node:22-alpine

WORKDIR /app
RUN corepack enable

COPY . .
RUN pnpm install --frozen-lockfile

RUN pnpm build

ENV NODE_ENV=production
EXPOSE 3000
USER node
CMD ["node", "dist/main"]
