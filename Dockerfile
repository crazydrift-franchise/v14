# ── Stage 1: Build frontend ────────────────────────────────────
FROM node:20-slim AS builder

WORKDIR /app

# Copy package files and install ALL deps (including devDeps for build)
COPY package*.json ./
RUN npm install

# Copy source and build
COPY . .
RUN npm run build

# ── Stage 2: Production server ─────────────────────────────────
FROM node:20-slim AS runner

WORKDIR /app

# Install only production deps
COPY package*.json ./
RUN npm install --omit=dev

# Copy built frontend from builder
COPY --from=builder /app/dist ./dist

# Copy server
COPY server ./server

# Data directory (Timeweb can mount a volume here for persistence)
RUN mkdir -p /app/data

ENV PORT=3000
ENV NODE_ENV=production
ENV DATA_DIR=/app/data

EXPOSE 3000

# Runs Express — serves /api/* AND static dist/
CMD ["node", "server/index.js"]
