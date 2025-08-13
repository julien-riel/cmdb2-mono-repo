# Guide de Build et Déploiement Docker

Ce guide explique comment construire et déployer l'application CMDB2 dans un conteneur Docker unique contenant l'API et l'interface web.

## Architecture Docker

L'image Docker utilise un build multi-stage pour optimiser la taille finale (~150MB) :

1. **Stage web-builder** : Build de l'application React avec Vite
2. **Stage api-builder** : Build de l'API TypeScript avec les dépendances de développement
3. **Stage production** : Image finale Alpine avec Node.js, contenant uniquement les dépendances de production

## Construction de l'image

### Build simple

```bash
./build-docker.sh
```

### Build avec options

```bash
# Avec tag personnalisé
./build-docker.sh --name cmdb-prod --tag v1.2.3

# Avec base href personnalisé (pour déploiement sous-répertoire)
./build-docker.sh --base-href /cmdb/

# Exemple complet
./build-docker.sh --name my-cmdb --tag v2.0.0 --base-href /apps/cmdb/
```

## Déploiement

### Développement local

```bash
# Avec authentification désactivée
docker run -d \
    --name cmdb-api \
    --network cmdb2-mono-repo_default \
    -p 3000:3000 \
    -e NODE_ENV=development \
    -e DATABASE_URL="postgresql://postgres:password@localhost:5432/cmdb" \
    -e JWT_SKIP_VALIDATION=true \
    -e SKIP_JWT=true \
    cmdb-api:latest
```

### Production avec Docker Compose

```bash
# Déploiement de base (PostgreSQL + API/Web)
docker-compose -f docker-compose.prod.yml up -d

# Avec authentification Keycloak
docker-compose -f docker-compose.prod.yml --profile auth up -d
```

### Production avec Docker Run

```bash
docker run -d \
    --name cmdb-api \
    --restart unless-stopped \
    -p 80:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:password@db-host:5432/cmdb" \
    -e JWT_SECRET="your-secure-jwt-secret" \
    -e OIDC_ISSUER="https://your-keycloak.com/realms/cmdb" \
    -e OIDC_JWKS_URI="https://your-keycloak.com/realms/cmdb/protocol/openid-connect/certs" \
    -e OIDC_AUDIENCE="cmdb-api" \
    -e BASE_HREF="/" \
    cmdb-api:latest
```

#### Exemples de déploiement par provider

**Avec Keycloak:**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:pass@db:5432/cmdb" \
    -e OIDC_ISSUER="https://keycloak.mycompany.com/realms/cmdb" \
    -e OIDC_JWKS_URI="https://keycloak.mycompany.com/realms/cmdb/protocol/openid-connect/certs" \
    -e OIDC_AUDIENCE="account" \
    cmdb-api:latest
```

**Avec Azure AD:**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:pass@db:5432/cmdb" \
    -e OIDC_ISSUER="https://login.microsoftonline.com/12345678-1234-1234-1234-123456789012/v2.0" \
    -e OIDC_JWKS_URI="https://login.microsoftonline.com/12345678-1234-1234-1234-123456789012/discovery/v2.0/keys" \
    -e OIDC_AUDIENCE="87654321-4321-4321-4321-210987654321" \
    cmdb-api:latest
```

**Avec Auth0:**
```bash
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:pass@db:5432/cmdb" \
    -e OIDC_ISSUER="https://mycompany.auth0.com/" \
    -e OIDC_JWKS_URI="https://mycompany.auth0.com/.well-known/jwks.json" \
    -e OIDC_AUDIENCE="https://api.mycompany.com/cmdb" \
    cmdb-api:latest
```

## Variables d'environnement

### Variables requises

| Variable | Description | Exemple |
|----------|-------------|---------|
| `DATABASE_URL` | URL complète de connexion PostgreSQL | `postgresql://user:pass@host:5432/dbname` |

### Variables d'authentification

| Variable | Description | Défaut | Production |
|----------|-------------|--------|------------|
| `JWT_SECRET` | Secret pour signer les tokens JWT | - | ✅ Requis |
| `JWT_SKIP_VALIDATION` | Désactive la validation JWT | `false` | ❌ Interdit |
| `SKIP_JWT` | Bypass complet de l'auth | `false` | ❌ Interdit |
| `OIDC_ISSUER` | Issuer OIDC/Keycloak | - | ✅ Requis |
| `OIDC_JWKS_URI` | URI des clés publiques JWKS | - | ✅ Requis |
| `OIDC_AUDIENCE` | Audience attendue dans les tokens | - | ✅ Requis |
| `OIDC_ALGORITHMS` | Algorithmes JWT supportés | `RS256` | ❌ Optionnel |

