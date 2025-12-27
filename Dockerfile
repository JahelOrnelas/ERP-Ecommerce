# Usar Node.js 20 Alpine como imagen base
FROM node:20-alpine AS base

# Instalar dependencias del sistema necesarias para Prisma y OpenSSL
# Usar la versión más reciente disponible (3.5.4-r0 en node:20-alpine)
RUN apk add --no-cache libc6-compat openssl

# Configurar directorio de trabajo
WORKDIR /app

# Nota: El stage 'deps' ya no se usa porque Next.js standalone incluye todas las dependencias
# Se mantiene por compatibilidad pero puede eliminarse en el futuro si no se necesita

# ================================
# Builder
# ================================
FROM base AS builder

# Build arguments para variables de Stripe (necesarias durante el build)
ARG STRIPE_SECRET_KEY
ARG STRIPE_PUBLISHABLE_KEY
ARG STRIPE_WEBHOOK_SECRET
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

# Exponer como variables de entorno durante el build
ENV STRIPE_SECRET_KEY=$STRIPE_SECRET_KEY
ENV STRIPE_PUBLISHABLE_KEY=$STRIPE_PUBLISHABLE_KEY
ENV STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET
ENV NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

# Copiar archivos de dependencias
COPY package.json package-lock.json* ./

# Instalar todas las dependencias (incluyendo devDependencies)
RUN npm ci

# Copiar código fuente
COPY . .

# Generar cliente de Prisma
RUN npx prisma generate

# Construir la aplicación
RUN npm run build

# ================================
# Runner
# ================================
FROM base AS runner

# Crear usuario y grupo no-root consistentes
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 --ingroup nodejs nextjs

# Copiar dependencias y artefactos con el owner correcto
# Nota: .next/standalone ya contiene todas las dependencias necesarias compiladas
# Solo necesitamos copiar node_modules/.prisma que es generado específicamente
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma/migrations ./prisma/migrations
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib

# Asegurar directorios de uploads con permisos de escritura
RUN mkdir -p /app/public/uploads/products \
  && mkdir -p /app/public/uploads/catalog-banners \
  && chown -R nextjs:nodejs /app/public/uploads \
  && chmod -R 775 /app/public/uploads \
  && mkdir -p /app/.next/standalone/public \
  && rm -rf /app/.next/standalone/public/uploads \
  && ln -s /app/public/uploads /app/.next/standalone/public/uploads

# Cambiar a usuario no-root
USER nextjs

# Exponer puerto
EXPOSE 4000

# Variables de entorno
ENV NODE_ENV=production
ENV PORT=4000
ENV HOSTNAME="0.0.0.0"

# Comando de inicio
CMD ["node", "server.js"]
