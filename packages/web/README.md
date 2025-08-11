# CMDB Web Interface

Interface web moderne pour la Configuration Management Database (CMDB).

## 🚀 Technologies

- **Frontend Framework**: React 18 avec TypeScript
- **Build Tool**: Vite
- **UI Library**: Ant Design 5
- **State Management**: Zustand
- **Data Fetching**: TanStack Query (React Query)
- **HTTP Client**: Axios
- **Testing**: Vitest, React Testing Library, Playwright
- **Code Quality**: ESLint, Prettier, Husky

## 📋 Prérequis

- Node.js 18+
- npm 9+
- API CMDB disponible sur http://localhost:3000

## 🛠️ Installation

```bash
# Cloner le repository
git clone https://github.com/julien-riel/cmdb-2-web.git
cd cmdb-2-web

# Installer les dépendances
npm install

# Installer Playwright pour les tests E2E
npx playwright install
```

## 🚀 Démarrage Rapide

```bash
# 1. Configurer l'authentification (optionnel)
cp .env.example .env
# Éditer .env si nécessaire (par défaut: auth désactivée)

# 2. Démarrer le serveur de développement
npm run dev

# L'application sera disponible sur http://localhost:5173
```

> Note: l'URL de l'API est configurée via `VITE_API_URL` (ex: `http://localhost:3000/api`).

### Modes de Démarrage

- **Développement simple** : `VITE_AUTH_MODE=disabled` (par défaut)
  - Accès direct au dashboard sans authentification
  
- **Test d'authentification** : `VITE_AUTH_MODE=mock`
  - Page de login fonctionnelle avec credentials simulés
  
- **Production avec Keycloak** : `VITE_AUTH_MODE=keycloak`
  - Authentification complète (nécessite un serveur Keycloak)

## 📦 Scripts Disponibles

| Commande | Description |
|----------|-------------|
| `npm run dev` | Démarre le serveur de développement |
| `npm run build` | Compile l'application pour la production |
| `npm run preview` | Prévisualise le build de production |
| `npm test` | Lance les tests unitaires (exit automatique) |
| `npm run test:watch` | Lance les tests unitaires en mode watch |
| `npm run test:ui` | Lance les tests avec interface graphique |
| `npm run test:coverage` | Génère le rapport de couverture |
| `npm run test:e2e` | Lance les tests E2E (Chromium uniquement) |
| `npm run test:e2e:headed` | Lance les tests E2E en mode visuel |
| `npm run test:e2e:debug` | Lance les tests E2E en mode debug |
| `npm run test:e2e:ui` | Interface graphique Playwright |
| `npm run lint` | Vérifie le code avec ESLint |
| `npm run format` | Formate le code avec Prettier |
| `npm run typecheck` | Vérifie les types TypeScript |
| `npm run generate:types` | Génère les types depuis l'OpenAPI |

## 📁 Structure du Projet

```
cmdb-2-web/
├── doc/                    # Documentation du projet
│   ├── api/               # Spécifications API
│   │   ├── open-api.yaml  # Définition OpenAPI
│   │   └── specifications-fonctionnelles.md
│   ├── architecture-solution.md
│   └── plan-realisation-sprints.md
├── src/
│   ├── components/        # Composants React réutilisables
│   │   ├── ErrorBoundary/ # Gestion des erreurs
│   │   ├── Layout/        # Mise en page principale
│   │   └── Loading/       # Indicateurs de chargement
│   ├── hooks/             # Hooks React personnalisés
│   ├── pages/             # Pages de l'application
│   ├── services/          # Services API et logique métier
│   │   └── api.ts         # Configuration Axios
│   ├── stores/            # Stores Zustand
│   │   └── authStore.ts   # Gestion de l'authentification
│   ├── styles/            # Styles globaux CSS
│   ├── test/              # Configuration des tests
│   ├── types/             # Types TypeScript
│   │   ├── api.ts         # Types générés depuis OpenAPI
│   │   └── index.ts       # Types de l'application
│   ├── utils/             # Fonctions utilitaires
│   ├── App.tsx            # Composant racine
│   ├── App.test.tsx       # Tests du composant racine
│   └── main.tsx           # Point d'entrée
├── e2e/                   # Tests end-to-end Playwright
├── public/                # Assets statiques
├── .eslintrc.json         # Configuration ESLint
├── .gitignore            
├── .prettierrc            # Configuration Prettier
├── index.html             # HTML principal
├── package.json          
├── playwright.config.ts   # Configuration Playwright
├── tsconfig.json          # Configuration TypeScript
├── vite.config.ts         # Configuration Vite
└── vitest.config.ts       # Configuration Vitest
```

