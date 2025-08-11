# Structure et Organisation des Tests

Cette documentation explique comment les tests sont organisés et structurés dans le projet CMDB après la restructuration de janvier 2025.

## 📁 Structure des Répertoires

```
src/test/
├── setup/                          # Configuration et initialisation
│   ├── globalSetup.ts              # Configuration globale Jest (setup)
│   ├── globalTeardown.ts           # Configuration globale Jest (teardown)
│   ├── setup.ts                    # Configuration Jest par test
│   ├── init.ts                     # Utilitaires d'initialisation des tests
│   └── __mocks__/                  # Mocks Jest
│       └── jwks-client.ts          # Mock pour les tokens JWT
├── data/                           # Données et utilitaires de test
│   ├── loadTestData.ts             # Chargement des données de test
│   ├── classes.sql                 # Données de classes CI
│   ├── attributes.sql              # Données d'attributs
│   ├── hierarchy.sql               # Données de hiérarchie des classes
│   └── relations.sql               # Données de types de relations
├── unit/                           # Tests unitaires
│   ├── services/
│   │   └── historyService.test.ts  # Tests du service d'historisation
│   ├── models/
│   │   ├── ciModel.test.ts         # Tests du modèle CI avec historisation
│   │   └── relationModel.test.ts   # Tests du modèle Relations avec historisation
│   ├── controllers/
│   │   └── classController.test.ts # Tests du contrôleur de classes
│   └── utils/
│       └── history.test.ts         # Tests des utilitaires d'historisation
├── integration/                    # Tests d'intégration
│   ├── api/                        # Tests des endpoints API
│   │   ├── health.test.ts          # Tests endpoint health
│   │   ├── ci.test.ts              # Tests API CI (unifié - fusion de ci.test.ts + ci-extended.test.ts)
│   │   ├── relations.test.ts       # Tests API relations
│   │   └── relation-types.test.ts  # Tests API types de relations
│   ├── database/                   # Tests d'intégration base de données
│   │   └── history-rollback.test.ts # Tests de rollback des transactions
│   └── features/                   # Tests de fonctionnalités complexes
│       └── ci-inheritance.test.ts  # Tests d'héritage des classes CI
├── performance/                    # Tests de performance
│   └── history-performance.test.ts # Tests de performance de l'historisation
└── manual/                         # Scripts de test manuels (exclus de Jest)
    ├── phase3-history-integration-test.ts
    └── phase4-environment-config-test.ts
```

## 🎯 Types de Tests

### Tests Unitaires (`unit/`)

- **Services** : Tests des services métier isolés
- **Models** : Tests des modèles de données avec mocks de base de données
- **Controllers** : Tests des contrôleurs HTTP
- **Utils** : Tests des fonctions utilitaires

### Tests d'Intégration (`integration/`)

- **API** : Tests end-to-end des endpoints REST
- **Database** : Tests d'intégration avec PostgreSQL
- **Features** : Tests de fonctionnalités complètes

### Tests de Performance (`performance/`)

