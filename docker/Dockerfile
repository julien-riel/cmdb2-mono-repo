# Dockerfile multi-stage pour API + Web
# Build stage pour le web
FROM node:20-alpine AS web-builder

WORKDIR /app

# Copier les fichiers package.json pour l'installation des dépendances
COPY package*.json ./
COPY packages/web/package*.json ./packages/web/

# Installer les dépendances du web
WORKDIR /app
RUN npm ci --workspace=packages/web

# Copier le code source du web
COPY packages/web ./packages/web

# Build du web avec gestion du base href dynamique
ARG BASE_HREF=/
WORKDIR /app/packages/web

# Créer un script de build qui injecte le BASE_HREF
RUN echo '#!/bin/sh' > /tmp/build.sh && \
    echo 'npm run build' >> /tmp/build.sh && \
    chmod +x /tmp/build.sh && \
    /tmp/build.sh

# Build stage pour l'API
FROM node:20-alpine AS api-builder

WORKDIR /app

# Copier les fichiers package.json pour l'installation des dépendances
COPY package*.json ./
COPY packages/api/package*.json ./packages/api/

# Installer les dépendances de l'API (avec devDependencies pour le build)
WORKDIR /app
RUN npm ci --workspace=packages/api

# Copier le code source de l'API
COPY packages/api ./packages/api

# Build de l'API
WORKDIR /app/packages/api
RUN npm run build

# Stage de production
FROM node:20-alpine AS production

WORKDIR /app

# Installer dumb-init pour une meilleure gestion des signaux
RUN apk add --no-cache dumb-init

# Créer un utilisateur non-root
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Installer les dépendances de production uniquement dans l'image finale
COPY package*.json ./
COPY packages/api/package*.json ./packages/api/
RUN npm ci --workspace=packages/api --omit=dev

# Copier le code compilé de l'API
COPY --from=api-builder /app/packages/api/dist ./packages/api/dist
COPY --from=api-builder /app/packages/api/package.json ./packages/api/package.json
COPY --from=api-builder /app/packages/api/open-api.yaml ./packages/api/open-api.yaml

# Copier les fichiers de migration et scripts
COPY --from=api-builder /app/packages/api/migrations ./packages/api/migrations
COPY --from=api-builder /app/packages/api/scripts ./packages/api/scripts

# Copier le build du web dans le répertoire public de l'API
COPY --from=web-builder /app/packages/web/dist ./packages/api/public

# Créer le répertoire logs et donner les permissions appropriées
RUN mkdir -p /app/packages/api/logs && \
    chown -R nodejs:nodejs /app

# Créer un script d'entrée qui remplace dynamiquement le BASE_HREF
RUN echo '#!/bin/sh' > /app/entrypoint.sh && \
    echo 'set -e' >> /app/entrypoint.sh && \
    echo '' >> /app/entrypoint.sh && \
    echo '# Créer le répertoire logs si nécessaire' >> /app/entrypoint.sh && \
    echo 'mkdir -p /app/packages/api/logs' >> /app/entrypoint.sh && \
    echo '' >> /app/entrypoint.sh && \
    echo '# Remplacer le base href dans les fichiers HTML si BASE_HREF est défini' >> /app/entrypoint.sh && \
    echo 'if [ ! -z "$BASE_HREF" ] && [ "$BASE_HREF" != "/" ]; then' >> /app/entrypoint.sh && \
    echo '  echo "Setting base href to: $BASE_HREF"' >> /app/entrypoint.sh && \
    echo '  # Créer une copie temporaire pour éviter les problèmes de permissions' >> /app/entrypoint.sh && \
    echo '  cp /app/packages/api/public/index.html /tmp/index.html' >> /app/entrypoint.sh && \
    echo '  sed "s|<base href=\"/\">|<base href=\"$BASE_HREF\">|g" /tmp/index.html > /app/packages/api/public/index.html' >> /app/entrypoint.sh && \
    echo 'fi' >> /app/entrypoint.sh && \
    echo '' >> /app/entrypoint.sh && \
    echo '# Se déplacer dans le répertoire de l'\''API' >> /app/entrypoint.sh && \
    echo 'cd /app/packages/api' >> /app/entrypoint.sh && \
    echo '' >> /app/entrypoint.sh && \
    echo '# Démarrer l'\''application avec dumb-init' >> /app/entrypoint.sh && \
    echo 'exec dumb-init node dist/server.js' >> /app/entrypoint.sh && \
    chmod +x /app/entrypoint.sh

# Changer vers l'utilisateur non-root
USER nodejs

# Exposer le port de l'API
EXPOSE 3000

# Variables d'environnement par défaut
ENV NODE_ENV=production \
    BASE_HREF=/

# Utiliser le script d'entrée
ENTRYPOINT ["/app/entrypoint.sh"]