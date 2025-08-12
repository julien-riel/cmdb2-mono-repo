#!/bin/bash

# Script de configuration automatique de Keycloak pour CMDB
# Ce script démarre Keycloak et configure un realm CMDB avec les clients et utilisateurs nécessaires

set -e

echo "🔐 Configuration de Keycloak pour CMDB"
echo "====================================="

# Variables de configuration
KEYCLOAK_URL="http://localhost:8080"
ADMIN_USER="admin"
ADMIN_PASSWORD="admin"
REALM_NAME="cmdb"
API_CLIENT_ID="cmdb-api"
FRONTEND_CLIENT_ID="cmdb-frontend"

# Fonction pour attendre que Keycloak soit prêt
wait_for_keycloak() {
    echo "⏳ Attente du démarrage de Keycloak..."
    
    local max_attempts=60
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        # Tester si l'endpoint OpenID Connect est accessible (indique que Keycloak est prêt)
        if curl -s -f "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
            -X POST -H "Content-Type: application/x-www-form-urlencoded" \
            -d "username=$ADMIN_USER" -d "password=$ADMIN_PASSWORD" \
            -d "grant_type=password" -d "client_id=admin-cli" > /dev/null 2>&1; then
            echo "✅ Keycloak est prêt!"
            return 0
        fi
        
        echo "   Tentative $attempt/$max_attempts - Keycloak en cours de démarrage..."
        sleep 5
        ((attempt++))
    done
    
    echo "❌ Erreur: Keycloak n'est pas démarré après $max_attempts tentatives"
    exit 1
}

# Fonction pour obtenir un token d'accès admin
get_admin_token() {
    local response=$(curl -s -X POST "$KEYCLOAK_URL/realms/master/protocol/openid-connect/token" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "username=$ADMIN_USER" \
        -d "password=$ADMIN_PASSWORD" \
        -d "grant_type=password" \
        -d "client_id=admin-cli")
    
    echo "$response" | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4
}

# Fonction pour créer le realm CMDB
create_realm() {
    local token="$1"
    
    echo "🏗️  Création du realm '$REALM_NAME'..."
    
    local realm_config='{
        "realm": "'$REALM_NAME'",
        "enabled": true,
        "displayName": "CMDB Realm",
        "accessTokenLifespan": 3600,
        "accessTokenLifespanForImplicitFlow": 900,
        "ssoSessionIdleTimeout": 1800,
        "ssoSessionMaxLifespan": 36000,
        "bruteForceProtected": true,
        "permanentLockout": false,
        "maxFailureWaitSeconds": 900,
        "minimumQuickLoginWaitSeconds": 60,
        "waitIncrementSeconds": 60,
        "quickLoginCheckMilliSeconds": 1000,
        "maxDeltaTimeSeconds": 43200,
        "failureFactor": 30
    }'
    
    curl -s -X POST "$KEYCLOAK_URL/admin/realms" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$realm_config" || true
    
    echo "✅ Realm '$REALM_NAME' créé (ou existe déjà)"
}

# Fonction pour créer le client CMDB API
create_api_client() {
    local token="$1"
    
    echo "🔧 Création du client API '$API_CLIENT_ID'..."
    
    local client_config='{
        "clientId": "'$API_CLIENT_ID'",
        "name": "CMDB API Client",
        "description": "Client pour l'\''API CMDB",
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
        },
        "protocolMappers": [
            {
                "name": "roles",
                "protocol": "openid-connect",
                "protocolMapper": "oidc-usermodel-realm-role-mapper",
                "consentRequired": false,
                "config": {
                    "claim.name": "roles",
                    "jsonType.label": "String",
                    "multivalued": "true",
                    "userinfo.token.claim": "true",
                    "id.token.claim": "true",
                    "access.token.claim": "true"
                }
            },
            {
                "name": "groups",
                "protocol": "openid-connect",
                "protocolMapper": "oidc-group-membership-mapper",
                "consentRequired": false,
                "config": {
                    "claim.name": "groups",
                    "full.path": "false",
                    "id.token.claim": "true",
                    "access.token.claim": "true",
                    "userinfo.token.claim": "true"
                }
            }
        ]
    }'
    
    curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/clients" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$client_config" || true
    
    echo "✅ Client API '$API_CLIENT_ID' créé (ou existe déjà)"
}