## 🔗 API REST

L'application consomme l'API REST de la CMDB exposée sur `http://localhost:3000`.

### Endpoints Principaux

| Endpoint | Description |
|----------|-------------|
| `/api/` | Informations générales de l'API |
| `/api/health` | État de santé du système |
| `/api/ci` | Gestion des Configuration Items |
| `/api/classes` | Gestion des classes de CI |
| `/api/relations` | Relations entre CI |
| `/api/environments` | Environnements disponibles |
| `/api/history` | Historique des modifications |
| `/api/auth` | Authentification et autorisation |

## 🏗️ Architecture Technique

### Frontend
- **React 18** avec TypeScript pour une application robuste et maintenable
- **Vite** pour des temps de build ultra-rapides et HMR performant
- **Ant Design** pour une UI professionnelle et cohérente
- **Zustand** pour une gestion d'état simple et performante
- **TanStack Query** pour la synchronisation des données serveur

### Gestion de l'État
- **État local**: React hooks (useState, useReducer)
- **État global**: Zustand stores
- **État serveur**: TanStack Query avec cache intelligent

### Sécurité
- Authentification JWT avec refresh token automatique
- Intercepteurs Axios pour la gestion des tokens
- Protection des routes basée sur les rôles
- Validation des entrées côté client

## 🧪 Tests

### Tests Unitaires
```bash
# Lancer les tests (exit automatique)
npm test

# Mode watch pour le développement
npm run test:watch

# Avec interface graphique
npm run test:ui

# Avec couverture de code
npm run test:coverage
```

### Tests E2E
```bash
# Lancer les tests E2E (rapide - Chromium uniquement)
npm run test:e2e

# Mode visuel (voir les tests s'exécuter)
npm run test:e2e:headed

# Mode debug (pas à pas)
npm run test:e2e:debug

# Interface graphique Playwright
npm run test:e2e:ui
```

### Notes sur les Tests
- La base de données n'est PAS réinitialisée entre les tests
- L'API de test est disponible sur `http://localhost:3000`
- Les tests E2E utilisent Playwright pour une compatibilité multi-navigateurs

## 🔐 Authentification

L'application supporte plusieurs modes d'authentification configurables via les variables d'environnement :

### Configuration

Créer un fichier `.env` à la racine du projet (ou copier `.env.example`) :

```bash
# Configuration de l'authentification
# Options: keycloak, mock, disabled
VITE_AUTH_MODE=disabled

# Configuration Keycloak (si VITE_AUTH_MODE=keycloak)
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-frontend

# Mode développement (si VITE_AUTH_MODE=mock)
VITE_MOCK_USER_EMAIL=admin@cmdb.local
VITE_MOCK_USER_ROLES=Admin,User
```

### Modes d'Authentification

#### 1. Mode Désactivé (Développement)
```bash
VITE_AUTH_MODE=disabled
```
- **Usage** : Développement sans serveur d'authentification
- **Comportement** : Accès direct au dashboard avec utilisateur local
- **Avantages** : Démarrage rapide, pas de dépendances externes

#### 2. Mode Mock (Développement avec Auth)
```bash
VITE_AUTH_MODE=mock
```
- **Usage** : Tests d'authentification sans Keycloak
- **Comportement** : Page de login fonctionnelle avec credentials simulés
- **Credentials** : N'importe quel email/mot de passe fonctionne
- **Avantages** : Test des flows d'authentification

#### 3. Mode Keycloak (Production)
```bash
VITE_AUTH_MODE=keycloak
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-frontend
```
- **Usage** : Production avec serveur Keycloak
- **Comportement** : Authentification complète via OpenID Connect
- **Prérequis** : Serveur Keycloak configuré et accessible

### Flux d'Authentification JWT

1. **Login** avec email/mot de passe (ou redirect Keycloak)
2. **Réception** des tokens (access + refresh)
3. **Stockage sécurisé** dans le store Zustand avec persistance
4. **Refresh automatique** avant expiration du token
5. **Logout** avec nettoyage des tokens et invalidation côté serveur

### Gestion des Rôles et Permissions

L'application supporte un système de permissions basé sur les rôles :

- **Admin** : Accès complet (CI, Classes, Relations, Administration)
- **User** : Accès lecture/écriture (CI, Relations)
- **ReadOnly** : Accès lecture seule

