FROM node:24-alpine

WORKDIR /app

# Install system dependencies (libc6-compat for compatibility with native modules)
RUN apk add --no-cache libc6-compat

# Enable corepack and activate pnpm 12 (matching CI)
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12 --activate

# Expose Next.js dev server port
EXPOSE 3456

CMD ["sh", "-c", "pnpm install --frozen-lockfile --prefer-offline && pnpm dev"]

