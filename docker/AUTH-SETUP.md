# Guide de Configuration d'Authentification

Ce guide fournit des instructions détaillées pour configurer l'authentification CMDB2 avec différents providers OIDC.

## Vue d'ensemble

CMDB2 utilise JWT/OIDC pour l'authentification et peut s'intégrer avec tous les providers compatibles OpenID Connect. L'architecture sépare clairement l'authentification (qui vous êtes) de l'autorisation (ce que vous pouvez faire).

## Configuration par Provider

### 🔐 Keycloak

#### Étapes de configuration

1. **Créer un realm**
```bash
# Via l'interface admin Keycloak
Realm Name: cmdb
```

2. **Créer les clients**
```bash
# Client API (Bearer-only)
Client ID: cmdb-api
Access Type: bearer-only

# Client Frontend (Public)
Client ID: cmdb-frontend
Access Type: public
Valid Redirect URIs: http://localhost:5173/*
```

3. **Créer les rôles**
- `cmdb-admin` : Accès complet
- `cmdb-user` : CRUD standard
- `cmdb-readonly` : Lecture seule

4. **Configuration Docker**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    -e OIDC_ISSUER="https://keycloak.mycompany.com/realms/cmdb" \
    -e OIDC_JWKS_URI="https://keycloak.mycompany.com/realms/cmdb/protocol/openid-connect/certs" \
    -e OIDC_AUDIENCE="account" \
    cmdb-api:latest
```

#### Test de la configuration

```bash
# Obtenir un token
TOKEN=$(curl -s -X POST https://keycloak.mycompany.com/realms/cmdb/protocol/openid-connect/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=admin.test" \
  -d "password=admin123" \
  -d "grant_type=password" \
  -d "client_id=cmdb-frontend" | \
  jq -r '.access_token')

# Tester l'API
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/health
```

### 🔵 Azure AD / Microsoft Entra ID

#### Étapes de configuration

1. **Créer une App Registration**
   - Nom : `CMDB API`
   - Supported account types : Single tenant
   - Redirect URI : `http://localhost:5173/auth/callback`

2. **Configurer l'API**
   - Certificates & secrets → New client secret
   - API permissions → Add Microsoft Graph permissions
   - App roles → Add custom roles

3. **Créer les App Roles**
```json
{
  "allowedMemberTypes": ["User"],
  "description": "CMDB Administrator",
  "displayName": "CMDB Admin",
  "id": "12345678-1234-1234-1234-123456789012",
  "isEnabled": true,
  "value": "cmdb-admin"
}
```

4. **Configuration Docker**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    -e OIDC_ISSUER="https://login.microsoftonline.com/12345678-1234-1234-1234-123456789012/v2.0" \
    -e OIDC_JWKS_URI="https://login.microsoftonline.com/12345678-1234-1234-1234-123456789012/discovery/v2.0/keys" \
    -e OIDC_AUDIENCE="87654321-4321-4321-4321-210987654321" \
    cmdb-api:latest
```

#### Test avec PowerShell

```powershell
# Obtenir un token via Azure CLI
$token = az account get-access-token --resource "87654321-4321-4321-4321-210987654321" --query accessToken -o tsv

# Tester l'API
Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Headers @{Authorization = "Bearer $token"}
```

### 🟠 Auth0

#### Étapes de configuration

1. **Créer une Application**
   - Type : Single Page Application
   - Allowed Callback URLs : `http://localhost:5173/auth/callback`
   - Allowed Web Origins : `http://localhost:5173`

2. **Créer une API**
   - Name : `CMDB API`
   - Identifier : `https://api.mycompany.com/cmdb`

3. **Créer les rôles**
   - User Management → Roles
   - Create roles : `cmdb-admin`, `cmdb-user`, `cmdb-readonly`

4. **Configuration Docker**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    -e OIDC_ISSUER="https://mycompany.auth0.com/" \
    -e OIDC_JWKS_URI="https://mycompany.auth0.com/.well-known/jwks.json" \
    -e OIDC_AUDIENCE="https://api.mycompany.com/cmdb" \
    cmdb-api:latest
```

#### Test avec curl

```bash
# Obtenir un token (client credentials)
TOKEN=$(curl -s -X POST https://mycompany.auth0.com/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "your-client-id",
    "client_secret": "your-client-secret",
    "audience": "https://api.mycompany.com/cmdb",
    "grant_type": "client_credentials"
  }' | jq -r '.access_token')

# Tester l'API
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/health
```

### 🟢 Google Cloud Identity

#### Étapes de configuration

1. **Créer un projet Google Cloud**
2. **Activer Google+ API**
3. **Créer des credentials OAuth 2.0**
   - Application type : Web application
   - Authorized redirect URIs : `http://localhost:5173/auth/callback`

4. **Configuration Docker**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    -e OIDC_ISSUER="https://accounts.google.com" \
    -e OIDC_JWKS_URI="https://www.googleapis.com/oauth2/v3/certs" \
    -e OIDC_AUDIENCE="123456789012-abcdef.apps.googleusercontent.com" \
    cmdb-api:latest
```

### 🟡 Okta

#### Étapes de configuration

1. **Créer une Application**
   - Sign-in method : OIDC - OpenID Connect
   - Application type : Single-Page Application
   - Grant type : Authorization Code, Refresh Token

2. **Configurer les URI**
   - Sign-in redirect URIs : `http://localhost:5173/auth/callback`
   - Sign-out redirect URIs : `http://localhost:5173`

