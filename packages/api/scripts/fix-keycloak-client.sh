#!/bin/bash

# Script pour corriger la configuration du client Keycloak
set -e

KEYCLOAK_URL="http://localhost:8080"
ADMIN_USER="admin"
ADMIN_PASSWORD="admin"
REALM_NAME="cmdb"
CLIENT_ID="cmdb-api"

echo "🔧 Correction de la configuration du client Keycloak"
echo "=================================================="

# Obtenir un token d'administration
echo "🔑 Obtention du token d'administration..."
ADMIN_TOKEN=$(curl -s -X POST "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -d "username=$ADMIN_USER" \
    -d "password=$ADMIN_PASSWORD" \
    -d "grant_type=password" \
    -d "client_id=admin-cli" | \
    grep -o '"access_token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$ADMIN_TOKEN" ]; then
    echo "❌ Erreur: Impossible d'obtenir le token d'administration"
    exit 1
fi

echo "✅ Token d'administration obtenu"

# Obtenir l'ID du client existant
echo "🔍 Recherche du client existant..."
CLIENT_UUID=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/clients" \
    -H "Authorization: Bearer $ADMIN_TOKEN" | \
    grep -o '"id":"[^"]*","clientId":"'$CLIENT_ID'"' | \
    grep -o '"id":"[^"]*"' | cut -d'"' -f4)

if [ -n "$CLIENT_UUID" ]; then
    echo "🗑️  Suppression du client existant..."
    curl -s -X DELETE "$KEYCLOAK_URL/admin/realms/$REALM_NAME/clients/$CLIENT_UUID" \
        -H "Authorization: Bearer $ADMIN_TOKEN"
    echo "✅ Client existant supprimé"
fi

# Créer le nouveau client avec la bonne configuration
echo "🔧 Création du nouveau client..."
curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/clients" \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "clientId": "'$CLIENT_ID'",
        "name": "CMDB API Client",
        "description": "Client pour API CMDB",
        "enabled": true,
        "publicClient": true,
        "bearerOnly": false,
        "standardFlowEnabled": false,
        "directAccessGrantsEnabled": true,
        "serviceAccountsEnabled": false,
        "protocol": "openid-connect",
        "attributes": {
            "access.token.lifespan": "3600",
            "access.token.signed.response.alg": "RS256"
        }
    }'

echo "✅ Nouveau client créé avec succès"
echo "🎉 Configuration corrigée! Vous pouvez maintenant tester:"
echo "   npm run keycloak:token:admin"