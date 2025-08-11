# Configuration Keycloak pour l'API CMDB

## Statut actuel

✅ **Tests** : Configurés pour fonctionner sans authentification (`JWT_SKIP_VALIDATION=true` dans `.env.test`)  
✅ **Développement** : Configuré pour fonctionner sans authentification temporairement (`JWT_SKIP_VALIDATION=true` dans `.env.development`)  
✅ **Keycloak** : Serveur démarré et realm "cmdb" configuré avec client "cmdb-api" et utilisateur de test

## Configuration Keycloak terminée ✅

Keycloak est configuré avec :

- **Realm** : `cmdb`
- **Client** : `cmdb-api` (bearer-only, sécurisé)
- **Rôles** : `cmdb-admin`, `cmdb-user`, `cmdb-readonly`
- **Groupes** : `CMDB-Administrators`, `CMDB-Users`, `CMDB-Readers`
- **Utilisateurs de test** :
  - `admin.test` / `admin123` (admin)
  - `user.test` / `user123` (utilisateur)
  - `readonly.test` / `readonly123` (lecture seule)

**Script de configuration** : `npm run keycloak:setup`

### 2. Activer l'authentification dans l'API

Dans `.env.development`, changer :

```bash
# Activer l'authentification JWT
JWT_SKIP_VALIDATION=false
```

### 3. Tester l'authentification

1. **Obtenir un token** :

```bash
# Utiliser le script fourni
npm run keycloak:token

# Ou manuellement avec curl
curl -X POST http://localhost:8080/realms/cmdb/protocol/openid-connect/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=password" \
  -d "client_id=cmdb-api" \
  -d "username=votre-utilisateur" \
  -d "password=votre-mot-de-passe"
```

2. **Utiliser le token** :

```bash
curl -H "Authorization: Bearer VOTRE_TOKEN_ICI" \
  http://localhost:3000/api/health
```

## Scripts utiles

- `npm run dev` : Démarre l'API (actuellement sans auth)
- `npm test` : Lance les tests (sans auth)
- `docker-compose up -d` : Démarre Keycloak + PostgreSQL
- `npm run keycloak:setup` : Configure automatiquement Keycloak

# Tokens depuis Keycloak (recommandé)

npm run keycloak:token:admin # Token administrateur
npm run keycloak:token:user # Token utilisateur
npm run keycloak:token:readonly # Token lecture seule

# Ou tokens générés localement (pour dev/test)

npm run token:admin
npm run token:user
npm run token:readonly

## Configuration actuelle

### Tests (`.env.test`)

- `JWT_SKIP_VALIDATION=true` ✅
- `SKIP_JWT=true` ✅

### Développement (`.env.development`)

- `JWT_SKIP_VALIDATION=true` (temporaire) ⚠️
- Configuration Keycloak prête :
  - `OIDC_ISSUER=http://localhost:8080/realms/cmdb`
  - `OIDC_JWKS_URI=http://localhost:8080/realms/cmdb/protocol/openid-connect/certs`
  - `OIDC_AUDIENCE=cmdb-api`

## Problèmes résolus

1. ✅ **Tests cassés** : Mock de `jwks-client` créé dans `src/test/__mocks__/`
2. ✅ **Erreur module ES** : Configuration Jest mise à jour avec `moduleNameMapper`
3. ✅ **Initialisation conditionnelle** : JWTService n'est créé que si auth activée
4. ✅ **Base de données** : Configuration corrigée pour utiliser `cmdb` en dev

## Prochaines étapes

1. Configurer le realm Keycloak "cmdb"
2. Tester l'authentification avec un utilisateur réel
3. Changer `JWT_SKIP_VALIDATION=false` dans `.env.development`
4. Configurer la production avec Azure AD ou autre IdP
