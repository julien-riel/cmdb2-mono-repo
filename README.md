# CMDB2 Monorepo

Application de gestion de base de données de configuration (CMDB) avec API REST et interface web React.

## Structure du projet

Ce mono-repo contient deux packages principaux :

```
cmdb2-mono-repo/
├── packages/
│   ├── api/          # API REST (Node.js, Express, PostgreSQL)
│   └── web/          # Interface web (React, TypeScript, Vite)
├── docker-compose.yml
├── package.json
└── README.md
```

## Prérequis

- Node.js >= 18.0.0
- npm >= 9.0.0
- Docker et Docker Compose (pour PostgreSQL et Keycloak)

## Installation

1. Cloner le repository
2. Installer les dépendances :
```bash
npm install
```

## Commandes disponibles

### Développement

#### Modes d'authentification

**Mode développement sans authentification** (`npm run dev`) :
- API : Authentification désactivée (`NODE_ENV=development.noauth`)
- Web : Interface sans authentification
- Idéal pour le développement rapide et les tests locaux

**Mode développement avec authentification** (`npm run dev:auth`) :
- API : Authentification JWT/OIDC activée via Keycloak
- Web : Interface avec authentification Keycloak (`VITE_AUTH_MODE=keycloak`)
- Nécessite Keycloak configuré et démarré

```bash
# Démarrer SANS authentification (mode développement rapide)
npm run dev

# Démarrer AVEC authentification Keycloak
npm run dev:auth

# Démarrer uniquement l'API
npm run dev:api        # Sans auth
npm run dev:api:auth   # Avec auth

# Démarrer uniquement le front-end
npm run dev:web        # Sans auth
npm run dev:web:auth   # Avec auth Keycloak

# Démarrer les services Docker (PostgreSQL, Keycloak)
npm run docker:up

# Arrêter les services Docker
npm run docker:down
```

### Build

```bash
# Builder les deux applications
npm run build

# Builder uniquement l'API
npm run build:api

# Builder uniquement le front-end
npm run build:web
```

### Build Docker (API + Web dans une seule image)

Le projet supporte la création d'une image Docker unique contenant l'API et l'interface web. 
**Note**: En développement, le web est servi par Vite (port 5173), mais dans l'image Docker, il est servi directement par Express depuis le répertoire `public/` :

```bash
# Build simple avec les valeurs par défaut
./docker/build-docker.sh

# Build avec tag personnalisé
./docker/build-docker.sh --name cmdb-prod --tag v1.2.3

# Build avec base href personnalisé (pour déploiement sous-répertoire)
./docker/build-docker.sh --base-href /cmdb/

# Test local de l'image
./docker/test-docker-local.sh
```

#### Déploiement avec Docker Compose

```bash
# Déploiement production (PostgreSQL + API/Web)
docker-compose -f docker-compose.prod.yml up -d

# Déploiement avec authentification Keycloak
docker-compose -f docker-compose.prod.yml --profile auth up -d
```

#### Variables d'environnement Docker

L'image Docker supporte les variables d'environnement suivantes :

| Variable | Description | Requis | Défaut |
|----------|-------------|--------|--------|
| `DATABASE_URL` | URL de connexion PostgreSQL | ✅ | - |
| `JWT_SECRET` | Secret pour les tokens JWT | ❌ | - |
| `BASE_HREF` | Base href pour le déploiement web | ❌ | `/` |
| `NODE_ENV` | Environnement d'exécution | ❌ | `production` |
| `SKIP_JWT` | Bypass de l'authentification | ❌ | `false` |
| `CORS_ORIGIN` | Origines CORS autorisées | ❌ | `*` |
| `OIDC_ISSUER` | Issuer OIDC pour Keycloak/Azure | ❌ | - |
| `OIDC_JWKS_URI` | URI JWKS pour validation JWT | ❌ | - |

#### Architecture Docker

