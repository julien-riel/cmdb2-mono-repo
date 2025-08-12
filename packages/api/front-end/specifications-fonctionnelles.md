# Spécifications Fonctionnelles MVP - Interface Front-End CMDB

## 1. Vue d'ensemble du projet

### 1.1 Objectif

Développer un MVP (Minimum Viable Product) d'interface front-end moderne et intuitive pour la CMDB existante. L'interface se concentre sur les fonctionnalités essentielles entièrement supportées par l'API REST, garantissant une expérience utilisateur optimale sans compromis techniques.

### 1.2 Contraintes techniques

- **Aucune modification à l'API** : L'interface utilise exclusivement l'API REST existante définie dans `open-api.yaml`
- **Fonctionnalités 100% supportées** : Uniquement les fonctionnalités directement disponibles via l'API
- **Architecture EAV** : Gestion complète du modèle Entity-Attribute-Value flexible
- **Authentification JWT/OIDC** : Support natif des tokens JWT et intégration OIDC
- **Pas de contournements** : Aucune implémentation côté client de fonctionnalités manquantes

## 2. Fonctionnalités principales

### 2.1 Gestion des Configuration Items (CI)

#### 2.1.1 Visualisation des CI

- **Liste paginée** des CI avec pagination native API (page, limit)
- **Recherche multi-critères** : nom, classe, environnement, statut, clé externe via `/api/ci/search`
- **Vue détail complète** d'un CI avec tous ses attributs et métadonnées
- **Filtrage natif** : par classe_id, status, env_id via paramètres API

#### 2.1.2 Création et modification de CI

- **Formulaire de création** avec sélection de classe et validation temps réel
- **Édition complète** des CI avec support EAV
- **Gestion du cycle de vie** : changement de statut selon énumération API
- **Support des attributs multi-valeurs** via propriété `is_multi`

#### 2.1.3 Opérations de base

- **CRUD complet** : Create, Read, Update, Delete via API REST
- **Validation automatique** des contraintes d'attributs par l'API
- **Gestion des erreurs** avec messages 422 détaillés
- **Support des environnements** et organisations

### 2.2 Gestion des Classes de CI

#### 2.2.1 Administration des classes

- **Hiérarchie visuelle** des classes avec arbre navigable
- **Création/modification** de classes avec héritage
- **Gestion des attributs** par classe avec types de données
- **Validation des contraintes** (obligatoire, multi-valeurs, valeurs autorisées)

#### 2.2.2 Interface d'attributs

- **Designer d'attributs** avec prévisualisation
- **Types de données supportés** : string, text, int, numeric, bool, date, timestamp, json, ref, inet, cidr
- **Configuration avancée** : unités, valeurs autorisées, description
- **Héritage d'attributs** visualisé dans la hiérarchie

### 2.3 Gestion des Relations

#### 2.3.1 Visualisation des relations

- **Graphique de relations** interactif pour chaque CI
- **Relations directes et transitives** avec profondeur configurable
- **Filtrage par type de relation** et direction
- **Vue tabulaire** des relations avec détails complets

#### 2.3.2 Création et gestion

- **Assistant de création** de relations avec validation
- **Modification des propriétés** : statut, validité, confiance, source
- **Gestion des types de relations** avec cardinalité et directionnalité
- **Suppression sécurisée** avec vérification des impacts

### 2.4 Recherche et Navigation

#### 2.4.1 Recherche API native

- **Endpoint de recherche** `/api/ci/search` avec paramètres multiples
- **Filtrage par critères** : nom, classe, environnement, statut, clé externe
- **Pagination intégrée** avec métadonnées complètes
- **Recherche dans CI** avec paramètres class_name et external_key

#### 2.4.2 Navigation contextuelle

- **Breadcrumb** basé sur la structure de navigation
- **Navigation par relations** via liens directs API
- **Filtrage par facettes** utilisant les paramètres API natifs
- **Liens vers détails** via endpoints spécifiques

### 2.5 Historisation et Audit

#### 2.5.1 Consultation de l'historique

- **Timeline des modifications** via `/api/ci/{id}/history` et `/api/relations/{id}/history`
- **Comparaison avant/après** avec champs `old_values` et `new_values`
- **Filtrage par opération** selon énumération API (CREATE, UPDATE, DELETE, ATTRIBUTE\_\*)
- **Attribution utilisateur** avec `changed_by`, `changed_at`, `transaction_id`