# Fonction pour créer le client CMDB Frontend
create_frontend_client() {
    local token="$1"
    
    echo "🔧 Création du client frontend '$FRONTEND_CLIENT_ID'..."
    
    local client_config='{
        "clientId": "'$FRONTEND_CLIENT_ID'",
        "name": "CMDB Frontend Client",
        "description": "Client pour l'\''interface web CMDB",
        "enabled": true,
        "publicClient": true,
        "bearerOnly": false,
        "standardFlowEnabled": true,
        "directAccessGrantsEnabled": true,
        "serviceAccountsEnabled": false,
        "protocol": "openid-connect",
        "rootUrl": "http://localhost:5173",
        "baseUrl": "http://localhost:5173",
        "adminUrl": "http://localhost:5173",
        "redirectUris": [
            "http://localhost:5173/*"
        ],
        "webOrigins": [
            "http://localhost:5173"
        ],
        "attributes": {
            "access.token.lifespan": "3600",
            "access.token.signed.response.alg": "RS256"
        },
        "protocolMappers": [
            {
                "name": "roles",
                "protocol": "openid-connect",
                "protocolMapper": "oidc-usermodel-realm-role-mapper",
                "consentRequired": false,
                "config": {
                    "claim.name": "roles",
                    "jsonType.label": "String",
                    "multivalued": "true",
                    "userinfo.token.claim": "true",
                    "id.token.claim": "true",
                    "access.token.claim": "true"
                }
            },
            {
                "name": "groups",
                "protocol": "openid-connect",
                "protocolMapper": "oidc-group-membership-mapper",
                "consentRequired": false,
                "config": {
                    "claim.name": "groups",
                    "full.path": "false",
                    "id.token.claim": "true",
                    "access.token.claim": "true",
                    "userinfo.token.claim": "true"
                }
            }
        ]
    }'
    
    curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/clients" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$client_config" || true
    
    echo "✅ Client frontend '$FRONTEND_CLIENT_ID' créé (ou existe déjà)"
}

# Fonction pour créer les rôles
create_roles() {
    local token="$1"
    
    echo "👥 Création des rôles..."
    
    # Rôles realm
    local roles=("cmdb-admin" "cmdb-user" "cmdb-readonly")
    
    for role in "${roles[@]}"; do
        local role_config='{
            "name": "'$role'",
            "description": "Rôle '$role' pour CMDB"
        }'
        
        curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/roles" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json" \
            -d "$role_config" || true
        
        echo "✅ Rôle '$role' créé (ou existe déjà)"
    done
}

# Fonction pour créer les groupes
create_groups() {
    local token="$1"
    
    echo "🏢 Création des groupes..."
    
    local groups=(
        '{"name": "CMDB-Administrators", "attributes": {"description": ["Administrateurs CMDB"]}}'
        '{"name": "CMDB-Users", "attributes": {"description": ["Utilisateurs CMDB"]}}'
        '{"name": "CMDB-Readers", "attributes": {"description": ["Lecteurs CMDB"]}}'
    )
    
    for group_config in "${groups[@]}"; do
        curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/groups" \
            -H "Authorization: Bearer $token" \
            -H "Content-Type: application/json" \
            -d "$group_config" || true
    done
    
    echo "✅ Groupes créés (ou existent déjà)"
}

# Fonction pour créer les utilisateurs de test
create_test_users() {
    local token="$1"
    
    echo "👤 Création des utilisateurs de test..."
    
    # Utilisateur admin
    local admin_user='{
        "username": "admin.test",
        "email": "admin@cmdb.local",
        "firstName": "Admin",
        "lastName": "Test",
        "enabled": true,
        "emailVerified": true,
        "credentials": [
            {
                "type": "password",
                "value": "admin123",
                "temporary": false
            }
        ]
    }'
    
    # Utilisateur standard
    local standard_user='{
        "username": "user.test",
        "email": "user@cmdb.local",
        "firstName": "User",
        "lastName": "Test",
        "enabled": true,
        "emailVerified": true,
        "credentials": [
            {
                "type": "password",
                "value": "user123",
                "temporary": false
            }
        ]
    }'
    
    # Utilisateur lecture seule
    local readonly_user='{
        "username": "readonly.test",
        "email": "readonly@cmdb.local",
        "firstName": "Reader",
        "lastName": "Test",
        "enabled": true,
        "emailVerified": true,
        "credentials": [
            {
                "type": "password",
                "value": "readonly123",
                "temporary": false
            }
        ]
    }'
    
    # Créer les utilisateurs
    curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$admin_user" || true
    
    curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$standard_user" || true
    
    curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users" \
        -H "Authorization: Bearer $token" \
        -H "Content-Type: application/json" \
        -d "$readonly_user" || true
    
    echo "✅ Utilisateurs de test créés (ou existent déjà)"
    echo "   admin.test / admin123 (admin)"
    echo "   user.test / user123 (utilisateur)"
    echo "   readonly.test / readonly123 (lecture seule)"
}

