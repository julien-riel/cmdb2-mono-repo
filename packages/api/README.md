# API REST CMDB

Une API REST complète pour la gestion d'une CMDB (Configuration Management Database) basée sur PostgreSQL avec un modèle EAV (Entity-Attribute-Value).

## 🚀 Fonctionnalités

- **Gestion complète des CI** : CRUD pour les Configuration Items avec support des attributs dynamiques
- **Gestion des relations** : Relations typées entre CI avec contraintes de cardinalité
- **API REST JSON** : Interface standardisée avec pagination et filtres
- **Modèle EAV flexible** : Support des attributs dynamiques avec validation des types
- **Historique des modifications** : Traçabilité complète et automatique des changements
- **Authentification JWT/OIDC** : Support Keycloak, Azure AD et autres fournisseurs OIDC
- **Configuration environnementale** : Gestion flexible des environnements avec validation
- **Architecture modulaire** : Code organisé en couches (Models, Services, Controllers)
- **Tests complets** : 76 tests couvrant fonctionnalités et performance

## 📋 Prérequis

- Node.js 18+
- PostgreSQL 13+
- npm ou yarn

## 🛠️ Installation

### Option 1 : Démarrage rapide avec Docker (Recommandé)

1. **Cloner le projet** :

```bash
git clone <repository-url>
cd cmdb-2
```

2. **Installer les dépendances** :

```bash
npm install
```

3. **Démarrer PostgreSQL avec Docker** :

```bash
# Démarrer la base de données (avec données d'exemple)
npm run docker:up

# Attendre que la DB soit prête
npm run docker:logs
```

4. **Démarrer l'API** :

```bash
# Développement
npm run dev

# L'API sera disponible sur http://localhost:3000
```

### Option 2 : Installation manuelle

1. **Configurer PostgreSQL** manuellement
2. **Configurer les variables d'environnement** :

```bash
cp .env.example .env
# Éditer le fichier .env avec vos paramètres
```

3. **Compiler et démarrer** :

```bash
# Développement
npm run dev

# Production
npm run build
npm start
```

## 🔧 Configuration

### Variables d'environnement

```env
# Configuration de base
PORT=3000
NODE_ENV=development

# Base de données PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cmdb
DB_USER=postgres
DB_PASSWORD=password
DB_SCHEMA=cmdb

# Logging
LOG_LEVEL=info
CORS_ORIGIN=*

# Authentification JWT/OIDC
OIDC_ISSUER=https://your-oidc-provider.com
OIDC_JWKS_URI=https://your-oidc-provider.com/.well-known/jwks.json
OIDC_AUDIENCE=your-client-id
OIDC_ALGORITHMS=RS256
JWT_SKIP_VALIDATION=true  # Développement uniquement
SKIP_JWT=true            # Bypass auth en développement

# Rate Limiting
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=100
```

### Configuration avec scripts utilitaires

```bash
# Générer la configuration automatiquement
npm run config:setup          # Configuration interactive
npm run config:setup:dev      # Configuration développement
npm run config:setup:prod     # Configuration production
npm run config:validate       # Valider la configuration

# Gestion des tokens JWT (développement)
npm run token:admin           # Token administrateur
npm run token:user            # Token utilisateur
npm run token:readonly        # Token lecture seule

# Intégration Keycloak
npm run keycloak:setup        # Configuration Keycloak
npm run keycloak:start        # Démarrer Keycloak
npm run keycloak:token:admin  # Token Keycloak admin
```

## 📖 Documentation API

L'API suit la spécification OpenAPI 3.0.3 complète disponible dans `open-api.yaml`.

### Endpoints principaux

#### Configuration Items (CI)

- `GET /api/ci` - Liste des CI avec filtres
- `GET /api/ci/:id` - Détails d'un CI
- `POST /api/ci` - Créer un CI
- `PUT /api/ci/:id` - Modifier un CI
- `DELETE /api/ci/:id` - Supprimer un CI
- `GET /api/ci/:id/history` - Historique d'un CI
- `GET /api/ci/search?q=terme` - Recherche de CI

#### Relations

