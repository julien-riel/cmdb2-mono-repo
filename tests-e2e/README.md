# Tests E2E Playwright - CMDB2

Tests end-to-end automatisés pour l'application CMDB2 utilisant Playwright.

## 📋 Prérequis

- Node.js 18+
- NPM ou YARN
- Application CMDB2 en cours d'exécution (API + Web)

## 🚀 Installation

```bash
# Se placer dans le répertoire des tests
cd tests-e2e

# Installer les dépendances
npm install

# Installer les navigateurs Playwright
npx playwright install
```

## ▶️ Exécution des Tests

### Lancer tous les tests

```bash
npm test
```

### Lancer les tests en mode visuel (headed)

```bash
npm run test:headed
```

### Lancer les tests en mode debug

```bash
npm run test:debug
```

### Lancer l'interface UI de Playwright

```bash
npm run test:ui
```

### Lancer des tests spécifiques

```bash
# Tests du dashboard
npm run test:dashboard

# Tests des Configuration Items
npm run test:ci

# Tests des Classes
npm run test:classes

# Tests de l'Audit
npm run test:audit
```

### Voir le rapport HTML

```bash
npm run test:report
```

## 📁 Structure des Tests

```
tests-e2e/
├── tests/
│   ├── 01-dashboard.spec.ts      # Tests du tableau de bord
│   ├── 02-ci-list.spec.ts        # Tests de la liste des CI
│   ├── 03-ci-detail.spec.ts      # Tests du détail d'un CI
│   ├── 04-ci-create.spec.ts      # Tests de création de CI
│   ├── 05-classes.spec.ts        # Tests des classes et du designer
│   └── 06-audit.spec.ts          # Tests du centre d'audit
├── screenshots/                   # Captures d'écran générées
├── test-results/                  # Résultats des tests
├── test-report/                   # Rapport HTML
├── playwright.config.ts           # Configuration Playwright
├── package.json                   # Dépendances
└── README.md                      # Ce fichier
```

## 🧪 Scénarios de Test

### 1. Dashboard (01-dashboard.spec.ts)
- ✅ Affichage des statistiques principales
- ✅ État du système (API, Base de données)
- ✅ Informations utilisateur
- ✅ Actions rapides
- ✅ Navigation
- ✅ Bouton actualiser

**Tests**: 7 scénarios

### 2. Liste des CI (02-ci-list.spec.ts)
- ✅ Affichage de la liste avec tableau
- ✅ Filtres de recherche
- ✅ Boutons d'action (Créer, Exporter)
- ✅ Navigation vers détail
- ✅ Actions individuelles (voir, éditer, supprimer)
- ✅ Pagination
- ✅ Recherche par texte
- ✅ Actualisation

**Tests**: 10 scénarios

### 3. Détail d'un CI (03-ci-detail.spec.ts)
- ✅ Informations générales
- ✅ Métadonnées
- ✅ Onglets de navigation
- ✅ Navigation entre onglets
- ✅ Onglet Attributs
- ✅ Onglet Relations avec graphique
- ✅ Boutons d'action
- ✅ Bouton retour
- ✅ Breadcrumb

**Tests**: 10 scénarios

### 4. Création de CI (04-ci-create.spec.ts)
- ✅ Formulaire de création
- ✅ Champs obligatoires
- ✅ Sélection de classe et attributs dynamiques
- ✅ Création avec succès
- ✅ Bouton annuler
- ✅ Validation des champs
- ✅ Sélecteurs (statut, environnement)
- ✅ Champ JSON avancé
- ✅ Breadcrumb
- ✅ Bouton retour

**Tests**: 10 scénarios

### 5. Classes (05-classes.spec.ts)

#### Liste des classes
- ✅ Affichage de la liste
- ✅ Informations des classes
- ✅ Différenciation concrètes/abstraites
- ✅ Relations parent-enfant
- ✅ Boutons d'action
- ✅ Recherche par nom
- ✅ Filtre par type
- ✅ Pagination
- ✅ Navigation vers designer
- ✅ Actions individuelles

**Tests**: 10 scénarios

#### Designer de schéma
- ✅ Affichage du designer
- ✅ Statistiques
- ✅ Légende
- ✅ Contrôles de zoom
- ✅ Toggle toutes classes / abstraites
- ✅ Bouton réinitialiser
- ✅ Bouton exporter PNG
- ✅ Bouton retour