3. **Configuration Docker**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    -e OIDC_ISSUER="https://dev-123456.okta.com/oauth2/default" \
    -e OIDC_JWKS_URI="https://dev-123456.okta.com/oauth2/default/v1/keys" \
    -e OIDC_AUDIENCE="api://default" \
    cmdb-api:latest
```

## Configuration Frontend

Le frontend doit être configuré pour utiliser le même provider d'authentification :

### Variables d'environnement frontend

```bash
# Keycloak
VITE_AUTH_MODE=keycloak
VITE_KEYCLOAK_URL=https://keycloak.mycompany.com
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-frontend

# Azure AD
VITE_AUTH_MODE=azure
VITE_AZURE_TENANT_ID=12345678-1234-1234-1234-123456789012
VITE_AZURE_CLIENT_ID=87654321-4321-4321-4321-210987654321

# Auth0
VITE_AUTH_MODE=auth0
VITE_AUTH0_DOMAIN=mycompany.auth0.com
VITE_AUTH0_CLIENT_ID=your-spa-client-id
VITE_AUTH0_AUDIENCE=https://api.mycompany.com/cmdb
```

## Gestion des Rôles et Permissions

### Mapping des rôles

L'application CMDB2 mappe automatiquement les rôles du provider vers des permissions internes :

| Rôle Provider | Permissions CMDB | Endpoints autorisés |
|---------------|------------------|-------------------|
| `cmdb-admin` | Toutes | Tous les endpoints API |
| `cmdb-user` | CRUD CI/Relations | GET, POST, PUT /api/ci, /api/relations |
| `cmdb-readonly` | Lecture seule | GET /api/ci, /api/classes |

### Configuration personnalisée des rôles

Pour personnaliser le mapping des rôles, modifiez le fichier de configuration :

```typescript
// packages/web/src/services/auth.service.ts
const ROLE_PERMISSIONS = {
  'my-custom-admin': ['ci:create', 'ci:read', 'ci:update', 'ci:delete', 'admin:read'],
  'my-custom-user': ['ci:read', 'ci:update'],
  'my-custom-readonly': ['ci:read']
};
```

## Débogage et Résolution de Problèmes

### Logs utiles

```bash
# Voir tous les logs d'authentification
docker logs cmdb-api 2>&1 | grep -i "auth\|jwt\|oidc"

# Voir les erreurs de validation JWT
docker logs cmdb-api 2>&1 | grep "Token invalide"

# Voir les problèmes de récupération JWKS
docker logs cmdb-api 2>&1 | grep "Impossible de récupérer"
```

### Erreurs courantes et solutions

| Erreur | Cause | Solution |
|--------|-------|----------|
| `jwt audience invalid` | OIDC_AUDIENCE incorrect | Vérifier la configuration du client dans le provider |
| `jwt issuer invalid` | OIDC_ISSUER incorrect | Vérifier l'URL du provider |
| `Impossible de récupérer la clé` | OIDC_JWKS_URI inaccessible | Vérifier la connectivité réseau |
| `fetch failed` | Problème réseau | Vérifier la résolution DNS et les pare-feux |

### Test de connectivité

```bash
# Tester l'accès au provider depuis le conteneur
docker exec cmdb-api curl -v https://your-provider.com/.well-known/openid_configuration

# Tester l'accès JWKS
docker exec cmdb-api curl -v https://your-provider.com/.well-known/jwks.json
```

### Validation manuelle d'un token

```bash
# Décoder un token JWT (header et payload)
echo "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9..." | cut -d. -f2 | base64 -d | jq

# Vérifier l'expiration
echo "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9..." | cut -d. -f2 | base64 -d | jq '.exp | todate'
```

## Déploiement en Production

### Checklist de sécurité

- [ ] `NODE_ENV=production`
- [ ] `JWT_SECRET` sécurisé (32+ caractères aléatoires)
- [ ] HTTPS obligatoire (`CORS_ORIGIN` sans localhost)
- [ ] `OIDC_ISSUER` et `OIDC_JWKS_URI` sur HTTPS
- [ ] Isolation réseau des conteneurs
- [ ] Monitoring des logs d'authentification
- [ ] Sauvegarde des secrets dans un gestionnaire de secrets

### Configuration de production type

```bash
docker run -d \
    --name cmdb-api-prod \
    --restart unless-stopped \
    --network cmdb-secure \
    -p 3000:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:$(cat /secrets/db-password)@db:5432/cmdb" \
    -e JWT_SECRET="$(cat /secrets/jwt-secret)" \
    -e OIDC_ISSUER="https://auth.company.com/realms/prod" \
    -e OIDC_JWKS_URI="https://auth.company.com/realms/prod/protocol/openid-connect/certs" \
    -e OIDC_AUDIENCE="cmdb-prod-api" \
    -e CORS_ORIGIN="https://cmdb.company.com" \
    -e BASE_HREF="/" \
    --health-cmd="curl -f http://localhost:3000/api/health || exit 1" \
    --health-interval=30s \
    --health-timeout=10s \
    --health-retries=3 \
    cmdb-api:latest
```

## Support

Pour toute question sur la configuration d'authentification :

1. Vérifiez les logs avec les commandes de débogage ci-dessus
2. Consultez la documentation de votre provider OIDC
3. Testez la configuration avec les exemples curl fournis
4. Ouvrez une issue sur GitHub avec les logs d'erreur