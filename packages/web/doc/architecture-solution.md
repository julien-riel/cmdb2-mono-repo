# Architecture de Solution - SPA CMDB MVP

## 1. Vue d'ensemble

Cette architecture définit une solution technique pour développer rapidement un SPA CMDB moderne, basé sur l'API REST existante définie dans `open-api.yaml`. L'approche privilégie la simplicité, la rapidité de développement et l'utilisation optimale des endpoints API disponibles.

## 2. Stack Technologique Recommandée

### 2.1 Framework Principal : **React 18**
- **Justification** : 
  - Écosystème mature avec excellent support de TypeScript
  - Performances optimisées avec Concurrent Features
  - Large communauté et documentation complète
  - Intégration native avec les outils de développement modernes

### 2.2 Build Tool : **Vite**
- **Justification** :
  - Démarrage ultra-rapide pour le développement
  - Hot Module Replacement instantané
  - Build optimisé pour la production
  - Support natif TypeScript et CSS moderne

### 2.3 Langage : **TypeScript**
- **Justification** :
  - Typage fort pour l'API REST (génération automatique depuis OpenAPI)
  - Meilleure maintenance du code
  - IntelliSense optimal dans l'IDE
  - Détection d'erreurs à la compilation

### 2.4 State Management : **Zustand**
- **Justification** :
  - API simple et moderne (pas de boilerplate)
  - Excellent support TypeScript
  - Performance optimale avec sélecteurs
  - Taille de bundle minimale
  - Persistence automatique pour l'état utilisateur

### 2.5 UI Framework : **Ant Design 5**
- **Justification** :
  - Composants business-ready (tables, formulaires, graphs)
  - Design system cohérent
  - Support responsive natif
  - Composants spécialisés pour admin interfaces
  - Thème sombre/clair intégré

### 2.6 Routing : **React Router 6**
- **Justification** :
  - Standard de facto pour React
  - API moderne avec hooks
  - Support des nested routes
  - Lazy loading intégré

### 2.7 HTTP Client : **TanStack Query + Axios**
- **Justification** :
  - Cache intelligent automatique
  - Gestion optimiste des mutations
  - Retry et error handling automatiques
  - Background refetching
  - Excellent DevTools

### 2.8 Formulaires : **React Hook Form + Zod**
- **Justification** :
  - Performance optimale (minimal re-renders)
  - Validation schema avec TypeScript
  - Intégration native avec Ant Design
  - API simple et moderne

### 2.9 Graphiques et Visualisations : **Recharts**
- **Justification** :
  - Intégration native React
  - Responsive par défaut
  - API déclarative simple
  - Support des interactions avancées

### 2.10 Testing : **Vitest + React Testing Library + Playwright**
- **Justification** :
  - Compatible avec Vite (même config)
  - Performance excellente
  - API moderne et intuitive
  - Tests E2E avec Playwright pour les workflows critiques

## 3. Architecture Applicative

### 3.1 Structure de Dossiers

```
src/
├── components/           # Composants réutilisables
│   ├── ui/              # Composants UI basiques
│   ├── forms/           # Composants de formulaires
│   ├── charts/          # Composants de visualisation
│   └── layout/          # Composants de layout
├── pages/               # Pages de l'application
│   ├── dashboard/       # Dashboard principal
│   ├── ci/             # Gestion des CI
│   ├── classes/        # Gestion des classes
│   ├── relations/      # Gestion des relations
│   └── admin/          # Administration
├── hooks/               # Custom hooks
├── services/           # Services API
├── stores/             # Stores Zustand
├── types/              # Types TypeScript (générés depuis OpenAPI)
├── utils/              # Utilitaires
├── assets/             # Assets statiques
└── __tests__/          # Tests globaux
```

### 3.2 Architecture en Couches

```
┌─────────────────────────────────────┐
│          UI Components              │
│    (Ant Design + Custom)            │
├─────────────────────────────────────┤
│         React Pages                 │
│   (Dashboard, CI, Classes, etc.)    │
├─────────────────────────────────────┤
│        Custom Hooks                 │
│  (Data fetching, Form handling)     │
├─────────────────────────────────────┤
│       State Management              │
│       (Zustand Stores)              │
├─────────────────────────────────────┤
│        API Services                 │
│    (TanStack Query + Axios)         │
├─────────────────────────────────────┤
│         HTTP Layer                  │
│      (REST API Calls)               │
└─────────────────────────────────────┘
```

## 4. Composants Clés de l'Architecture

### 4.1 API Client avec TanStack Query

```typescript
// services/api.ts
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
});

// hooks/useCIList.ts
export const useCIList = (params: CISearchParams) => {
  return useQuery({
    queryKey: ['ci', 'list', params],
    queryFn: () => apiClient.getCIList(params),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
```

### 4.2 Store Global avec Zustand

```typescript
// stores/useAppStore.ts
interface AppState {
  user: User | null;
  theme: 'light' | 'dark';
  filters: GlobalFilters;
  setUser: (user: User) => void;
  setTheme: (theme: 'light' | 'dark') => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      theme: 'light',
      filters: {},
      setUser: (user) => set({ user }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'cmdb-app-state' }
  )
);
```

