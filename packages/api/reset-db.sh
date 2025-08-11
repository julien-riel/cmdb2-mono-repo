#!/bin/bash

# Script pour réinitialiser la base de données CMDB
# Utilise Docker pour accéder au client PostgreSQL

set -e

DB_NAME="cmdb"
DB_USER="postgres"
DB_PASSWORD="password"
CONTAINER_NAME="cmdb-postgres"

echo "🔄 Réinitialisation de la base de données CMDB..."

# Vérifier que le conteneur PostgreSQL est en cours d'exécution
# if ! docker ps --format "table {{.Names}}" | grep -q "$CONTAINER_NAME"; then
#     echo "❌ Le conteneur PostgreSQL '$CONTAINER_NAME' n'est pas en cours d'exécution"
#     echo "Démarrage des services Docker..."
#     docker-compose up -d
#     echo "⏳ Attente du démarrage de PostgreSQL..."
#     sleep 10
# fi

# Attendre que PostgreSQL soit prêt
echo "⏳ Vérification de la disponibilité de PostgreSQL..."
until docker exec $CONTAINER_NAME pg_isready -U $DB_USER -d postgres; do
    echo "PostgreSQL n'est pas encore prêt - attente..."
    sleep 2
done

echo "✅ PostgreSQL est prêt"

# Supprimer la base de données existante
echo "🗑️ Suppression de la base de données existante..."
echo "🔌 Fermeture des connexions actives..."
docker exec -e PGPASSWORD=$DB_PASSWORD $CONTAINER_NAME psql -U $DB_USER -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();"
docker exec -e PGPASSWORD=$DB_PASSWORD $CONTAINER_NAME psql -U $DB_USER -d postgres -c "DROP DATABASE IF EXISTS \"$DB_NAME\";"

# Créer une nouvelle base de données
echo "🆕 Création d'une nouvelle base de données..."
docker exec -e PGPASSWORD=$DB_PASSWORD $CONTAINER_NAME psql -U $DB_USER -d postgres -c "CREATE DATABASE \"$DB_NAME\";"

# Vérifier que la base de données a été créée
echo "✅ Vérification de la création de la base de données..."
docker exec -e PGPASSWORD=$DB_PASSWORD $CONTAINER_NAME psql -U $DB_USER -d postgres -c "SELECT datname FROM pg_database WHERE datname='$DB_NAME';"

echo "🎉 Base de données réinitialisée avec succès!"
echo "💡 Vous pouvez maintenant lancer l'API avec: npm run dev"