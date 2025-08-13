#!/bin/bash
# Script de build Docker pour CMDB2
# Usage: ./docker/build-docker.sh [--name IMAGE_NAME] [--tag TAG] [--base-href BASE_HREF]

# Script de build Docker pour l'API avec le web intégré

set -e

# Couleurs pour les messages
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration par défaut
IMAGE_NAME="cmdb-api"
IMAGE_TAG="latest"
BASE_HREF="/"

# Fonction d'aide
print_usage() {
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  -n, --name NAME       Nom de l'image Docker (défaut: cmdb-api)"
    echo "  -t, --tag TAG         Tag de l'image (défaut: latest)"
    echo "  -b, --base-href PATH  Base href pour le web (défaut: /)"
    echo "  -h, --help            Afficher cette aide"
    echo ""
    echo "Exemples:"
    echo "  $0"
    echo "  $0 --name my-cmdb --tag v1.0.0"
    echo "  $0 --base-href /cmdb/"
}

# Traitement des arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -n|--name)
            IMAGE_NAME="$2"
            shift 2
            ;;
        -t|--tag)
            IMAGE_TAG="$2"
            shift 2
            ;;
        -b|--base-href)
            BASE_HREF="$2"
            shift 2
            ;;
        -h|--help)
            print_usage
            exit 0
            ;;
        *)
            echo -e "${RED}Option inconnue: $1${NC}"
            print_usage
            exit 1
            ;;
    esac
done

# Afficher la configuration
echo -e "${GREEN}=== Configuration du build ===${NC}"
echo "Image: ${IMAGE_NAME}:${IMAGE_TAG}"
echo "Base href: ${BASE_HREF}"
echo ""

# Vérifier que nous sommes à la racine du projet
if [ ! -f "package.json" ] || [ ! -d "packages" ]; then
    echo -e "${RED}Erreur: Ce script doit être exécuté depuis la racine du projet${NC}"
    exit 1
fi

# Build de l'image Docker
echo -e "${GREEN}=== Build de l'image Docker ===${NC}"
docker build \
    --build-arg BASE_HREF="${BASE_HREF}" \
    -t "${IMAGE_NAME}:${IMAGE_TAG}" \
    -f docker/Dockerfile \
    .

if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Build réussi!${NC}"
    echo ""
    echo "Pour tester l'image localement:"
    echo "  docker run -p 3000:3000 -e DATABASE_URL=postgresql://... ${IMAGE_NAME}:${IMAGE_TAG}"
    echo ""
    echo "Pour tester avec un base href personnalisé:"
    echo "  docker run -p 3000:3000 -e BASE_HREF=/myapp/ -e DATABASE_URL=postgresql://... ${IMAGE_NAME}:${IMAGE_TAG}"
    echo ""
    echo "Variables d'environnement requises:"
    echo "  - DATABASE_URL: URL de connexion PostgreSQL"
    echo "  - JWT_SECRET: Secret pour les tokens JWT (optionnel en dev)"
    echo "  - BASE_HREF: Base href pour le web (optionnel, défaut: /)"
    echo ""
    echo "Variables d'environnement optionnelles:"
    echo "  - NODE_ENV: Environment (production par défaut)"
    echo "  - SKIP_JWT: Bypass de l'authentification (true/false)"
    echo "  - CORS_ORIGIN: Origine CORS autorisée (défaut: *)"
else
    echo -e "${RED}❌ Échec du build${NC}"
    exit 1
fi