# Architecture de l'Interface Utilisateur - CMDB MVP

## 1. Vue d'ensemble architecturale

### 1.1 Principe de conception MVP

L'interface front-end MVP est conçue selon une architecture simple et efficace qui privilégie :

- **Single Page Application (SPA)** avec navigation fluide
- **Component-based architecture** pour la maintenance
- **API-first approach** : utilisation directe des endpoints existants
- **Responsive design** pour desktop et tablette

### 1.2 Stack technologique recommandée

- **Framework principal** : React/Vue.js/Angular (au choix de l'équipe)
- **State management** : Redux/Vuex/NgRx selon framework
- **UI Component library** : Material-UI, Ant Design, ou Chakra UI
- **Routing** : React Router, Vue Router, ou Angular Router
- **HTTP Client** : Axios avec intercepteurs JWT
- **Charts/Graphs** : D3.js, Chart.js ou Recharts pour visualisations

## 2. Structure de l'application

### 2.1 Layout principal

```
┌─────────────────────────────────────────────────────────┐
│                    Header Navigation                     │
├─────────────────────────────────────────────────────────┤
│ Sidebar │                                             │
│   Menu  │           Main Content Area                 │
│         │                                             │
│         │                                             │
│         │                                             │
│         │                                             │
├─────────┼─────────────────────────────────────────────┤
│         │              Footer                         │
└─────────┴─────────────────────────────────────────────┘
```

#### 2.1.1 Header Navigation

- **Logo/Branding** avec lien vers dashboard principal
- **Barre de recherche globale** avec auto-complétion intelligente
- **Indicateurs de statut** : santé API, notifications
- **Menu utilisateur** : profil, paramètres, déconnexion
- **Breadcrumb navigation** contextuelle

#### 2.1.2 Sidebar Menu

- **Navigation principale** par modules fonctionnels
- **Menu collapsible** pour optimiser l'espace écran
- **Indicateurs visuels** pour sections actives
- **Accès rapide** aux éléments favoris et récents

#### 2.1.3 Main Content Area

- **Zone de contenu principale** adaptable selon la page
- **Loading states** et skeleton screens pour UX fluide
- **Error boundaries** pour gestion gracieuse des erreurs
- **Toast notifications** pour feedback utilisateur

## 3. Navigation et structure des pages

### 3.1 Menu principal (Sidebar)

#### 3.1.1 Dashboard

- **Accueil/Vue d'ensemble** avec métriques globales
- **Tableaux de bord personnalisés** par rôle utilisateur

#### 3.1.2 Configuration Items

- **Liste des CI** avec filtres et recherche avancée
- **Création/Édition** de CI avec formulaires dynamiques
- **Vue détail** avec onglets (Attributs, Relations, Historique)

#### 3.1.3 Relations

- **Graphique interactif** des relations (vue principale)
- **Liste tabulaire** des relations avec actions
- **Création assistée** de nouvelles relations

#### 3.1.4 Classes & Attributs

- **Hiérarchie des classes** avec vue arbre
- **Gestion des attributs** par classe
- **Designer de schéma** visuel pour administration

#### 3.1.5 Administration

- **Types de relations** avec cardinalité et contraintes
- **Environnements** et leur configuration
- **Utilisateurs et permissions** (si applicable)

#### 3.1.6 Historique & Audit

- **Timeline globale** des modifications
- **Rapports d'audit** avec filtres avancés
- **Analytics** et tendances d'usage

### 3.2 Structure des pages détaillées

#### 3.2.1 Page Dashboard MVP

```
┌─────────────────────────────────────────────────────────┐
│  System Status                                          │
│  [API Health] [Uptime] [Version]                        │
├─────────────────────────────────────────────────────────┤
│  Quick Navigation                                       │
│  [View CIs] [Manage Classes] [View Relations]           │
├─────────────────────────────────────────────────────────┤
│  Basic Info Panel       │  Quick Actions Panel         │
│  - Total available       │  - Create CI                 │
│  - Environments         │  - Search CIs                │
│  - Classes configured   │  - View Hierarchy            │
└─────────────────────────┴─────────────────────────────┘
```

#### 3.2.2 Page Liste CI MVP

```
┌─────────────────────────────────────────────────────────┐
│  Search & Filters Bar                                   │
│  [Search Box] [Class Filter] [Status] [Environment]     │
├─────────────────────────────────────────────────────────┤
│  Actions Toolbar                                        │
│  [Create New CI] [Refresh List]                         │
├─────────────────────────────────────────────────────────┤
│  Data Table with API Pagination                         │
│  Name         │ Class     │ Status    │ Environment    │
│  Server-001   │ Server    │ Active    │ Production     │
│  DB-Main      │ Database  │ Planned   │ Staging        │
├─────────────────────────────────────────────────────────┤
│  [◀ Prev] Page 1 of 10 [Next ▶] [20 per page]          │
└─────────────────────────────────────────────────────────┘
```

#### 3.2.3 Page Détail CI

```
┌─────────────────────────────────────────────────────────┐
│  CI Header                                              │
│  [Server-001] [Active Status Badge] [Actions Menu ⋮]    │
├─────────────────────────────────────────────────────────┤
│  Tab Navigation                                         │
│  [Overview*] [Attributes] [Relations] [History]         │
├─────────────────────────────────────────────────────────┤
│  Tab Content Area                                       │
│  Overview Tab:                                          │
│  │ Basic Info        │ Quick Stats    │ Health Status │  │
│  │ - Class: Server   │ - Relations: 8 │ - Status: OK  │  │
│  │ - Created: ...    │ - Deps: 12     │ - Last: ...   │  │
│  └───────────────────┴────────────────┴───────────────┘  │
│  Recent Activity & Quick Actions                        │
└─────────────────────────────────────────────────────────┘
```

#### 3.2.4 Page Relations (Vue Graphique)

```
┌─────────────────────────────────────────────────────────┐
│  Graph Controls                                         │
│  [Center Node] [Depth: 2▼] [Filter Types] [Layout▼]    │
├─────────────────────────────────────────────────────────┤
│  Interactive Graph Area                                 │
│           ┌─[DB-001]                                    │
│           │                                             │
│  [LB-001]─┼─[Server-001]─[Storage-001]                  │
│           │                                             │
│           └─[Monitor-001]                               │
├─────────────────────────────────────────────────────────┤
│  Selection Panel          │  Legend & Info              │
│  Selected: Server-001     │  ■ Hosts  ■ Uses  ■ Monitors │
│  Type: Physical Server    │  Nodes: 5  Edges: 6          │
└───────────────────────────┴─────────────────────────────┘
```

## 4. Composants principaux

### 4.1 Composants de navigation

#### 4.1.1 SearchBar Component MVP

- **Recherche simple** via endpoint `/api/ci/search`
- **Paramètres API** : search, class_name, external_key
- **Validation temps réel** des entrées
- **Bouton de recherche** explicite

#### 4.1.2 FilterPanel Component MVP

- **Filtres API natifs** : class_id, status, env_id
- **Sélecteurs simples** (dropdown, select)
- **Reset** pour vider tous les filtres
- **Application immédiate** des filtres

#### 4.1.3 BreadcrumbNav Component

- **Navigation contextuelle** avec drill-down
- **Quick jump** à différents niveaux
- **Mobile responsive** avec ellipsis

### 4.2 Composants de données

#### 4.2.1 DataTable Component MVP

- **Affichage simple** des données de l'API
- **Pagination API** avec métadonnées PaginationMeta
- **Liens vers détails** pour chaque ligne
- **Loading states** pendant appels API
- **Messages d'erreur** en cas d'échec

#### 4.2.2 FormBuilder Component MVP

- **Formulaires basés sur API** des définitions d'attributs
- **Validation API** avec messages 422
- **Types de données supportés** selon énumération AttributeDataType
- **Soumission directe** via endpoints CRUD

#### 4.2.3 AttributeEditor Component MVP

- **Éditeurs par type** : string, int, numeric, bool, date, etc.
- **Support multi-valeurs** si is_multi = true
- **Validation contraintes** selon allowed_values et is_required
- **Interface simple** sans auto-save

### 4.3 Composants de visualisation

#### 4.3.1 RelationGraph Component MVP

- **Graphique simple** basé sur CIRelationGraph de l'API
- **Navigation par clic** vers CI liés
- **Affichage des métadonnées** de relation au survol
- **Vue directe et transitive** selon endpoints API

#### 4.3.2 Timeline Component MVP

- **Liste chronologique** des entrées d'historique
- **Affichage old_values/new_values** en format simple
- **Filtrage par type** d'opération (CREATE, UPDATE, DELETE)
- **Pagination** selon API d'historique

#### 4.3.3 InfoPanel Component MVP

- **Affichage statique** des informations système
- **Status API** via endpoint /api/health
- **Compteurs simples** basés sur taille des listes
- **Pas de graphiques** complexes

### 4.4 Composants utilitaires

#### 4.4.1 LoadingSpinner Component

- **Skeleton screens** pendant chargement
- **Progress indicators** pour opérations longues
- **Timeout handling** avec retry options

#### 4.4.2 ErrorBoundary Component

- **Graceful error handling** avec fallback UI
- **Error reporting** pour debugging
- **Recovery options** pour utilisateur

#### 4.4.3 NotificationSystem Component

- **Toast notifications** pour feedback
- **Alert banners** pour information système
- **Confirmation dialogs** pour actions critiques

## 5. Responsive Design et adaptation mobile

### 5.1 Breakpoints

- **Mobile** : 320px - 768px
- **Tablet** : 768px - 1024px
- **Desktop** : 1024px - 1440px
- **Large Desktop** : 1440px+

### 5.2 Adaptations par device

#### 5.2.1 Mobile (portrait)

- **Sidebar** devient menu hamburger
- **Data tables** deviennent cards scrollables
- **Graph interactions** adaptées au touch
- **Search** becomes full-screen overlay

#### 5.2.2 Tablet

- **Sidebar** collapsible avec icons
- **Split views** pour detail/list
- **Touch-friendly** button sizes
- **Swipe gestures** pour navigation

#### 5.2.3 Desktop

- **Full sidebar** toujours visible
- **Multi-panel layouts** optimisés
- **Keyboard shortcuts** pleinement supportés
- **Hover states** et tooltips

## 6. Gestion des états et data flow

### 6.1 Architecture des données

```
API Layer ↔ State Management ↔ Component Layer
    ↓              ↓                   ↓
HTTP Client ↔ Store/Redux ↔ React Components
    ↓              ↓                   ↓
Interceptors ↔ Actions/Mutations ↔ Local State
```

### 6.2 State Management Pattern

- **Global state** : données partagées (user, CI list, filters)
- **Local state** : états temporaires (form data, UI state)
- **Cached data** : réponses API avec TTL
- **Optimistic updates** pour UX réactive

### 6.3 Data Synchronization

- **Real-time updates** via WebSocket si disponible
- **Polling fallback** pour changements critiques
- **Conflict resolution** pour éditions simultanées
- **Offline support** avec queue de synchronisation

## 7. Performance et optimisation MVP

### 7.1 Stratégies de performance MVP

- **Pagination API** : utilisation systématique des paramètres page/limit
- **Loading states** : feedback visuel pendant appels API
- **Error handling** : gestion propre des erreurs API
- **Responsive design** simple pour desktop et tablette

### 7.2 Optimisations de base

- **HTTP caching** : respect des headers cache de l'API
- **Debouncing** : sur les champs de recherche
- **Minimal re-renders** : état local optimisé
- **Compression** : gzip standard

### 7.3 Bundle MVP

- **Build optimisé** : production build avec minification
- **Vendor splitting** : séparation des dépendances
- **Asset optimization** de base
- **Pas de complexité** inutile

## 8. Accessibilité et standards

### 8.1 WCAG 2.1 Compliance

- **Contraste** minimum AA (4.5:1)
- **Navigation clavier** complète
- **Screen reader** compatibility
- **Focus management** visible et logique

### 8.2 Semantic HTML

- **ARIA labels** et descriptions
- **Landmark regions** pour navigation
- **Form labels** associés correctement
- **Alt text** pour images informationnelles

### 8.3 Progressive Enhancement

- **Core functionality** sans JavaScript
- **Enhanced experience** avec JS activé
- **Graceful degradation** sur erreurs
- **Fast fallbacks** pour connexions lentes

## 9. Sécurité frontend

### 9.1 Protection des données

- **JWT token** sécurisé en httpOnly cookie si possible
- **Input sanitization** pour XSS prevention
- **CSP headers** pour protection script
- **Sensitive data** jamais en localStorage

### 9.2 API Security

- **Automatic token refresh** avant expiration
- **Request signing** si requis par API
- **Rate limiting** côté client
- **Error message** sanitization pour éviter info leaks

## 10. Testing Strategy

### 10.1 Types de tests

- **Unit tests** pour composants isolés
- **Integration tests** pour workflows
- **E2E tests** pour user journeys critiques
- **Accessibility tests** automatisés

### 10.2 Test Coverage

- **Minimum 80%** coverage pour code critique
- **Snapshot testing** pour UI consistency
- **Performance tests** pour rendering
- **Cross-browser testing** sur navigateurs cibles