### 4.3 Types TypeScript Générés

```typescript
// types/api.ts (généré depuis OpenAPI)
export interface ConfigurationItem {
  ci_id: string;
  class_id: string;
  name: string;
  status: CIStatus;
  env_id?: string;
  attributes?: CIAttribute[];
}

export interface CISearchParams {
  page?: number;
  limit?: number;
  search?: string;
  class_id?: string;
  status?: CIStatus;
}
```

## 5. Gestion de l'État et des Données

### 5.1 Stratégie de Cache
- **TanStack Query** pour le cache des données serveur
- **Zustand** pour l'état UI et les préférences utilisateur
- **sessionStorage** pour les filtres temporaires
- **localStorage** pour les préférences persistantes

### 5.2 Optimisations Performance
- **Code splitting** par route avec `React.lazy()`
- **Virtualization** pour les listes longues (react-window)
- **Debouncing** pour les recherches temps réel
- **Memo** pour les composants coûteux

## 6. Interface Utilisateur

### 6.1 Design System
- **Ant Design** comme base
- **Customization** via CSS-in-JS (emotion)
- **Thème** adaptatif clair/sombre
- **Responsive** design avec breakpoints standards

### 6.2 Navigation
- **Sidebar** collapsible avec navigation hiérarchique
- **Breadcrumb** contextuel
- **Search** globale avec auto-complétion
- **Lazy loading** des pages

### 6.3 Composants Clés
- **DataTable** avec pagination serveur
- **FormBuilder** dynamique basé sur les attributs de classe
- **RelationGraph** interactif avec zoom/pan
- **Timeline** pour l'historique

## 7. Authentification et Sécurité

### 7.1 Gestion JWT
```typescript
// services/auth.ts
export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  refresh: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
};

// Intercepteur Axios pour refresh automatique
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await authService.refresh();
      return api.request(error.config);
    }
    return Promise.reject(error);
  }
);
```

### 7.2 Sécurité Frontend
- **Token** JWT en httpOnly cookie (si possible)
- **CSRF** protection
- **Input sanitization** automatique
- **Content Security Policy**

## 8. Développement et Testing

### 8.1 Configuration Développement
```typescript
// vite.config.ts
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  },
  build: {
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'antd'],
          utils: ['axios', '@tanstack/react-query']
        }
      }
    }
  }
});
```

### 8.2 Stratégie de Tests
- **Unit tests** : Composants et utilitaires (80%+ coverage)
- **Integration tests** : Hooks et services API
- **E2E tests** : Workflows critiques avec Playwright
- **Visual regression** : Screenshots automatisés

## 9. Déploiement et Production

### 9.1 Build Pipeline
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest",
    "test:e2e": "playwright test",
    "lint": "eslint src --ext ts,tsx",
    "type-check": "tsc --noEmit"
  }
}
```

### 9.2 Optimisations Production
- **Bundle splitting** automatique
- **Tree shaking** pour réduire la taille
- **Compression** gzip/brotli
- **Service Worker** pour le cache offline
- **CDN** pour les assets statiques

## 10. Avantages de cette Architecture

### 10.1 Rapidité de Développement
- **Vite** : Démarrage instantané (< 1s)
- **TypeScript** : Autocomplétion et détection d'erreurs
- **Hot Reload** : Développement fluide
- **Ant Design** : Composants prêts à l'emploi

### 10.2 Performance
- **Code splitting** automatique par route
- **TanStack Query** : Cache intelligent et optimisations
- **Zustand** : Re-renders minimaux
- **Bundle** optimisé (< 500KB initial)

### 10.3 Maintenabilité
- **TypeScript** strict pour la robustesse
- **Architecture modulaire** pour la scalabilité
- **Tests** automatisés pour la confiance
- **Documentation** intégrée au code

### 10.4 Expérience Utilisateur
- **Interface** moderne et responsive
- **Feedback** immédiat sur les actions
- **Navigation** intuitive
- **Performance** optimale

## 11. Timeline de Développement Recommandé

### Phase 1 (Semaine 1-2) : Setup et Infrastructure
- Configuration Vite + TypeScript + Zustand
- Génération des types depuis OpenAPI
- Setup TanStack Query et Axios
- Layout de base avec Ant Design

### Phase 2 (Semaine 3-4) : Fonctionnalités Core
- Dashboard avec métriques de base
- Liste et détail des CI
- Recherche et filtrage basique
- Authentification JWT

### Phase 3 (Semaine 5-6) : Fonctionnalités Avancées
- Gestion des classes et attributs
- Relations et graphique interactif
- Historique et audit
- Administration

### Phase 4 (Semaine 7-8) : Polish et Tests
- Tests E2E avec Playwright
- Optimisations performance
- Responsive design
- Documentation utilisateur

Cette architecture garantit un développement rapide tout en maintenant une qualité professionnelle et une scalabilité future.