- `GET /api/relations` - Liste des relations avec filtres et pagination
- `GET /api/ci/:id/relations` - Relations d'un CI
- `GET /api/ci/:id/relations/transitive?depth=3` - Relations transitives avec profondeur configurable
- `POST /api/relations` - Créer une relation
- `PUT /api/relations/:id` - Modifier une relation
- `DELETE /api/relations/:id` - Supprimer une relation
- `GET /api/relations/:id` - Détails d'une relation
- `GET /api/relations/:id/history` - Historique des modifications d'une relation

#### Classes de CI

- `GET /api/classes` - Liste des classes de CI
- `POST /api/classes` - Créer une nouvelle classe
- `GET /api/classes/:id` - Détails d'une classe
- `PUT /api/classes/:id` - Modifier une classe
- `DELETE /api/classes/:id` - Supprimer une classe
- `GET /api/classes/hierarchy` - Hiérarchie complète des classes
- `GET /api/classes/:id/attributes` - Attributs d'une classe

#### Types de Relations

- `GET /api/relation-types` - Liste des types de relations
- `POST /api/relation-types` - Créer un nouveau type de relation
- `GET /api/relation-types/:id` - Détails d'un type de relation
- `PUT /api/relation-types/:id` - Modifier un type de relation
- `DELETE /api/relation-types/:id` - Supprimer un type de relation

#### Environnements

- `GET /api/environments` - Liste des environnements

### Exemples d'utilisation

#### Créer un serveur

```bash
curl -X POST http://localhost:3000/api/ci \\
  -H "Content-Type: application/json" \\
  -d '{
    "class_id": 2,
    "name": "server01.example.com",
    "external_key": "srv-001",
    "status": "in_production",
    "env_id": 1,
    "attributes": {
      "fqdn": "server01.example.com",
      "ip_addresses": ["192.168.1.10", "10.0.0.10"],
      "os_name": "Ubuntu",
      "os_version": "20.04",
      "cpu_count": 4,
      "memory_gb": 16
    }
  }'
```

#### Créer une relation

```bash
curl -X POST http://localhost:3000/api/relations \\
  -H "Content-Type: application/json" \\
  -d '{
    "rel_type_id": 1,
    "src_ci_id": 1,
    "dst_ci_id": 2,
    "status": "active"
  }'
```

#### Créer une classe de CI

```bash
curl -X POST http://localhost:3000/api/classes \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "LoadBalancer",
    "description": "Équilibreur de charge réseau",
    "is_abstract": false,
    "parent_class_id": 3
  }'
```

#### Récupérer les relations transitives

```bash
curl "http://localhost:3000/api/ci/1/relations/transitive?depth=3" \\
  -H "Accept: application/json"
```

## 🏗️ Architecture

### Structure du projet

```
src/
├── config/          # Configuration et connexion DB
├── types/           # Définitions TypeScript
├── models/          # Modèles de données (accès DB)
├── services/        # Logique métier
├── controllers/     # Contrôleurs API
├── routes/          # Définition des routes
├── middleware/      # Middlewares Express
├── utils/           # Utilitaires
└── app.ts           # Point d'entrée
```

### Modèle de données

L'API utilise un modèle EAV (Entity-Attribute-Value) qui permet :

- **Flexibilité** : Ajout dynamique d'attributs sans modification de schéma
- **Validation** : Contraintes de type et valeurs autorisées
- **Performance** : Index optimisés pour les requêtes courantes
- **Historique** : Traçabilité complète des modifications

### Classes de CI supportées

- **Foundation** : Organization, Location, Person, Group
- **Compute** : Server, VirtualMachine, ContainerInstance
- **Infrastructure** : NetworkDevice, StorageVolume
- **Software** : ApplicationService, DatabaseInstance
- **Business** : BusinessService, ServiceOffering, Contract, License

## 🧪 Tests

Le projet inclut **76 tests** couvrant tous les aspects de l'application :

```bash
# Lancer tous les tests
npm run test

# Tests séquentiels (éviter les conflits de base de données)
npm run test:serial

# Nettoyer les bases de données de test
npm run test:cleanup
```

