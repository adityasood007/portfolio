FROM node:22-alpine

ENV NODE_ENV=production
ENV PORT=8080

WORKDIR /app

# Install production dependencies only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy backend source and bundled fallback CV PDF owned by non-root user
COPY --chown=node:node server ./server

# Run as non-root user
USER node

EXPOSE 8080

CMD ["node", "server/index.js"]
