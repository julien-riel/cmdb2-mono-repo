#!/bin/bash

# Script de test local pour l'image Docker

set -e

# Couleurs pour les messages
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Test local de l'image Docker ===${NC}"

# Construire l'image
echo -e "${YELLOW}1. Build de l'image Docker...${NC}"
./docker/build-docker.sh

# Démarrer PostgreSQL si nécessaire
echo -e "${YELLOW}2. Vérification de PostgreSQL...${NC}"
if ! docker ps | grep -q "cmdb-postgres"; then
    echo "Démarrage de PostgreSQL..."
    docker-compose up -d postgres
    sleep 5
fi

# Arrêter le conteneur s'il existe déjà
echo -e "${YELLOW}3. Nettoyage des conteneurs existants...${NC}"
docker stop cmdb-api-test 2>/dev/null || true
docker rm cmdb-api-test 2>/dev/null || true

# Démarrer le conteneur de test
echo -e "${YELLOW}4. Démarrage du conteneur de test...${NC}"
docker run -d \
    --name cmdb-api-test \
    --network cmdb2-mono-repo_default \
    -p 3001:3000 \
    -e NODE_ENV=development \
    -e DATABASE_URL="postgresql://cmdb_user:cmdb_password@postgres:5432/cmdb" \
    -e JWT_SECRET="test-secret-key" \
    -e SKIP_JWT=true \
    -e BASE_HREF="/" \
    cmdb-api:latest

# Attendre que le conteneur démarre
echo -e "${YELLOW}5. Attente du démarrage de l'application...${NC}"
sleep 10

# Tester l'API
echo -e "${YELLOW}6. Test de l'API...${NC}"
if curl -s http://localhost:3001/api/health | grep -q "healthy"; then
    echo -e "${GREEN}✅ API fonctionnelle${NC}"
else
    echo -e "${RED}❌ L'API ne répond pas${NC}"
    docker logs cmdb-api-test
    exit 1
fi

# Tester le web
echo -e "${YELLOW}7. Test du web...${NC}"
if curl -s http://localhost:3001/ | grep -q "<!doctype html>"; then
    echo -e "${GREEN}✅ Web fonctionnel${NC}"
else
    echo -e "${RED}❌ Le web ne répond pas${NC}"
    docker logs cmdb-api-test
    exit 1
fi

echo ""
echo -e "${GREEN}=== Tests réussis! ===${NC}"
echo ""
echo "L'application est accessible sur:"
echo "  - API: http://localhost:3001/api"
echo "  - Web: http://localhost:3001/"
echo ""
echo "Pour voir les logs:"
echo "  docker logs -f cmdb-api-test"
echo ""
echo "Pour arrêter le conteneur:"
echo "  docker stop cmdb-api-test && docker rm cmdb-api-test"