L'image utilise un build multi-stage pour optimiser la taille :
1. **Stage web-builder** : Build de l'application React avec Vite
2. **Stage api-builder** : Build de l'API TypeScript
3. **Stage production** : Image finale Alpine avec Node.js, contenant l'API compilée et les fichiers web statiques

L'API sert automatiquement les fichiers statiques du web depuis le répertoire `public/` et redirige toutes les routes non-API vers `index.html` pour le routing côté client React.

### Tests

```bash
# Lancer tous les tests
npm run test

# Tests de l'API
npm run test:api

# Tests du front-end
npm run test:web
```

### Linting et formatage

```bash
# Linter les deux projets
npm run lint

# Linter l'API
npm run lint:api

# Linter le front-end
npm run lint:web
```

### Nettoyage

```bash
# Nettoyer les artifacts de build
npm run clean
```

## Configuration

### API

L'API utilise des variables d'environnement pour sa configuration. Voir `packages/api/README.md` pour plus de détails.

Configuration rapide :
```bash
cd packages/api
npm run config:setup:dev
```

### Front-end

Le front-end se configure via les variables d'environnement Vite. Voir `packages/web/README.md` pour plus de détails.

## Démarrage rapide

### Sans authentification (développement simple)

1. Démarrer la base de données :
```bash
npm run docker:up
```

2. Configurer l'API (première fois seulement) :
```bash
cd packages/api
npm run config:setup:dev
cd ../..
```

3. Démarrer les applications :
```bash
npm run dev
```

L'API sera accessible sur http://localhost:3000 et le front-end sur http://localhost:5173 (servi par Vite en mode développement)

### Avec authentification Keycloak

1. Démarrer les services Docker (PostgreSQL + Keycloak) :
```bash
npm run docker:up
```

2. Configurer Keycloak (première fois seulement) :
```bash
npm run keycloak:setup
```

3. Démarrer les applications avec authentification :
```bash
npm run dev:auth
```

#### Utilisateurs de développement Keycloak

**Note** : L'authentification se fait avec l'adresse courriel, pas le nom d'utilisateur.

| Courriel | Mot de passe | Nom d'utilisateur | Rôle Keycloak | Permissions CMDB |
|----------|--------------|-------------------|---------------|------------------|
| `admin@cmdb.local` | `admin123` | admin.test | `cmdb-admin` | Accès complet (CRUD + suppression + administration) |
| `user@cmdb.local` | `user123` | user.test | `cmdb-user` | Accès standard (CRUD sur CI et relations) |
| `readonly@cmdb.local` | `readonly123` | readonly.test | `cmdb-readonly` | Lecture seule sur toutes les ressources |

**Connexion** : http://localhost:5173 → Cliquer sur "Se connecter" → Utiliser le **courriel** et le mot de passe ci-dessus

#### Configuration des rôles et groupes Keycloak

Le script `npm run keycloak:setup` configure automatiquement :

**Rôles Keycloak** :
- `cmdb-admin` : Administrateur avec tous les droits
- `cmdb-user` : Utilisateur standard avec droits CRUD
- `cmdb-readonly` : Utilisateur en lecture seule

**Groupes Keycloak** (créés mais non utilisés par défaut) :
- `CMDB-Administrators` : Groupe pour les administrateurs
- `CMDB-Users` : Groupe pour les utilisateurs standards  
- `CMDB-Readers` : Groupe pour les utilisateurs en lecture seule

**Mapping des permissions** dans l'application :

| Rôle Keycloak | Permissions accordées |
|---------------|----------------------|
| `cmdb-admin` | `ci:create`, `ci:read`, `ci:update`, `ci:delete`, `ci:admin`, `class:manage`, `relation:manage`, `relation:create`, `relation:read`, `relation:update`, `relation:delete`, `admin:read` |
| `cmdb-user` | `ci:admin`, `ci:create`, `ci:read`, `ci:update`, `relation:create`, `relation:read`, `relation:update` |
| `cmdb-readonly` | `ci:read`, `relation:read` |