- Tests de charge et de performance des opérations critiques
- Validation des temps de réponse (<5ms pour l'historisation)

### Scripts Manuels (`manual/`)

- Scripts de validation manuelle exclus de l'exécution Jest
- Tests exploratoires et de démonstration

## 🔧 Configuration

### Jest Configuration (`jest.config.js`)

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup/setup.ts'],
  moduleNameMapper: {
    'jwks-client': '<rootDir>/src/test/setup/__mocks__/jwks-client.ts',
  },
  testPathIgnorePatterns: [
    '<rootDir>/src/test/manual/', // Exclure les tests manuels
  ],
};
```

### Fichiers de Setup

- `setup/globalSetup.ts` : Configuration exécutée une fois avant tous les tests
- `setup/globalTeardown.ts` : Nettoyage exécuté une fois après tous les tests
- `setup/setup.ts` : Configuration exécutée avant chaque fichier de test
- `setup/init.ts` : Utilitaires pour créer/nettoyer les bases de données de test

## 🗃️ Gestion des Données de Test

Chaque suite de tests utilise une base de données PostgreSQL isolée :

```typescript
// Exemple d'utilisation dans un test
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('Mon Test', () => {
  let app: any;
  let db: any;
  let dbName: string;

  beforeAll(async () => {
    const suite = await createTestSuite('mon_test_unique');
    app = suite.app.getApp();
    db = suite.db;
    dbName = suite.dbName;
  });

  afterAll(async () => {
    await cleanupTestSuite(dbName);
  });
});
```

## 📊 Statistiques des Tests

**Total** : 12 suites de tests, 164 tests

### Répartition par type :

- **Unit Tests** : 4 suites (services, models, controllers, utils)
- **Integration Tests** : 7 suites (API endpoints, database, features)
- **Performance Tests** : 1 suite (historisation)

### Couverture de code :

- **Total** : 64.39% statements, 47.52% branches, 66.58% functions
- **Models** : 86.59% (très bonne couverture)
- **Routes** : 100% (couverture complète)
- **Services** : 68.77% (bonne couverture)
- **Controllers** : 60.17% (couverture correcte)
- **Utils** : 59.54% (couverture correcte)

### Couverture fonctionnelle :

- ✅ Tous les endpoints API REST
- ✅ Modèles de données avec historisation complète
- ✅ Services métier et utilitaires
- ✅ Contrôleurs HTTP avec validation
- ✅ Performance et scalabilité
- ✅ Gestion des erreurs et rollbacks

### Rapports de couverture :

- **HTML** : `coverage/lcov-report/index.html` (interface web détaillée)
- **LCOV** : `coverage/lcov.info` (format pour CI/CD)
- **Text** : Affiché dans la console lors de `npm run test:coverage`

## 🚀 Commandes Utiles

```bash
# Exécuter tous les tests
npm test

# Exécuter en mode séquentiel (évite les conflits DB)
npm run test:serial

# Générer un rapport de couverture de code
npm run test:coverage

# Générer la couverture et afficher le chemin du rapport
npm run test:coverage:open

# Nettoyer les bases de données de test
npm run test:cleanup

# Exécuter un test spécifique
npm test -- src/test/unit/services/historyService.test.ts

# Exécuter tous les tests d'un type
npm test -- src/test/unit/
npm test -- src/test/integration/
npm test -- src/test/performance/
```

## 🔄 Ajout de Nouveaux Tests

### Test Unitaire

1. Créer le fichier dans `src/test/unit/[category]/`
2. Importer les modules source avec `../../../`
3. Utiliser les mocks appropriés

### Test d'Intégration

1. Créer le fichier dans `src/test/integration/[category]/`
2. Utiliser `createTestSuite()` pour une DB isolée
3. Importer les modules source avec `../../../`

### Test de Performance

1. Créer le fichier dans `src/test/performance/`
2. Inclure des assertions sur les temps de réponse
3. Tester avec des volumes de données significatifs

## 📝 Conventions de Nommage

- **Fichiers** : `nomDuModule.test.ts`
- **Suites de tests** : Nom descriptif unique pour la BD (ex: `ci_integration`)
- **Tests** : Descriptions claires en français avec `should` ou `devrait`

## 🧹 Améliorations Réalisées

Cette restructuration a apporté les améliorations suivantes :

1. **Organisation claire** : Séparation par type de test (unit/integration/performance)
2. **Élimination des redondances** : Fusion des tests CI doublons
3. **Exclusion des tests manuels** : Scripts manuels dans `manual/` exclus de Jest
4. **Imports cohérents** : Chemins relatifs corrects après déplacement
5. **Configuration Jest optimisée** : Exclusions et mappings corrects
6. **Documentation complète** : Structure auto-documentée

## 🔗 Liens Utiles

- [Documentation Jest](https://jestjs.io/docs/getting-started)
- [Guide des tests TypeScript](https://typescript-eslint.io/docs/linting/typed-linting/)
- [CLAUDE.md](../../../CLAUDE.md) : Documentation complète du projet

---

_Dernière mise à jour : Janvier 2025_
_Structure mise en place lors de la restructuration des tests_