### Types de tests

- **Tests unitaires** : HistoryService, utilitaires, validation
- **Tests d'intégration** : Modèles avec historisation, rollback transactionnel
- **Tests de performance** : Validation des performances (<5ms par opération)
- **Tests API** : Endpoints REST complets avec authentification
- **Tests de régression** : Héritage de classes, relations complexes

## 📝 Développement

### Scripts disponibles

#### Développement

- `npm run dev` - Mode développement avec rechargement automatique
- `npm run test-app` - Mode test sans base de données
- `npm run build` - Compilation TypeScript
- `npm run start` - Démarrage en production
- `npm run lint` - Vérification ESLint
- `npm run lint:fix` - Correction automatique des erreurs de style
- `npm run type-check` - Vérification TypeScript sans compilation

#### Base de données & migrations

- `npm run migrate:up` - Appliquer les migrations
- `npm run migrate:down` - Annuler la dernière migration
- `npm run migrate:status` - Statut des migrations
- `npm run migrate:create <name>` - Créer une nouvelle migration
- `./reset-db.sh` - Réinitialiser complètement la base de données

#### Docker

- `npm run docker:up` - Démarrer PostgreSQL + pgAdmin
- `npm run docker:down` - Arrêter les services Docker
- `npm run docker:dev` - Démarrer PostgreSQL + Redis + pgAdmin
- `npm run docker:logs` - Voir les logs PostgreSQL

#### Tests

- `npm run test` - Lancer tous les tests Jest
- `npm run test:serial` - Tests séquentiels (pour éviter les conflits DB)
- `npm run test:cleanup` - Nettoyer les bases de données de test

### Ajout d'une nouvelle classe CI

1. **Via l'API REST** (recommandé) :

```bash
# Créer la classe
curl -X POST http://localhost:3000/api/classes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MaClasse",
    "description": "Description de ma classe",
    "is_abstract": false,
    "parent_class_id": 1
  }'

# Ajouter des attributs (à implémenter)
# POST /api/classes/:id/attributes
```

2. **Via la base de données** :

```sql
INSERT INTO ci_class (name, description, is_abstract)
VALUES ('MaClasse', 'Description', FALSE);

INSERT INTO ci_attr_def (class_id, name, data_type, is_required, description)
VALUES (class_id, 'mon_attribut', 'string', TRUE, 'Description');
```

3. **Mettre à jour les types TypeScript** si nécessaire

## 🔐 Sécurité et authentification

### Authentification JWT/OIDC

- **Support multi-fournisseurs** : Keycloak, Azure AD, autres OIDC
- **Validation JWT** : Vérification des signatures et claims
- **Gestion des rôles** : Admin, User, ReadOnly
- **Cache JWKS** : Performance optimisée pour la validation des tokens
- **Rate limiting** : Protection contre les attaques par force brute

### Sécurité générale

- **Validation** : Tous les inputs sont validés avec Joi
- **Helmet** : Protection des headers HTTP
- **CORS** : Configuration des origines autorisées
- **Timeout** : Protection contre les requêtes trop longues
- **Logging** : Traçabilité complète des actions avec contexte utilisateur
- **Historisation** : Audit trail automatique de tous les changements

## 📊 Monitoring et observabilité

### Endpoints de monitoring

- `GET /api/health` - Santé de l'API et connexion base de données
- `GET /api` - Informations générales et métadonnées

### Logging

- **Winston** : Logging structuré avec niveaux configurables
- **Rotation automatique** : Logs dans le dossier `logs/` avec archivage
- **Contexte enrichi** : Tracking des requêtes avec user, request_id, timestamps
- **Historisation** : Audit trail complet des modifications avec détails des changements

### Métriques et performance

- **Historisation performante** : <5ms par opération de tracking
- **Tests de performance** : Validation automatique des seuils
- **Gestion concurrentielle** : Support des accès simultanés avec transactions ACID

## 🤝 Contribution

1. Fork le projet
2. Créer une branche feature
3. Committer les changements
4. Créer une Pull Request

## 📄 License

Ce projet est sous licence MIT.