# Fonction pour assigner les rôles aux utilisateurs
assign_roles_to_users() {
    local token="$1"
    
    echo "🔗 Assignation des rôles aux utilisateurs..."
    
    # Fonction helper pour extraire l'ID depuis JSON en utilisant sed
    extract_id() {
        echo "$1" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p' | head -1
    }
    
    # Admin user
    local admin_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users?username=admin.test" \
        -H "Authorization: Bearer $token")
    local admin_id=$(extract_id "$admin_response")
    
    if [ ! -z "$admin_id" ]; then
        # Récupérer l'ID du rôle cmdb-admin
        local admin_role_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/roles/cmdb-admin" \
            -H "Authorization: Bearer $token")
        local admin_role_id=$(extract_id "$admin_role_response")
        
        if [ ! -z "$admin_role_id" ]; then
            curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users/$admin_id/role-mappings/realm" \
                -H "Authorization: Bearer $token" \
                -H "Content-Type: application/json" \
                -d '[{"id": "'$admin_role_id'", "name": "cmdb-admin"}]' || true
            echo "✅ Rôle cmdb-admin assigné à admin.test"
        fi
    fi
    
    # User standard
    local user_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users?username=user.test" \
        -H "Authorization: Bearer $token")
    local user_id=$(extract_id "$user_response")
    
    if [ ! -z "$user_id" ]; then
        # Récupérer l'ID du rôle cmdb-user
        local user_role_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/roles/cmdb-user" \
            -H "Authorization: Bearer $token")
        local user_role_id=$(extract_id "$user_role_response")
        
        if [ ! -z "$user_role_id" ]; then
            curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users/$user_id/role-mappings/realm" \
                -H "Authorization: Bearer $token" \
                -H "Content-Type: application/json" \
                -d '[{"id": "'$user_role_id'", "name": "cmdb-user"}]' || true
            echo "✅ Rôle cmdb-user assigné à user.test"
        fi
    fi
    
    # ReadOnly user
    local readonly_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users?username=readonly.test" \
        -H "Authorization: Bearer $token")
    local readonly_id=$(extract_id "$readonly_response")
    
    if [ ! -z "$readonly_id" ]; then
        # Récupérer l'ID du rôle cmdb-readonly
        local readonly_role_response=$(curl -s -X GET "$KEYCLOAK_URL/admin/realms/$REALM_NAME/roles/cmdb-readonly" \
            -H "Authorization: Bearer $token")
        local readonly_role_id=$(extract_id "$readonly_role_response")
        
        if [ ! -z "$readonly_role_id" ]; then
            curl -s -X POST "$KEYCLOAK_URL/admin/realms/$REALM_NAME/users/$readonly_id/role-mappings/realm" \
                -H "Authorization: Bearer $token" \
                -H "Content-Type: application/json" \
                -d '[{"id": "'$readonly_role_id'", "name": "cmdb-readonly"}]' || true
            echo "✅ Rôle cmdb-readonly assigné à readonly.test"
        fi
    fi
    
    echo "✅ Assignation des rôles terminée"
}

# Script principal
main() {
    echo "🚀 Démarrage de Keycloak avec Docker Compose..."
    docker-compose up -d keycloak
    
    # Attendre que Keycloak soit prêt
    wait_for_keycloak
    
    # Obtenir un token d'administration
    echo "🔑 Obtention du token d'administration..."
    local admin_token=$(get_admin_token)
    
    if [ -z "$admin_token" ]; then
        echo "❌ Erreur: Impossible d'obtenir le token d'administration"
        exit 1
    fi
    
    echo "✅ Token d'administration obtenu"
    
    # Configuration complète
    create_realm "$admin_token"
    create_api_client "$admin_token"
    create_frontend_client "$admin_token"
    create_roles "$admin_token"
    create_groups "$admin_token"
    create_test_users "$admin_token"
    assign_roles_to_users "$admin_token"
    
    echo ""
    echo "🎉 Configuration de Keycloak terminée!"
    echo "========================================="
    echo ""
    echo "📍 Accès Keycloak:"
    echo "   Admin Console: $KEYCLOAK_URL/admin"
    echo "   Utilisateur: $ADMIN_USER"
    echo "   Mot de passe: $ADMIN_PASSWORD"
    echo ""
    echo "🔧 Configuration CMDB:"
    echo "   Realm: $REALM_NAME"
    echo "   Client API: $API_CLIENT_ID"
    echo "   Client Frontend: $FRONTEND_CLIENT_ID"
    echo "   Issuer: $KEYCLOAK_URL/realms/$REALM_NAME"
    echo "   JWKS: $KEYCLOAK_URL/realms/$REALM_NAME/protocol/openid-connect/certs"
    echo ""
    echo "👥 Utilisateurs de test créés:"
    echo "   admin.test / admin123 (rôle: cmdb-admin)"
    echo "   user.test / user123 (rôle: cmdb-user)"
    echo "   readonly.test / readonly123 (rôle: cmdb-readonly)"
    echo ""
    echo "🚀 Pour obtenir un token JWT:"
    echo "   npm run token:admin   # Token administrateur"
    echo "   npm run token:user    # Token utilisateur"
    echo "   npm run token:readonly # Token lecture seule"
    echo ""
}

# Vérifier si Docker Compose est disponible
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Erreur: docker-compose n'est pas installé"
    exit 1
fi

# Vérifier si curl est disponible
if ! command -v curl &> /dev/null; then
    echo "❌ Erreur: curl n'est pas installé"
    exit 1
fi

# Exécuter le script principal
main "$@"
