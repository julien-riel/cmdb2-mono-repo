# Guide d'Authentification CMDB2

Ce document décrit le système d'authentification du CMDB2 et ses différents modes de fonctionnement.

## Vue d'ensemble

Le CMDB2 supporte plusieurs modes d'authentification configurables pour s'adapter aux différents environnements :

- **Production** : Authentification complète via Keycloak (OIDC/JWT)
- **Développement** : Mode désactivé ou simulé pour faciliter le développement
- **Test** : Mode mock avec utilisateurs simulés

## Architecture d'authentification

### Composants

1. **Frontend (Web)** : Application React avec client Keycloak
2. **API Backend** : Validation JWT avec support multi-fournisseurs
3. **Keycloak** : Serveur d'authentification OIDC (optionnel)
4. **PostgreSQL** : Stockage des données (pas de gestion d'utilisateurs)

### Flux d'authentification

```
Utilisateur → Frontend → Keycloak → Token JWT
                ↓
            API Backend
                ↓
         Validation JWT
                ↓
         Accès autorisé
```

## Modes d'authentification

### 1. Mode Disabled (Développement rapide)

Le mode le plus simple pour le développement local. Aucune authentification requise.

**Configuration Frontend (packages/web/.env):**
```env
VITE_AUTH_MODE=disabled
```

**Configuration API (packages/api/.env):**
```env
SKIP_JWT=true
```

**Commande de démarrage:**
```bash
npm run dev
```

### 2. Mode Mock (Test d'interface)

Simule l'authentification sans serveur externe. Utile pour tester les interfaces avec différents rôles.

**Configuration Frontend (packages/web/.env):**
```env
VITE_AUTH_MODE=mock
VITE_MOCK_USER_EMAIL=admin@cmdb.local
VITE_MOCK_USER_NAME=Admin CMDB
VITE_MOCK_USER_ROLES=Admin,User
```

**Configuration API (packages/api/.env):**
```env
SKIP_JWT=false
# Utiliser les tokens générés pour les tests
```

**Génération de tokens de test:**
```bash
cd packages/api
npm run token:all  # Génère des tokens pour Admin, User et ReadOnly
```

### 3. Mode Keycloak (Production)

Authentification complète avec serveur Keycloak. Recommandé pour la production et les environnements de staging.

**Configuration Frontend (packages/web/.env):**
```env
VITE_AUTH_MODE=keycloak
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-frontend
```

**Configuration API (packages/api/.env):**
```env
SKIP_JWT=false
JWT_ISSUER=http://localhost:8080/realms/cmdb
JWT_AUDIENCE=account
JWT_ALGORITHMS=RS256
JWKS_URI=http://localhost:8080/realms/cmdb/protocol/openid-connect/certs
```

**Commande de démarrage avec Keycloak:**
```bash
# 1. Démarrer l'infrastructure (inclut Keycloak)
npm run docker:up

# 2. Configurer Keycloak (première fois seulement)
npm run keycloak:setup

# 3. Démarrer l'application avec authentification
npm run dev:auth
```

## Configuration de Keycloak

### Installation initiale

1. **Démarrer Keycloak:**
```bash
docker-compose --profile auth up -d
```

2. **Configurer le realm CMDB:**
```bash
npm run keycloak:setup
```

Cette commande configure automatiquement :
- Le realm `cmdb`
- Le client `cmdb-frontend` (public, pour le frontend)
- Le client `cmdb-api` (confidentiel, pour les tests API)
- Les rôles : `Admin`, `User`, `ReadOnly`
- Des utilisateurs de test

### Utilisateurs de test Keycloak

Après la configuration, les utilisateurs suivants sont disponibles :

| Email | Mot de passe | Rôles |
|-------|-------------|-------|
| admin@cmdb.local | admin123 | Admin, User |
| user@cmdb.local | user123 | User |
| readonly@cmdb.local | readonly123 | ReadOnly |

### Accès à l'interface Keycloak

- URL : http://localhost:8080
- Admin : admin / admin

## Rôles et permissions

### Rôles disponibles

1. **Admin** : Accès complet (CRUD sur toutes les ressources)
2. **User** : Lecture et écriture (CRUD limité)
3. **ReadOnly** : Lecture seule

### Mapping des permissions API

| Endpoint | ReadOnly | User | Admin |
|----------|----------|------|-------|
| GET /api/* | ✅ | ✅ | ✅ |
| POST /api/* | ❌ | ✅ | ✅ |
| PUT /api/* | ❌ | ✅ | ✅ |
| DELETE /api/* | ❌ | ❌ | ✅ |

## Commandes utiles

### Démarrage rapide

```bash
# Développement sans auth
npm run dev

# Développement avec Keycloak
npm run dev:auth

# Production (conteneurs Docker)
docker-compose --profile full up -d
```

### Gestion des tokens

```bash
cd packages/api

# Générer des tokens de test
npm run token:admin      # Token admin
npm run token:user       # Token utilisateur
npm run token:readonly   # Token lecture seule
npm run token:all        # Tous les tokens

# Obtenir un token Keycloak
npm run keycloak:token:admin
npm run keycloak:token:user
npm run keycloak:token:readonly
```

### Vérification de la configuration

```bash
# Vérifier la configuration API
cd packages/api
npm run config:validate

# Tester l'authentification
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/health
```

## Dépannage

### Problèmes courants

#### 1. Erreur "Invalid token"

**Causes possibles:**
- Token expiré (durée de vie : 1 heure)
- Mauvaise configuration du JWKS_URI
- Décalage horaire entre serveurs

**Solutions:**
- Régénérer le token : `npm run token:all`
- Vérifier JWKS_URI : `curl http://localhost:8080/realms/cmdb/protocol/openid-connect/certs`
- Synchroniser l'horloge système

#### 2. Keycloak ne démarre pas

**Causes possibles:**
- Port 8080 déjà utilisé
- Mémoire insuffisante

**Solutions:**
```bash
# Vérifier les ports
lsof -i :8080

# Augmenter la mémoire Docker
# Docker Desktop → Settings → Resources → Memory : 4GB minimum

# Redémarrer proprement
npm run docker:down
npm run docker:up
```

#### 3. Frontend ne se connecte pas à Keycloak

**Causes possibles:**
- CORS non configuré
- Mauvaise URL Keycloak

**Solutions:**
- Vérifier la configuration dans packages/web/.env
- Accéder directement à Keycloak : http://localhost:8080
- Vérifier les logs : `docker-compose logs keycloak`

### Logs et debugging

```bash
# Logs Keycloak
docker-compose logs -f keycloak

# Logs API avec debug JWT
cd packages/api
DEBUG=jwt npm run dev

# Vérifier la configuration active
cd packages/web
npm run build  # Affiche les variables d'environnement utilisées
```

## Migration depuis une ancienne version

Si vous migrez depuis une version sans authentification :

1. **Sauvegarder la configuration existante:**
```bash
cp packages/api/.env packages/api/.env.backup
cp packages/web/.env packages/web/.env.backup
```

2. **Mettre à jour la configuration:**
```bash
# API
cd packages/api
npm run config:setup:dev  # ou config:setup:prod

# Web
cd packages/web
cp .env.example .env
# Éditer .env selon vos besoins
```

3. **Tester en mode disabled d'abord:**
```bash
# Vérifier que tout fonctionne sans auth
npm run dev
```

4. **Activer progressivement l'authentification:**
```bash
# Tester avec mock
VITE_AUTH_MODE=mock npm run dev:web

# Puis avec Keycloak
npm run dev:auth
```

## Support et ressources

- **Documentation API** : packages/api/README.md
- **Documentation Frontend** : packages/web/README.md
- **Issues GitHub** : https://github.com/your-org/cmdb2-mono-repo/issues
- **Keycloak Documentation** : https://www.keycloak.org/documentation