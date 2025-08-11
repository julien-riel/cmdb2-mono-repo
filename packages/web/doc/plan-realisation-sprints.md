# Plan de Réalisation - Sprints CMDB Interface Web

## ✅ Sprint 1 : CRUD des Types de Relations (Relation Types) - TERMINÉ

### 1. Vue d'ensemble
Implémentation complète de la gestion des types de relations dans l'interface web, permettant de définir les types de liens possibles entre les Configuration Items.

### 2. User Stories

#### US1.1 : Affichage de la liste des types de relations
**En tant qu'** administrateur CMDB  
**Je veux** visualiser tous les types de relations existants  
**Afin de** comprendre les liens possibles entre les CI  

**Critères d'acceptation :**
- Liste paginée avec colonnes : Nom, Cardinalité, Directionnel, Classes source/destination
- Filtres par nom et cardinalité
- Actions rapides : Voir détail, Éditer, Supprimer
- Indicateur visuel pour les relations directionnelles

#### US1.2 : Création d'un nouveau type de relation
**En tant qu'** administrateur CMDB  
**Je veux** créer de nouveaux types de relations  
**Afin de** modéliser les dépendances spécifiques à mon infrastructure  

**Critères d'acceptation :**
- Formulaire avec champs : nom, description, cardinalité (1:1, 1:N, N:M)
- Sélection optionnelle des classes source et destination
- Option directionnel/bidirectionnel
- Validation temps réel des champs obligatoires
- Message de confirmation après création

#### US1.3 : Modification d'un type de relation
**En tant qu'** administrateur CMDB  
**Je veux** modifier les types de relations existants  
**Afin de** ajuster les règles de liaison entre CI  

**Critères d'acceptation :**
- Formulaire pré-rempli avec les données existantes
- Validation des modifications (pas de conflit avec relations existantes)
- Historisation des changements
- Avertissement si des relations actives utilisent ce type

#### US1.4 : Suppression d'un type de relation
**En tant qu'** administrateur CMDB  
**Je veux** supprimer des types de relations obsolètes  
**Afin de** maintenir un modèle de données propre  

**Critères d'acceptation :**
- Dialogue de confirmation avec impact analysis
- Blocage si des relations actives utilisent ce type
- Option de migration vers un autre type si applicable
- Soft delete avec possibilité de restauration

### 3. Composants Frontend à développer

#### 3.1 Page Liste (RelationTypeList)
```typescript
interface RelationTypeListProps {
  // Propriétés du composant
}

Fonctionnalités:
- DataTable avec pagination API (/api/relation-types)
- Colonnes : nom, cardinalité, is_directional, src_class_name, dst_class_name
- Actions : Create, View, Edit, Delete
- Breadcrumb : Dashboard > Administration > Types de Relations
```

#### 3.2 Composant Formulaire (RelationTypeForm)
```typescript
interface RelationTypeFormData {
  name: string;
  description?: string;
  src_class_id?: string;
  dst_class_id?: string;
  cardinality?: '1:1' | '1:N' | 'N:M';
  is_directional: boolean;
}

Validations:
- name: requis, pattern alphanumérique
- cardinality: enum validation
- Classes: vérification existence via API
```

#### 3.3 Dialogue de Détail (RelationTypeDetail)
```typescript
Affichage en lecture seule:
- Informations complètes du type
- Liste des relations utilisant ce type (preview)
- Statistiques d'utilisation
- Historique des modifications
```

#### 3.4 Composant de Sélection de Cardinalité (CardinalitySelector)
```typescript
Component visuel pour sélectionner:
- 1:1 (Un à Un)
- 1:N (Un à Plusieurs)  
- N:M (Plusieurs à Plusieurs)
Avec icônes et descriptions explicatives
```

### 4. Intégration API

#### 4.1 Services à implémenter
```typescript
// relationTypeService.ts
class RelationTypeService {
  async getAll(): Promise<CIRelationType[]>
  async getById(id: string): Promise<CIRelationType>
  async create(data: RelationTypeCreateRequest): Promise<CIRelationType>
  async update(id: string, data: Partial<RelationTypeCreateRequest>): Promise<CIRelationType>
  async delete(id: string): Promise<void>
  async checkUsage(id: string): Promise<{ count: number, relations: CIRelation[] }>
}
```

#### 4.2 Gestion des erreurs
- 400 : Validation des données côté client
- 404 : Type non trouvé - redirection vers liste
- 409 : Conflit (nom existant) - message explicite
- 422 : Erreur validation serveur - affichage détaillé

### 5. Tests à implémenter

#### 5.1 Tests unitaires
- Validation des formulaires
- Transformation des données API
- Composants isolés (CardinalitySelector, etc.)

#### 5.2 Tests d'intégration
- CRUD complet d'un type de relation
- Gestion des erreurs API
- Navigation entre les vues

#### 5.3 Tests E2E
- Parcours complet : création → modification → suppression
- Vérification des contraintes métier
- Performance avec pagination

### 6. Estimations

| Tâche | Complexité | Estimation |
|-------|------------|------------|
| Page Liste avec DataTable | Moyenne | 8h |
| Formulaire Create/Edit | Moyenne | 8h |
| Vue Détail | Simple | 4h |
| Services API | Simple | 4h |
| Tests unitaires | Moyenne | 6h |
| Tests E2E | Moyenne | 6h |
| Documentation | Simple | 2h |
| **Total Sprint** | | **38h** |

### 7. Definition of Done

- [ ] Code review effectuée et approuvée
- [ ] Tests unitaires > 80% coverage
- [ ] Tests E2E passants
- [ ] Documentation technique à jour
- [ ] Validation UX/UI par l'équipe produit
- [ ] Performance : chargement < 2s
- [ ] Accessibilité WCAG 2.1 AA validée
- [ ] Responsive design testé (desktop + tablette)

### 8. Dépendances

- API endpoints `/api/relation-types/*` opérationnels
- Endpoint `/api/classes` pour la sélection des classes
- Composants de base UI (DataTable, FormBuilder, etc.)
- Framework de routage configuré

### 9. Risques et Mitigations

| Risque | Impact | Mitigation |
|--------|--------|------------|
| API non disponible | Élevé | Développer avec mocks, tests API préalables |
| Complexité cardinalité | Moyen | Prototyper l'UI avec utilisateurs |
| Performance liste longue | Faible | Pagination et cache côté client |

### 10. Métriques de succès

- Temps de création d'un type < 30 secondes
- 0 erreur critique en production
- Adoption : 100% des admins utilisent l'interface
- Satisfaction utilisateur > 4/5
