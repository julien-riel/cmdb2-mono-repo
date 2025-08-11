# Configuration d'environnement - CMDB API

Ce document décrit la configuration des différents environnements pour l'API CMDB avec authentification JWT.

## 📁 Fichiers de configuration

### Fichiers par environnement

- `.env.development` - Configuration pour le développement local
- `.env.test` - Configuration pour l'environnement de test/staging
- `.env.production` - Configuration pour la production
- `.env.example` - Template avec toutes les variables disponibles

### Chargement automatique

L'application charge automatiquement le fichier correspondant à `NODE_ENV`:

- `NODE_ENV=development` → `.env.development`
- `NODE_ENV=test` → `.env.test`
- `NODE_ENV=production` → `.env.production`

## 🚀 Démarrage rapide

### 1. Configuration initiale

```bash
# Copier le template pour votre environnement
cp .env.example .env.development

# Configurer selon vos besoins
npm run config:setup:dev
```

### 2. Validation de la configuration

```bash
# Valider avant déploiement
npm run config:validate
```

## 🔧 Variables d'environnement

### Variables de base

| Variable    | Description               | Défaut        |
| ----------- | ------------------------- | ------------- |
| `NODE_ENV`  | Environnement d'exécution | `development` |
| `PORT`      | Port d'écoute de l'API    | `3000`        |
| `LOG_LEVEL` | Niveau de logs            | `info`        |

### Base de données

| Variable      | Description       | Exemple     |
| ------------- | ----------------- | ----------- |
| `DB_HOST`     | Hôte PostgreSQL   | `localhost` |
| `DB_PORT`     | Port PostgreSQL   | `5432`      |
| `DB_NAME`     | Nom de la base    | `cmdb_dev`  |
| `DB_USER`     | Utilisateur BDD   | `postgres`  |
| `DB_PASSWORD` | Mot de passe BDD  | `password`  |
| `DB_SCHEMA`   | Schéma par défaut | `cmdb`      |

### Authentification JWT/OIDC

| Variable              | Description                | Exemple                                                        |
| --------------------- | -------------------------- | -------------------------------------------------------------- |
| `OIDC_ISSUER`         | URL du fournisseur OIDC    | `https://login.microsoftonline.com/tenant/v2.0`                |
| `OIDC_JWKS_URI`       | URL des clés JWKS          | `https://login.microsoftonline.com/tenant/discovery/v2.0/keys` |
| `OIDC_AUDIENCE`       | Client ID de l'application | `cmdb-api-client-id`                                           |
| `OIDC_ALGORITHMS`     | Algorithmes supportés      | `RS256`                                                        |
| `JWT_SKIP_VALIDATION` | Désactiver l'auth (dev)    | `true`/`false`                                                 |
| `JWT_CACHE_TTL`       | TTL cache JWKS (secondes)  | `3600`                                                         |

### Rate Limiting

| Variable                    | Description            | Défaut           |
| --------------------------- | ---------------------- | ---------------- |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Fenêtre de temps (ms)  | `900000` (15min) |
| `AUTH_RATE_LIMIT_MAX`       | Nombre max de requêtes | `100`            |

## 🌍 Configuration par environnement

### Développement

**Objectif**: Faciliter le développement local

```bash
# Authentification désactivée par défaut
JWT_SKIP_VALIDATION=true
SKIP_JWT=true

# CORS permissif
CORS_ORIGIN=*

# Logs détaillés
LOG_LEVEL=debug
```

**Commandes utiles**:

```bash
npm run config:setup:dev
npm run dev
```

### Test/Staging

**Objectif**: Valider l'intégration avec un fournisseur OIDC réel

```bash
# Authentification activée
JWT_SKIP_VALIDATION=false

# CORS restreint
CORS_ORIGIN=https://test-cmdb.company.com

# Configuration OIDC de test
OIDC_ISSUER=https://test-auth.company.com/realms/cmdb
```

**Commandes utiles**:

```bash
npm run config:setup:test
npm run config:validate
npm start
```

### Production

**Objectif**: Sécurité maximale et performance

```bash
# Authentification obligatoire
JWT_SKIP_VALIDATION=false
SKIP_JWT=false

# CORS strict
CORS_ORIGIN=https://cmdb.company.com

# Logs minimaux
LOG_LEVEL=warn

# Variables sensibles via secrets
DB_PASSWORD=${DB_PASSWORD}
OIDC_AUDIENCE=${AZURE_CLIENT_ID}
```

**Commandes utiles**:

```bash
npm run config:setup:prod
npm run config:validate
npm run build
npm start
```

## 🔒 Sécurité

### Variables sensibles

En production, utilisez des gestionnaires de secrets:

```bash
# Azure Key Vault
DB_PASSWORD=$(az keyvault secret show --vault-name MyVault --name db-password --query value -o tsv)

# Kubernetes Secrets
kubectl create secret generic cmdb-secrets \
  --from-literal=db-password=super-secret \
  --from-literal=azure-client-id=your-client-id
```

### Validation automatique

La configuration est validée automatiquement:

- Au démarrage (`prestart` hook)
- Via `npm run config:validate`
- Par environnement (production plus strict)

## 🧪 Tests de configuration

### Tester la connectivité OIDC

```bash
# Valider la configuration complète
npm run config:validate

# Test rapide des endpoints
curl -f $OIDC_JWKS_URI
```

### Déboguer la configuration

```bash
# Afficher la configuration chargée
npm run config:setup

# Tester sans authentification
JWT_SKIP_VALIDATION=true npm run dev
```

## 📚 Fournisseurs OIDC supportés

### Azure Active Directory

```bash
OIDC_ISSUER=https://login.microsoftonline.com/<tenant>/v2.0
OIDC_JWKS_URI=https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
OIDC_AUDIENCE=<your-app-registration-id>
```

### Keycloak

```bash
OIDC_ISSUER=https://keycloak.company.com/realms/cmdb
OIDC_JWKS_URI=https://keycloak.company.com/realms/cmdb/protocol/openid-connect/certs
OIDC_AUDIENCE=cmdb-api
```

### Auth0

```bash
OIDC_ISSUER=https://company.auth0.com/
OIDC_JWKS_URI=https://company.auth0.com/.well-known/jwks.json
OIDC_AUDIENCE=https://api.company.com/cmdb
```

## 🔧 Scripts utilitaires

| Script                      | Description                 |
| --------------------------- | --------------------------- |
| `npm run config:setup`      | Configuration interactive   |
| `npm run config:setup:dev`  | Configuration développement |
| `npm run config:setup:test` | Configuration test          |
| `npm run config:setup:prod` | Configuration production    |
| `npm run config:validate`   | Validation complète         |

## 🆘 Dépannage

### Erreur "OIDC_ISSUER requis"

```bash
# Vérifier la configuration
npm run config:validate

# Activer le mode développement
echo "JWT_SKIP_VALIDATION=true" >> .env.development
```

### Erreur de connectivité JWKS

```bash
# Tester l'URL JWKS
curl -v $OIDC_JWKS_URI

# Vérifier les certificats
openssl s_client -connect login.microsoftonline.com:443
```

### Configuration de production rejetée

```bash
# Lister les problèmes
npm run config:validate

# Exemples de corrections
export JWT_SKIP_VALIDATION=false
export CORS_ORIGIN=https://cmdb.company.com
```

---

✅ **Configuration terminée** ! Votre API CMDB est prête à démarrer avec l'authentification JWT.