#### Configuration par provider

**Keycloak:**
```bash
-e OIDC_ISSUER="https://keycloak.example.com/realms/cmdb"
-e OIDC_JWKS_URI="https://keycloak.example.com/realms/cmdb/protocol/openid-connect/certs"
-e OIDC_AUDIENCE="account"  # ou votre client_id personnalisé
```

**Azure AD / Microsoft Entra ID:**
```bash
-e OIDC_ISSUER="https://login.microsoftonline.com/{tenant-id}/v2.0"
-e OIDC_JWKS_URI="https://login.microsoftonline.com/{tenant-id}/discovery/v2.0/keys"
-e OIDC_AUDIENCE="{application-id}"
```

**Auth0:**
```bash
-e OIDC_ISSUER="https://{domain}.auth0.com/"
-e OIDC_JWKS_URI="https://{domain}.auth0.com/.well-known/jwks.json"
-e OIDC_AUDIENCE="{api-identifier}"
```

**Google Cloud Identity:**
```bash
-e OIDC_ISSUER="https://accounts.google.com"
-e OIDC_JWKS_URI="https://www.googleapis.com/oauth2/v3/certs"
-e OIDC_AUDIENCE="{client-id}.apps.googleusercontent.com"
```

**Okta:**
```bash
-e OIDC_ISSUER="https://{domain}.okta.com/oauth2/default"
-e OIDC_JWKS_URI="https://{domain}.okta.com/oauth2/default/v1/keys"
-e OIDC_AUDIENCE="api://default"
```

### Variables optionnelles

| Variable | Description | Défaut |
|----------|-------------|--------|
| `NODE_ENV` | Environnement d'exécution | `production` |
| `BASE_HREF` | Base path pour le déploiement web | `/` |
| `CORS_ORIGIN` | Origines CORS autorisées | `*` |
| `LOG_LEVEL` | Niveau de log (debug, info, warn, error) | `info` |
| `PORT` | Port d'écoute de l'API | `3000` |

### Support DATABASE_URL

L'application parse automatiquement `DATABASE_URL` pour extraire :
- Hôte
- Port
- Nom de la base de données
- Utilisateur
- Mot de passe

Format : `postgresql://username:password@hostname:port/database`

## Test de l'image

### Script de test automatisé

```bash
./test-docker-local.sh
```

Ce script :
1. Construit l'image
2. Démarre PostgreSQL si nécessaire
3. Lance le conteneur en mode test
4. Vérifie l'API (`/api/health`)
5. Vérifie l'interface web (`/`)

### Tests manuels

```bash
# Vérifier l'API
curl http://localhost:3000/api/health

# Vérifier l'interface web
curl http://localhost:3000/

# Vérifier les logs
docker logs cmdb-api

# Accéder au conteneur
docker exec -it cmdb-api sh
```

## Déploiement sous-répertoire

Pour déployer l'application dans un sous-répertoire (ex: `/apps/cmdb/`) :

### Au build

```bash
./build-docker.sh --base-href /apps/cmdb/
```

### Au runtime

```bash
docker run -d \
    -e BASE_HREF="/apps/cmdb/" \
    # ... autres variables ...
    cmdb-api:latest
```

**Note** : Le BASE_HREF au runtime remplace celui du build.

## Architecture de l'image

### Structure des fichiers

```
/app/
├── packages/
│   └── api/
│       ├── dist/           # API compilée
│       ├── public/         # Interface web (build React)
│       ├── migrations/     # Scripts de migration
│       ├── logs/           # Logs de l'application
│       └── node_modules/   # Dépendances de production
└── entrypoint.sh          # Script d'entrée
```

### Caractéristiques de sécurité

- ✅ Utilisateur non-root (`nodejs:1001`)
- ✅ Dumb-init pour la gestion des signaux
- ✅ Image Alpine minimale
- ✅ Uniquement les dépendances de production
- ✅ Permissions restrictives sur les fichiers

## Configuration de l'authentification avec un serveur d'auth

### Vue d'ensemble

L'application CMDB2 utilise l'authentification JWT/OIDC et peut s'intégrer avec tous les providers compatibles OpenID Connect :
- ✅ Keycloak
- ✅ Azure AD / Microsoft Entra ID  
- ✅ Auth0
- ✅ Google Cloud Identity
- ✅ Okta
- ✅ Amazon Cognito
- ✅ Tout provider OIDC compatible

### Architecture d'authentification

```
Frontend (React) ←→ Provider OIDC ←→ API (Express + JWT)
     │                                      │
     └── Tokens JWT ──────────────────────→ │
```