Les permissions sont extraites des tokens JWT et contrôlent :
- La navigation (menu adaptatif)
- L'accès aux routes (protection automatique)  
- Les actions disponibles (boutons, formulaires)

### Sécurité

- **Tokens JWT** avec signature et expiration
- **Refresh tokens** pour le renouvellement automatique
- **Intercepteurs Axios** pour la gestion transparente des tokens
- **Protection des routes** basée sur les permissions
- **Validation côté client** des formulaires d'authentification
- **Logout sécurisé** avec invalidation serveur (mode Keycloak)

## 📈 État du Projet

### 🎯 MVP Complet (94% ✅)

- [x] **Sprint 0**: Setup infrastructure technique ✅ **TERMINÉ**
- [x] **Sprint 1**: Authentification et layout principal ✅ **TERMINÉ**
- [x] **Sprint 2**: Dashboard et informations système ✅ **TERMINÉ**
- [x] **Sprint 3**: Gestion des CI - Liste et recherche ✅ **TERMINÉ**
- [x] **Sprint 4**: Gestion des CI - Détail et CRUD ✅ **TERMINÉ**
- [x] **Sprint 5**: Gestion des classes et attributs ✅ **TERMINÉ**
- [x] **Sprint 6**: Gestion des relations ✅ **TERMINÉ**
- [x] **Sprint 7**: Historique et audit ✅ **TERMINÉ**
- [x] **Sprint 7.5**: Interface d'audit centralisée ✅ **TERMINÉ**
- [x] **Sprint 8**: Polish, tests et documentation ✅ **TERMINÉ**

### 📊 Métriques Actuelles (03/08/2025)
- **Tests E2E** : 53/53 passent (100% ✅)
- **Build Production** : ✅ Fonctionnel avec Vite
- **Performance** : 
  - ✅ Bundle optimisé : 1.07MB (réduit de 30%)
  - ✅ Code splitting sur toutes les pages
  - ✅ Lazy loading implémenté
  - ✅ Temps de chargement < 2s
- **Qualité Code** :
  - ✅ TypeScript strict sans erreurs
  - ✅ ESLint et Prettier configurés
  - ✅ Architecture modulaire et réutilisable
- **Fonctionnalités** : ✅ Toutes les fonctionnalités core implémentées

## 🤝 Contribution

1. Fork le projet
2. Créer une branche (`git checkout -b feature/AmazingFeature`)
3. Commit les changements (`git commit -m 'Add some AmazingFeature'`)
4. Push vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrir une Pull Request

## 📝 Conventions de Code

- **TypeScript** : Mode strict activé
- **Formatage** : Prettier avec 2 espaces d'indentation
- **Linting** : ESLint avec règles React
- **Commits** : Messages conventionnels (feat, fix, docs, etc.)
- **Tests** : Coverage minimum de 80%

## 🐛 Résolution de Problèmes

### L'API n'est pas accessible
- Vérifier que l'API CMDB est lancée sur `http://localhost:3000`
- Vérifier les logs de la console du navigateur
- Vérifier la configuration du proxy dans `vite.config.ts`

### Problèmes d'authentification

#### Redirection infinie vers /login
- Vérifier la variable `VITE_AUTH_MODE` dans `.env`
- En mode `keycloak`, s'assurer que le serveur Keycloak est accessible
- Vider le localStorage du navigateur pour réinitialiser l'état

#### Serveur Keycloak non accessible
```bash
# Passer en mode développement temporairement
echo "VITE_AUTH_MODE=disabled" > .env
npm run dev
```

#### Erreur "Invalid authentication mode"
- Vérifier que `VITE_AUTH_MODE` est défini à `keycloak`, `mock`, ou `disabled`
- Redémarrer le serveur de développement après modification du `.env`

#### Token JWT expiré
- L'application devrait automatiquement rafraîchir le token
- Si le problème persiste, se déconnecter/reconnecter
- Vérifier les logs de la console pour les erreurs de refresh

### Erreurs de types TypeScript
- Régénérer les types : `npm run generate:types`
- Vérifier que le fichier `doc/api/open-api.yaml` est à jour

### Tests E2E échouent
- S'assurer que l'API est disponible
- Installer les navigateurs : `npx playwright install`
- Vérifier les sélecteurs dans les tests
- Les tests utilisent le mode auth `disabled` par défaut

## 📄 Licence

ISC

## 👥 Auteurs

- Julien Riel - [GitHub](https://github.com/julien-riel)

## 🙏 Remerciements

- Équipe API CMDB pour les endpoints REST
- Communauté React pour l'écosystème
- Ant Design pour les composants UI