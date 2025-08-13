# Docker Deployment Guide - CMDB2

Guide de déploiement Docker pour CMDB2 - API et interface web dans une image unique.

## Quick Start

```bash
# 1. Builder l'image
./docker/build-docker.sh

# 2. Démarrer avec Docker
docker run -d \
    --name cmdb-api \
    -p 3000:3000 \
    -e DATABASE_URL="postgresql://user:pass@host:5432/cmdb" \
    cmdb-api:latest
```

## Architecture

**Image Docker unique** contenant :
- API Express.js (TypeScript)
- Interface web React (servie depuis `/public`)
- Build multi-stage optimisé (~150MB)

## Build

### Commandes

```bash
# Build simple
./docker/build-docker.sh

# Avec options
./docker/build-docker.sh --name my-cmdb --tag v1.0.0 --base-href /cmdb/
```

### Options

| Option | Description | Exemple |
|--------|-------------|---------|
| `--name` | Nom de l'image | `my-cmdb` |
| `--tag` | Tag de l'image | `v1.0.0` |
| `--base-href` | Base path web | `/cmdb/` |

## Déploiement

### Variables d'environnement requises

```bash
# Base de données (requis)
DATABASE_URL="postgresql://user:pass@host:5432/cmdb"

# Authentification (production)
OIDC_ISSUER="https://your-provider.com/realms/cmdb"
OIDC_JWKS_URI="https://your-provider.com/.../certs"
OIDC_AUDIENCE="cmdb-api"
```

### Modes de déploiement

#### 1. Développement (sans auth)

```bash
docker run -d \
    --name cmdb-dev \
    -p 3000:3000 \
    -e NODE_ENV=development \
    -e DATABASE_URL="postgresql://postgres:password@localhost:5432/cmdb" \
    -e SKIP_JWT=true \
    cmdb-api:latest
```

#### 2. Production avec Keycloak

```bash
docker run -d \
    --name cmdb-prod \
    -p 80:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:$(cat /secrets/db-pass)@db:5432/cmdb" \
    -e OIDC_ISSUER="https://keycloak.company.com/realms/cmdb" \
    -e OIDC_JWKS_URI="https://keycloak.company.com/realms/cmdb/protocol/openid-connect/certs" \
    -e OIDC_AUDIENCE="account" \
    cmdb-api:latest
```

#### 3. Production avec Azure AD

```bash
docker run -d \
    --name cmdb-prod \
    -p 80:3000 \
    -e NODE_ENV=production \
    -e DATABASE_URL="postgresql://user:pass@db:5432/cmdb" \
    -e OIDC_ISSUER="https://login.microsoftonline.com/{tenant-id}/v2.0" \
    -e OIDC_JWKS_URI="https://login.microsoftonline.com/{tenant-id}/discovery/v2.0/keys" \
    -e OIDC_AUDIENCE="{app-id}" \
    cmdb-api:latest
```

## Providers d'authentification supportés

| Provider | Status | Configuration |
|----------|--------|---------------|
| ✅ Keycloak | Testé | Voir [AUTH-SETUP.md](AUTH-SETUP.md#keycloak) |
| ✅ Azure AD | Supporté | Voir [AUTH-SETUP.md](AUTH-SETUP.md#azure-ad--microsoft-entra-id) |
| ✅ Auth0 | Supporté | Voir [AUTH-SETUP.md](AUTH-SETUP.md#auth0) |
| ✅ Google | Supporté | Voir [AUTH-SETUP.md](AUTH-SETUP.md#google-cloud-identity) |
| ✅ Okta | Supporté | Voir [AUTH-SETUP.md](AUTH-SETUP.md#okta) |

## Variables d'environnement

### Essentielles

| Variable | Description | Requis |
|----------|-------------|--------|
| `DATABASE_URL` | Connexion PostgreSQL | ✅ |
| `NODE_ENV` | Environnement | ❌ (défaut: production) |

### Authentification

| Variable | Description | Production |
|----------|-------------|------------|
| `SKIP_JWT` | Désactiver auth | ❌ Interdit |
| `OIDC_ISSUER` | Provider OIDC | ✅ Requis |
| `OIDC_JWKS_URI` | Clés publiques | ✅ Requis |
| `OIDC_AUDIENCE` | Audience JWT | ✅ Requis |

### Optionnelles

| Variable | Description | Défaut |
|----------|-------------|--------|
| `PORT` | Port d'écoute | `3000` |
| `BASE_HREF` | Base path web | `/` |
| `CORS_ORIGIN` | Origines CORS | `*` |
| `LOG_LEVEL` | Niveau de log | `info` |

## Test et validation

```bash
# Test automatique
./docker/test-docker-local.sh

# Test manuel
curl http://localhost:3000/api/health
curl http://localhost:3000/

# Logs
docker logs cmdb-api
```

## Résolution de problèmes

### L'API ne démarre pas

```bash
# Vérifier les logs
docker logs cmdb-api

# Vérifier la DB
docker exec cmdb-api nc -zv db-host 5432
```

### Erreurs d'authentification

```bash
# Logs d'auth
docker logs cmdb-api | grep -i "auth\|jwt"

# Tester la connectivité OIDC
docker exec cmdb-api curl -v https://your-provider.com/.well-known/openid_configuration
```

### Problèmes réseau

```bash
# Vérifier le réseau Docker
docker network ls
docker network inspect <network-name>
```

## Sécurité

### Checklist production

- [ ] `NODE_ENV=production`
- [ ] `SKIP_JWT=false` (ou non défini)
- [ ] `CORS_ORIGIN` configuré (pas `*`)
- [ ] HTTPS avec reverse proxy
- [ ] Secrets externalisés
- [ ] Monitoring activé

### Bonnes pratiques

```bash
# Utiliser des secrets Docker
echo "secret" | docker secret create jwt_secret -
docker service create --secret jwt_secret cmdb-api:latest

# Isolation réseau
docker network create --driver bridge cmdb-secure
docker run --network cmdb-secure cmdb-api:latest

# Health check
--health-cmd="curl -f http://localhost:3000/api/health || exit 1"
--health-interval=30s
```

## Architecture de fichiers

```
/app/
├── packages/api/
│   ├── dist/           # API compilée
│   ├── public/         # Interface web React
│   ├── migrations/     # Migrations DB
│   └── logs/           # Logs application
└── entrypoint.sh       # Script d'entrée
```

## Performance

- **Taille** : ~150MB (Alpine + Node.js + dépendances)
- **Mémoire** : 100MB repos, 200-300MB en charge
- **Build** : 2-3min initial, 30s avec cache

## Documentation complète

- **Configuration détaillée** : [DOCKER-BUILD.md](DOCKER-BUILD.md)
- **Setup authentification** : [AUTH-SETUP.md](AUTH-SETUP.md)
- **Documentation API** : [../packages/api/README.md](../packages/api/README.md)
- **Documentation web** : [../packages/web/README.md](../packages/web/README.md)

## Support

1. Vérifier les logs : `docker logs cmdb-api`
2. Consulter la documentation complète
3. Ouvrir une issue GitHub