#### 2.5.2 Contexte et métadonnées

- **Pagination de l'historique** avec paramètres page et limit
- **Contexte des changements** via champ `context`
- **Horodatage précis** des modifications
- **Corrélation par transaction** pour modifications groupées

### 2.6 Informations système

#### 2.6.1 Statut et santé

- **Health check** : statut de l'API via `/api/health`
- **Informations générales** : version et endpoints via `/api/`
- **Uptime et timestamp** du système
- **Status de santé** des composants

#### 2.6.2 Métriques de base

- **Compte des entités** : nombre de CI via pagination des listes
- **Environnements disponibles** via `/api/environments`
- **Classes configurées** via `/api/classes`
- **Types de relations** via `/api/relation-types`

## 3. Exigences techniques

### 3.1 Performance et utilisation

- **Pagination efficace** : maximum 100 éléments par page par défaut
- **Chargement progressif** pour les grandes listes
- **Cache intelligent** des données fréquemment consultées
- **Optimisation mobile** et responsive design

### 3.2 Sécurité et authentification

- **Intégration JWT** transparente avec refresh automatique
- **Gestion des rôles** : Admin, User, ReadOnly avec UI adaptée
- **Session management** avec timeout configurable
- **Protection CSRF** et sanitisation des entrées

### 3.3 Accessibilité et UX

- **Conformité WCAG 2.1** niveau AA minimum
- **Support clavier complet** pour navigation
- **Indicateurs visuels** clairs pour statuts et états
- **Messages d'erreur explicites** avec suggestions de correction

## 4. Intégration avec l'API existante

### 4.1 Endpoints principaux utilisés

- **CI** : `/api/ci/*` pour CRUD complet et recherche
- **Classes** : `/api/classes/*` pour gestion hiérarchique
- **Relations** : `/api/relations/*` et `/api/ci/{id}/relations/*`
- **Historique** : `/api/ci/{id}/history` et `/api/relations/{id}/history`
- **Environnements** : `/api/environments` pour métadonnées

### 4.2 Gestion des erreurs API

- **Codes de retour HTTP** : gestion complète 200, 400, 401, 403, 404, 422, 500
- **Messages d'erreur** : affichage convivial des erreurs de validation
- **Retry automatique** pour erreurs temporaires réseau
- **Mode dégradé** en cas d'indisponibilité partielle

### 4.3 Optimisations

- **Requêtes groupées** quand possible pour réduire la latence
- **Prefetching** des données liées (classes, environnements)
- **Debouncing** des requêtes de recherche temps réel
- **Compression** des payloads pour performances réseau

## 5. Workflows utilisateur MVP

### 5.1 Administrateur CMDB

1. **Configuration initiale** : création des classes de base et attributs via API
2. **Maintenance** : gestion de la hiérarchie et types de relations
3. **Consultation** : vérification de l'intégrité via navigation
4. **Administration** : gestion via authentification JWT

### 5.2 Gestionnaire IT

1. **Navigation exploratoire** : découverte des CI et relations
2. **Analyse d'impact** : visualisation des relations transitives
3. **Consultation historique** : audit des modifications
4. **Vérification** : contrôle de l'exactitude des données

### 5.3 Technicien/Opérateur

1. **CRUD opérationnel** : création, modification, suppression de CI
2. **Gestion des relations** : création et maintenance via API
3. **Recherche** : localisation via endpoints de recherche
4. **Maintenance** : mise à jour des statuts et cycle de vie

## 6. Critères de succès MVP

### 6.1 Fonctionnels

- **Fonctionnalités API essentielles** exploitées sans contournement
- **Workflows de base fluides** pour CRUD et navigation
- **Cohérence données** avec API en temps réel
- **Gestion d'erreurs** basée sur réponses API

### 6.2 Techniques

- **Performance** : utilisation optimale des endpoints API
- **Compatibilité navigateurs** : Chrome, Firefox, Safari, Edge modernes
- **Responsivité** : utilisable sur tablette et desktop
- **Sécurité** : authentification JWT native

### 6.3 Utilisateur

- **Simplicité d'usage** : interface intuitive pour tâches essentielles
- **Efficacité** : workflows directs sans détours
- **Fiabilité** : fonctionnement stable sans bugs
- **Accessibilité de base** : navigation clavier et lecteurs d'écran
