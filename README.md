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

```bash
# Démarrer les deux applications en parallèle
npm run dev

# Démarrer uniquement l'API
npm run dev:api

# Démarrer uniquement le front-end
npm run dev:web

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

L'API sera accessible sur http://localhost:3000 et le front-end sur http://localhost:5173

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

## License

MIT