**Tests**: 8 scénarios

### 6. Audit (06-audit.spec.ts)
- ✅ Titre du centre d'audit
- ✅ Statistiques principales
- ✅ Onglets du dashboard
- ✅ Activité (créations, modifications, suppressions)
- ✅ Utilisateurs les plus actifs
- ✅ Répartition par type d'entité
- ✅ Activité récente
- ✅ Navigation entre onglets
- ✅ Boutons actualiser et exporter
- ✅ Graphiques et visualisations
- ✅ Captures d'écran multiples

**Tests**: 14 scénarios

## 📊 Total: 69 scénarios de test

## 🔧 Configuration

La configuration se trouve dans `playwright.config.ts`:

- **Base URL**: http://localhost:5173
- **Timeout**: 30 secondes par test
- **Screenshots**: En cas d'échec uniquement
- **Vidéos**: Conservées en cas d'échec
- **Trace**: Activé sur la première réexécution
- **Navigateurs**: Chromium (par défaut)
- **Exécution parallèle**: Activée

### Modifier la base URL

Si votre application tourne sur un autre port, modifiez `playwright.config.ts`:

```typescript
use: {
  baseURL: 'http://localhost:VOTRE_PORT',
}
```

## 🎯 Bonnes Pratiques

1. **Avant de lancer les tests**, assurez-vous que:
   - L'API est démarrée (port 3000)
   - L'application web est démarrée (port 5173)
   - La base de données est accessible

2. **Exécution en mode headless** (par défaut):
   - Plus rapide
   - Idéal pour CI/CD
   - Génère des captures d'écran en cas d'échec

3. **Exécution en mode headed** (`--headed`):
   - Visualiser l'exécution des tests
   - Utile pour le développement
   - Debug plus facile

4. **Mode debug** (`--debug`):
   - Exécution pas à pas
   - Inspection des sélecteurs
   - Console Playwright

5. **UI Mode** (`--ui`):
   - Interface graphique moderne
   - Visualisation de la trace
   - Time travel debugging

## 📸 Captures d'écran

Les captures d'écran sont automatiquement générées dans `screenshots/`:

- `dashboard.png` - Tableau de bord
- `ci-list.png` - Liste des CI
- `ci-detail.png` - Détail d'un CI
- `ci-create.png` - Formulaire de création
- `classes-list.png` - Liste des classes
- `designer.png` - Designer de schéma
- `audit.png` - Centre d'audit
- `audit-journal.png` - Journal unifié
- `audit-timeline.png` - Vue timeline

## 🐛 Dépannage

### Les tests échouent au démarrage

Vérifiez que l'application est bien démarrée:

```bash
# Depuis la racine du projet
npm run dev

# Ou avec authentification
npm run dev:auth
```

### Erreur "Browser not installed"

Installez les navigateurs Playwright:

```bash
npx playwright install
```

### Problème de timeout

Augmentez le timeout dans `playwright.config.ts`:

```typescript
timeout: 60 * 1000, // 60 secondes
```

### Les sélecteurs ne trouvent pas les éléments

Utilisez le générateur de code Playwright:

```bash
npm run test:codegen
```

## 📚 Ressources

- [Documentation Playwright](https://playwright.dev)
- [API Playwright Test](https://playwright.dev/docs/api/class-test)
- [Best Practices](https://playwright.dev/docs/best-practices)
- [Locators](https://playwright.dev/docs/locators)
- [Assertions](https://playwright.dev/docs/test-assertions)

## 🤝 Contribution

Pour ajouter de nouveaux tests:

1. Créer un nouveau fichier dans `tests/` avec le pattern `XX-nom.spec.ts`
2. Importer `test` et `expect` de `@playwright/test`
3. Utiliser `test.describe()` pour grouper les tests
4. Ajouter des tests avec `test('description', async ({ page }) => { ... })`
5. Lancer les tests pour valider

## 📝 Notes

- Les tests utilisent le mode sans authentification par défaut
- Pour tester avec Keycloak, démarrez l'application avec `npm run dev:auth`
- Certains tests peuvent créer des données de test (CI, etc.)
- Les captures d'écran sont générées à des fins de documentation

---

**Version**: 1.0.0
**Dernière mise à jour**: 1er octobre 2025