L'API sera accessible sur http://localhost:3000 (avec JWT requis) et le front-end sur http://localhost:5173

### Intégration avec d'autres providers d'authentification

CMDB2 supporte tous les providers compatibles OIDC/OAuth2 :

| Provider | Status | Configuration |
|----------|--------|---------------|
| ✅ Keycloak | Testé | `OIDC_ISSUER=https://keycloak.com/realms/cmdb` |
| ✅ Azure AD | Supporté | `OIDC_ISSUER=https://login.microsoftonline.com/{tenant}/v2.0` |
| ✅ Auth0 | Supporté | `OIDC_ISSUER=https://{domain}.auth0.com/` |
| ✅ Google | Supporté | `OIDC_ISSUER=https://accounts.google.com` |
| ✅ Okta | Supporté | `OIDC_ISSUER=https://{domain}.okta.com/oauth2/default` |

Voir [docker/README.md](docker/README.md) pour la configuration détaillée.

## Architecture

### API (`packages/api`)

- **Framework** : Express.js avec TypeScript
- **Base de données** : PostgreSQL avec modèle EAV
- **Authentification** : JWT/OIDC (Keycloak, Azure AD)
- **Tests** : Jest avec 76+ tests
- **Documentation** : OpenAPI/Swagger

### Front-end (`packages/web`)

- **Framework** : React 18 avec TypeScript
- **Build tool** : Vite
- **UI** : Material-UI (MUI)
- **State management** : Zustand
- **Routing** : React Router v6
- **Tests** : Vitest et Playwright

## Documentation

- [Guide d'authentification](AUTHENTICATION.md)
- [Intégration Microsoft Entra ID](ENTRA-ID-INTEGRATION.md)
- [Documentation API](packages/api/README.md)
- [Documentation Front-end](packages/web/README.md)
- [Guide de configuration](packages/api/CONFIGURATION.md)
- [Setup Keycloak](packages/api/KEYCLOAK-SETUP.md)

## Développement

### Workspaces NPM

Ce projet utilise les workspaces NPM pour gérer les dépendances. Les commandes peuvent être exécutées depuis la racine :

```bash
# Installer une dépendance dans l'API
npm install express --workspace=@cmdb2/api

# Installer une dépendance dans le front-end
npm install axios --workspace=@cmdb2/web

# Installer une dépendance de développement globale
npm install -D concurrently
```

### Git Workflow

1. Créer une branche feature : `git checkout -b feature/ma-feature`
2. Commiter les changements : `git commit -m "feat: description"`
3. Pousser la branche : `git push origin feature/ma-feature`
4. Créer une Pull Request

## Tests avancés avec Claude Code

### Configuration du serveur MCP Playwright

Pour bénéficier de tests automatisés avancés directement depuis Claude Code, vous pouvez configurer le serveur MCP (Model Context Protocol) de Playwright :

```bash
# Ajouter le serveur Playwright MCP
claude mcp add playwright -- npx -y @playwright/mcp@latest
```

### Utilisation après configuration

Une fois le serveur MCP Playwright configuré, vous pourrez utiliser des commandes en langage naturel pour :

- **Tests d'authentification** : "Teste le flux de connexion avec l'utilisateur admin@cmdb.local"
- **Tests de navigation** : "Vérifie que la navigation entre les pages CI fonctionne correctement"
- **Tests responsive** : "Prends une capture d'écran de la page Dashboard sur mobile"
- **Tests de formulaires** : "Teste la création d'un nouveau Configuration Item avec validation"
- **Tests de recherche** : "Vérifie que la recherche de CI retourne des résultats filtrés"
- **Tests d'erreurs** : "Teste la gestion des erreurs 404 et 500"
- **Tests de performance** : "Vérifie que la liste des CI se charge en moins de 2 secondes"

Cette intégration permet d'exécuter et de déboguer les tests E2E directement depuis l'interface Claude Code, sans avoir à basculer entre différents outils.

## License

MIT