L'API valide les tokens JWT en :
1. Vérifiant la signature avec les clés publiques du provider (JWKS)
2. Validant l'issuer, l'audience et l'expiration
3. Extrayant les rôles pour l'autorisation

### Étapes de configuration

#### 1. Configurer le provider d'authentification

**Keycloak:**
1. Créer un realm `cmdb`
2. Créer deux clients :
   - `cmdb-api` (Bearer-only pour l'API)
   - `cmdb-frontend` (Public pour le web)
3. Créer les rôles : `cmdb-admin`, `cmdb-user`, `cmdb-readonly`
4. Assigner les rôles aux utilisateurs

**Azure AD:**
1. Créer une App Registration dans Azure Portal
2. Configurer les URI de redirection pour le frontend
3. Créer des App Roles dans le manifeste
4. Assigner les utilisateurs aux rôles

**Auth0:**
1. Créer une Application (SPA) pour le frontend
2. Créer une API pour l'application backend
3. Créer des rôles dans Auth0 Dashboard
4. Assigner les rôles aux utilisateurs

#### 2. Récupérer les informations OIDC

Chaque provider expose un endpoint de découverte à `.well-known/openid_configuration` :

```bash
# Keycloak
https://keycloak.example.com/realms/cmdb/.well-known/openid_configuration

# Azure AD
https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid_configuration

# Auth0
https://{domain}.auth0.com/.well-known/openid_configuration
```

Les informations importantes sont :
- `issuer` : L'issuer OIDC
- `jwks_uri` : L'URI des clés publiques JWKS

#### 3. Configurer les variables d'environnement

Utilisez les configurations spécifiques par provider documentées plus haut.

#### 4. Gestion des rôles et permissions

L'application mappe les rôles du provider vers des permissions internes :

| Rôle Provider | Permissions CMDB | Description |
|---------------|------------------|-------------|
| `cmdb-admin` | Toutes | Accès administrateur complet |
| `cmdb-user` | CRUD CI/Relations | Utilisateur standard |
| `cmdb-readonly` | Lecture seule | Consultation uniquement |

#### 5. Configuration du frontend

Le frontend doit être configuré pour s'authentifier avec le même provider :

```bash
# Variables d'environnement pour le frontend (runtime)
VITE_AUTH_MODE=keycloak
VITE_KEYCLOAK_URL=https://keycloak.example.com
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-frontend
```

### Test de la configuration

1. **Obtenir un token** via votre provider
2. **Tester l'API** avec le token :

```bash
# Exemple avec curl
curl -H "Authorization: Bearer <your-jwt-token>" \
     http://localhost:3000/api/health
```

3. **Vérifier les logs** de l'API pour diagnostiquer les problèmes

### Débogage de l'authentification

**Logs utiles:**
```bash
# Voir les logs d'authentification
docker logs cmdb-api | grep -i auth

# Voir les erreurs JWT
docker logs cmdb-api | grep -i jwt

# Voir les erreurs JWKS
docker logs cmdb-api | grep -i jwks
```

**Erreurs courantes:**
- **"jwt audience invalid"** : Vérifiez `OIDC_AUDIENCE`
- **"jwt issuer invalid"** : Vérifiez `OIDC_ISSUER`
- **"Impossible de récupérer la clé"** : Vérifiez `OIDC_JWKS_URI`
- **"fetch failed"** : Problème réseau vers le provider

### Sécurité et bonnes pratiques

#### Sécurisation du déploiement

1. **Variables d'environnement sensibles:**
```bash
# Utilisez des secrets Docker ou des gestionnaires de secrets
echo "your-jwt-secret" | docker secret create jwt_secret -
docker service create --secret jwt_secret cmdb-api:latest

# Ou utilisez des fichiers de configuration montés
docker run -v /secure/config:/app/config cmdb-api:latest
```

2. **HTTPS obligatoire en production:**
```bash
# Utilisez un reverse proxy avec SSL/TLS
# Nginx, Traefik, HAProxy, etc.
-e CORS_ORIGIN="https://mycompany.com"
```

3. **Validation stricte en production:**
```bash
# Ces variables DOIVENT être configurées en production
-e NODE_ENV=production
-e JWT_SECRET="$(openssl rand -base64 32)"
-e OIDC_ISSUER="https://secure-provider.com"
```

#### Monitoring de la sécurité

**Logs d'audit:**
```bash
# Surveiller les tentatives d'authentification
docker logs cmdb-api | grep "Erreur d'authentification"

# Surveiller les accès par rôle
docker logs cmdb-api | grep -E "(cmdb-admin|cmdb-user|cmdb-readonly)"
```

**Métriques de sécurité:**
- Nombre de tokens invalides
- Tentatives d'accès non autorisé
- Utilisation par rôle

#### Configuration réseau sécurisée

```bash
# Isolation réseau avec Docker
docker network create --driver bridge cmdb-secure
docker run --network cmdb-secure cmdb-api:latest

# Exposition minimale des ports
# Seul le port de l'API doit être exposé publiquement
-p 3000:3000  # API seulement
# Le port de la base de données ne doit PAS être exposé
```

### Configuration multi-environnement

#### Développement
```bash
docker run \
    -e NODE_ENV=development \
    -e JWT_SKIP_VALIDATION=true \
    -e CORS_ORIGIN="*" \
    cmdb-api:latest
```

#### Test/Staging
```bash
docker run \
    -e NODE_ENV=staging \
    -e OIDC_ISSUER="https://test-auth.company.com" \
    -e CORS_ORIGIN="https://test-cmdb.company.com" \
    cmdb-api:latest
```

#### Production
```bash
docker run \
    -e NODE_ENV=production \
    -e OIDC_ISSUER="https://auth.company.com" \
    -e CORS_ORIGIN="https://cmdb.company.com" \
    -e JWT_SECRET="$(cat /secure/jwt-secret)" \
    cmdb-api:latest
```

## Résolution des problèmes

### L'API ne démarre pas

```bash
# Vérifier les logs
docker logs cmdb-api

# Vérifier la connexion à la base de données
docker exec cmdb-api nc -zv <db-host> 5432

# Vérifier les variables d'environnement
docker exec cmdb-api env | grep -E "(DATABASE|JWT|NODE)"
```

### Erreur d'authentification

Pour le développement, assurez-vous d'avoir :
```bash
-e JWT_SKIP_VALIDATION=true
-e SKIP_JWT=true
```

Pour la production, vérifiez :
- `OIDC_ISSUER` est correct
- `OIDC_JWKS_URI` est accessible
- Le token JWT contient la bonne audience

### Base de données inaccessible

1. Vérifier le réseau Docker :
```bash
docker network ls
docker network inspect <network-name>
```

2. Tester la connexion :
```bash
docker exec cmdb-api pg_isready -h <db-host> -p 5432
```

3. Vérifier les credentials :
```bash
docker exec -e PGPASSWORD=<password> cmdb-api \
    psql -h <host> -U <user> -d <database> -c "SELECT 1"
```

## Performance et optimisation

### Taille de l'image

- Image de base : ~50MB (node:20-alpine)
- Dépendances API : ~60MB
- Build web : ~10MB
- **Total** : ~150MB

### Temps de build

- Build initial : ~2-3 minutes
- Builds suivants (avec cache) : ~30 secondes

### Consommation mémoire

- Au repos : ~100MB
- En charge : ~200-300MB
- Recommandé : 512MB minimum

## Intégration CI/CD

### GitHub Actions

```yaml
- name: Build Docker image
  run: |
    ./build-docker.sh \
      --name ${{ github.repository }} \
      --tag ${{ github.sha }}

- name: Push to registry
  run: |
    docker tag cmdb-api:latest registry.example.com/cmdb:${{ github.sha }}
    docker push registry.example.com/cmdb:${{ github.sha }}
```

### GitLab CI

```yaml
build:
  stage: build
  script:
    - ./build-docker.sh --tag $CI_COMMIT_SHA
    - docker tag cmdb-api:latest $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA
    - docker push $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA
```

## Mise à jour de l'application

```bash
# 1. Arrêter l'ancien conteneur
docker stop cmdb-api

# 2. Supprimer l'ancien conteneur
docker rm cmdb-api

# 3. Construire la nouvelle image
./build-docker.sh --tag v2.0.0

# 4. Démarrer le nouveau conteneur
docker run -d --name cmdb-api ... cmdb-api:v2.0.0

# 5. Nettoyer les anciennes images
docker image prune -f
```

## Monitoring

### Health check Docker

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1
```

### Métriques Prometheus (future)

```bash
# Endpoint de métriques
curl http://localhost:3000/metrics
```

### Logs structurés

Les logs sont au format JSON et peuvent être collectés par :
- ELK Stack (Elasticsearch, Logstash, Kibana)
- Grafana Loki
- CloudWatch
- Datadog

## Support

Pour toute question ou problème :
1. Consultez les logs : `docker logs cmdb-api`
2. Vérifiez la documentation : [README.md](README.md)
3. Ouvrez une issue sur GitHub