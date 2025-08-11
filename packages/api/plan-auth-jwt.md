# Plan d'implémentation - Authentification JWT/OIDC pour CMDB API

## 📋 **Vue d'ensemble**

Ce document décrit l'implémentation complète de l'authentification JWT avec support OIDC pour l'API CMDB. L'objectif est de supporter n'importe quel fournisseur OIDC (Azure AD, Keycloak, etc.) tout en maintenant la compatibilité avec le système d'historisation existant.

## 🎯 **Analyse de l'existant**

### ✅ **Déjà en place**

- **CORS configuré** : Header `Authorization` autorisé dans `src/app.ts`
- **OpenAPI spec** : `BearerAuth` défini avec format JWT dans `open-api.yaml`
- **Gestion d'erreurs** : `UnauthorizedError` et `ForbiddenError` gérés dans `src/middleware/errorHandler.ts`
- **Système d'historisation** : `HistoryContext` prêt à recevoir les informations utilisateur
- **Architecture middleware** : Structure compatible pour l'ajout de l'authentification

### ❌ **À implémenter**

- Middleware d'authentification JWT
- Validation des tokens OIDC (JWKS)
- Configuration pour différents fournisseurs OIDC
- Intégration avec le système d'historisation
- Tests et environnement de développement

## 🏗️ **Architecture cible**

```
Requête HTTP
    ↓
CORS → Helmet → Parsing JSON
    ↓
JWT Authentication Middleware
    ↓ (req.user populated)
History Context Middleware
    ↓ (req.historyContext populated)
Routes → Controllers → Services
    ↓
HistoryService (avec contexte utilisateur complet)
```

## 📦 **Dépendances à ajouter**

```bash
# Packages de production
npm install jsonwebtoken jwks-client express-rate-limit

# Types TypeScript
npm install --save-dev @types/jsonwebtoken
```

## 🔧 **Plan d'implémentation**

### **✅ Phase 1 : Configuration et types** (Terminée - 1h)

#### 1.1 Configuration d'authentification

**Fichier** : `src/config/auth.ts`

```typescript
export interface OIDCConfig {
  issuer: string; // ex: https://login.microsoftonline.com/<tenant>/v2.0
  jwksUri: string; // ex: https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
  audience: string; // client_id de votre application
  algorithms: string[]; // ['RS256']
}

export interface AuthConfig {
  oidc: OIDCConfig;
  jwt: {
    skipValidation: boolean; // Pour le développement
    cacheTtl: number; // TTL du cache JWKS en secondes
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
}
```

#### 1.2 Types utilisateur

**Fichier** : `src/types/auth.ts`

```typescript
export interface AuthenticatedUser {
  sub: string; // ID utilisateur unique
  name?: string; // Nom d'affichage
  email?: string; // Email
  preferred_username?: string; // Username
  given_name?: string; // Prénom
  family_name?: string; // Nom de famille
  roles?: string[]; // Rôles/groupes
  scope?: string; // Scopes OAuth
  iss?: string; // Issuer
  aud?: string; // Audience
  exp?: number; // Expiration
  iat?: number; // Issued at
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  token?: string;
  historyContext?: HistoryContext;
}
```

### **✅ Phase 2 : Middleware d'authentification** (Terminée - 3h)

#### 2.1 Service de validation JWT

**Fichier** : `src/services/JWTService.ts`

```typescript
import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-client';

export class JWTService {
  private jwksClient: jwksClient.JwksClient;
  private keyCache = new Map<string, string>();

  constructor(private config: OIDCConfig) {
    this.jwksClient = jwksClient({
      jwksUri: config.jwksUri,
      cache: true,
      cacheMaxAge: config.cacheTtl * 1000,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }

  async validateToken(token: string): Promise<AuthenticatedUser> {
    // 1. Décoder le header pour obtenir le 'kid'
    // 2. Récupérer la clé publique via JWKS
    // 3. Vérifier la signature, issuer, audience
    // 4. Retourner les claims utilisateur
  }

  private async getSigningKey(kid: string): Promise<string> {
    // Cache + récupération de la clé publique
  }
}
```

#### 2.2 Middleware d'authentification

**Fichier** : `src/middleware/auth.ts`

```typescript
export const authenticateJWT = (jwtService: JWTService) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      // 1. Extraction du token (Bearer, X-API-Key fallback)
      const token = extractTokenFromRequest(req);

      if (!token) {
        throw new UnauthorizedError('Token manquant');
      }

      // 2. Validation du token
      const user = await jwtService.validateToken(token);

      // 3. Stockage dans la requête
      req.user = user;
      req.token = token;

      next();
    } catch (error) {
      handleAuthError(error, res);
    }
  };
};

function extractTokenFromRequest(req: Request): string | null {
  // Authorization: Bearer <token>
  // X-API-Key: <token> (fallback)
}

function handleAuthError(error: any, res: Response): void {
  // Gestion des différents types d'erreurs JWT
}
```

#### 2.3 Rate limiting

**Fichier** : `src/middleware/rateLimit.ts`

```typescript
import rateLimit from 'express-rate-limit';

export const createAuthRateLimit = (config: AuthConfig) => {
  return rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    message: {
      success: false,
      message: "Trop de tentatives d'authentification",
      errors: ['Rate limit dépassé'],
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};
```

### **Phase 3 : Intégration avec l'historisation** (Estimation: 1h)

#### 3.1 Middleware de contexte d'historique

**Fichier** : `src/middleware/historyContext.ts`

```typescript
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from '../types/auth';
import { HistoryContext } from '../types/history';

export const enrichHistoryContext = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  // Créer le contexte d'historique à partir des informations utilisateur
  const historyContext: HistoryContext = {
    user_id: req.user?.sub,
    user_name: req.user?.name || req.user?.preferred_username || req.user?.email,
    request_id: uuidv4(),
    source_system: 'cmdb-api',
    api_endpoint: req.originalUrl,
    transaction_id: uuidv4(),
  };

  req.historyContext = historyContext;
  next();
};
```

#### 3.2 Mise à jour des contrôleurs

**Exemple dans** : `src/controllers/ciController.ts`

```typescript
// Avant
static async create(req: Request, res: Response): Promise<void> {
  const newCI = await CIService.create(createData);
}

// Après
static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
  const newCI = await CIService.create(createData, req.historyContext);
}
```

### **Phase 4 : Configuration d'environnement** (Estimation: 1h)

#### 4.1 Variables d'environnement

**Fichier** : `.env.example`

```bash
# Authentification OIDC
OIDC_ISSUER=https://login.microsoftonline.com/<tenant>/v2.0
OIDC_JWKS_URI=https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
OIDC_AUDIENCE=your-client-id
OIDC_ALGORITHMS=RS256

# JWT Configuration
JWT_SKIP_VALIDATION=false
JWT_CACHE_TTL=3600

# Rate Limiting
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=100

# Développement uniquement
SKIP_JWT=true  # Pour bypass l'auth en dev
```

#### 4.2 Mise à jour de la configuration

**Fichier** : `src/config/index.ts`

```typescript
export { authConfig } from './auth';
export { JWTService } from '../services/JWTService';
```

### **Phase 5 : Intégration dans l'application** (Estimation: 1h)

#### 5.1 Mise à jour de l'application principale

**Fichier** : `src/app.ts`

```typescript
import { authConfig } from './config/auth';
import { JWTService } from './services/JWTService';
import { authenticateJWT, enrichHistoryContext } from './middleware';
import { createAuthRateLimit } from './middleware/rateLimit';

class CMDBApp {
  private jwtService: JWTService;

  constructor() {
    // Initialiser le service JWT
    this.jwtService = new JWTService(authConfig.oidc);

    // ... reste de l'initialisation
  }

  private initializeMiddlewares(): void {
    // ... middlewares existants

    // Rate limiting pour l'authentification
    this.app.use('/api', createAuthRateLimit(authConfig));

    // Authentification JWT (conditionnelle en dev)
    if (!authConfig.jwt.skipValidation) {
      this.app.use('/api', authenticateJWT(this.jwtService));
    }

    // Enrichissement du contexte d'historique
    this.app.use('/api', enrichHistoryContext);

    // ... reste des middlewares
  }
}
```

## 🧪 **Environnement de test et développement**

### **Option 1 : Mock Auth Server (recommandé pour dev)**

#### Docker Compose pour mock auth

**Mise à jour** : `docker-compose.yml`

```yaml
services:
  # ... services existants

  mock-auth:
    image: nginx:alpine
    container_name: cmdb-mock-auth
    ports:
      - '8090:80'
    volumes:
      - ./test/mock-auth:/usr/share/nginx/html
    networks:
      - cmdb-network

networks:
  cmdb-network:
    driver: bridge
```

#### Configuration du mock

**Fichier** : `test/mock-auth/jwks.json`

```json
{
  "keys": [
    {
      "kty": "RSA",
      "use": "sig",
      "kid": "test-key-id",
      "n": "...",
      "e": "AQAB"
    }
  ]
}
```

**Fichier** : `test/mock-auth/nginx.conf`

```nginx
server {
    listen 80;
    location / {
        add_header Access-Control-Allow-Origin *;
        add_header Access-Control-Allow-Methods "GET, POST, OPTIONS";
        add_header Access-Control-Allow-Headers "Content-Type";
        root /usr/share/nginx/html;
        index index.html;
    }
}
```

### **Option 2 : Keycloak (plus réaliste)**

**Mise à jour** : `docker-compose.yml`

```yaml
services:
  # ... services existants

  keycloak:
    image: quay.io/keycloak/keycloak:23.0
    container_name: cmdb-keycloak
    command: start-dev
    environment:
      KEYCLOAK_ADMIN: admin
      KEYCLOAK_ADMIN_PASSWORD: admin
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak
      KC_DB_USERNAME: postgres
      KC_DB_PASSWORD: password
    ports:
      - '8080:8080'
    depends_on:
      - postgres
    networks:
      - cmdb-network
```

### **Scripts de développement**

**Fichier** : `scripts/generate-dev-token.js`

```javascript
// Script pour générer des tokens de test
const jwt = require('jsonwebtoken');

const payload = {
  sub: 'dev-user-001',
  name: 'Développeur Test',
  email: 'dev@cmdb.local',
  preferred_username: 'dev.test',
  roles: ['cmdb-admin'],
  iss: 'http://localhost:8090',
  aud: 'cmdb-api',
  exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24h
  iat: Math.floor(Date.now() / 1000),
};

// Signer avec une clé de test
const token = jwt.sign(payload, privateKey, { algorithm: 'RS256', keyid: 'test-key-id' });
console.log('Dev Token:', token);
```

## 🧪 **Tests**

### **Tests unitaires**

**Fichier** : `src/test/auth/jwtService.test.ts`

```typescript
describe('JWTService', () => {
  it('should validate a correct JWT token');
  it('should reject expired tokens');
  it('should reject tokens with wrong issuer');
  it('should handle JWKS key rotation');
});
```

**Fichier** : `src/test/middleware/auth.test.ts`

```typescript
describe('Auth Middleware', () => {
  it('should authenticate valid JWT');
  it('should reject missing token');
  it('should populate req.user correctly');
  it('should handle rate limiting');
});
```

### **Tests d'intégration**

**Fichier** : `src/test/integration/auth-flow.test.ts`

```typescript
describe('Authentication Flow', () => {
  it('should complete full authenticated request');
  it('should record history with user context');
  it('should handle token refresh');
});
```

## 🚀 **Déploiement et migration**

### **Stratégie de déploiement progressif**

1. **Phase 1** : Déploiement avec `JWT_SKIP_VALIDATION=true`
   - Middleware installé mais inactif
   - Tests en parallèle

2. **Phase 2** : Tests avec utilisateurs pilotes
   - Activation sélective par header ou query param
   - Monitoring des erreurs

3. **Phase 3** : Activation complète
   - `JWT_SKIP_VALIDATION=false`
   - Monitoring de la performance

### **Configuration par environnement**

#### Développement

```bash
OIDC_ISSUER=http://localhost:8090
OIDC_JWKS_URI=http://localhost:8090/jwks.json
JWT_SKIP_VALIDATION=true
```

#### Test/Staging

```bash
OIDC_ISSUER=https://test-auth.company.com
OIDC_JWKS_URI=https://test-auth.company.com/.well-known/jwks.json
JWT_SKIP_VALIDATION=false
```

#### Production

```bash
OIDC_ISSUER=https://login.microsoftonline.com/<tenant>/v2.0
OIDC_JWKS_URI=https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
OIDC_AUDIENCE=<production-client-id>
JWT_SKIP_VALIDATION=false
```

## 🔍 **Monitoring et observabilité**

### **Métriques à surveiller**

- Taux d'authentification réussie/échouée
- Latence de validation JWT
- Cache hit rate JWKS
- Erreurs de rate limiting

### **Logs d'audit**

```typescript
// Enrichissement des logs existants
logger.info('Authentication successful', {
  userId: req.user?.sub,
  userName: req.user?.name,
  endpoint: req.originalUrl,
  requestId: req.historyContext?.request_id,
});
```

## 📋 **Checklist de validation**

### **Tests fonctionnels**

- [ ] Authentification avec token JWT valide
- [ ] Rejet des tokens expirés
- [ ] Rejet des tokens avec mauvais issuer/audience
- [ ] Rate limiting fonctionnel
- [ ] Intégration avec l'historisation
- [ ] Gestion gracieuse des erreurs

### **Tests de sécurité**

- [ ] Validation stricte des signatures
- [ ] Protection contre les attaques par token replay
- [ ] Gestion sécurisée des clés JWKS
- [ ] Rate limiting efficace

### **Tests de performance**

- [ ] Latence < 50ms pour validation JWT
- [ ] Cache JWKS fonctionnel
- [ ] Pas de dégradation sur les endpoints existants

## 🔄 **Maintenance**

### **Rotation des clés**

- Surveillance automatique des changements JWKS
- Cache TTL approprié (recommandé: 1h)
- Logs d'alerte en cas d'échec de récupération des clés

### **Mise à jour des dépendances**

- `jsonwebtoken` : Suivi des vulnérabilités CVE
- `jwks-client` : Mise à jour régulière
- Tests de régression après chaque mise à jour

---

## 📊 **État d'avancement**

### **✅ Phases terminées**

#### **Phase 1 : Configuration et types** ✅ _Terminée_

- ✅ Interface `OIDCConfig` et `AuthConfig` créées
- ✅ Types `AuthenticatedUser` et `AuthenticatedRequest` implémentés
- ✅ Classes d'erreurs d'authentification définies
- ✅ Fonctions utilitaires (`hasRole`, `getDisplayName`, etc.)
- ✅ Variables d'environnement documentées dans `.env.example`
- ✅ Configuration TypeScript mise à jour
- ✅ Dépendances installées (`jsonwebtoken`, `jwks-client`, `express-rate-limit`)

#### **Phase 2 : Middleware d'authentification** ✅ _Terminée_

- ✅ `JWTService` complet avec validation JWKS et cache
- ✅ Support multi-fournisseurs OIDC (Azure AD, Keycloak, Auth0)
- ✅ Extraction intelligente des rôles selon le fournisseur
- ✅ Middlewares d'authentification (`authenticateJWT`, `authenticateJWTOptional`)
- ✅ Middleware de vérification des rôles (`requireRoles`)
- ✅ Rate limiting configuré (auth, échecs, global)
- ✅ Gestion robuste des erreurs avec logs d'audit
- ✅ Factory de middlewares personnalisés (`createAuthMiddleware`)

#### **Phase 3 : Intégration avec l'historisation** ✅ _Terminée_

- ✅ Middleware `enrichHistoryContext` créé et testé
- ✅ Middleware `enrichHistoryContextOptional` pour les endpoints publics
- ✅ Mise à jour des contrôleurs CI et Relations pour utiliser `AuthenticatedRequest`
- ✅ Mise à jour des services et modèles pour transmettre le `HistoryContext`
- ✅ Intégration complète avec le système d'historisation existant
- ✅ Logs enrichis avec informations utilisateur
- ✅ Tests de validation de l'intégration

### **🔄 Phases restantes**

#### **Phase 3 : Intégration avec l'historisation** _En cours_

- 🔄 Middleware `enrichHistoryContext`
- 🔄 Mise à jour des contrôleurs pour utiliser `req.historyContext`
- 🔄 Tests d'intégration avec le système d'historisation

#### **Phase 4 : Configuration d'environnement** ✅ _Terminée_

- ✅ Fichiers de configuration par environnement (`.env.development`, `.env.test`, `.env.production`)
- ✅ Utilitaire de chargement automatique de configuration (`src/config/environment.ts`)
- ✅ Validation de sécurité pour la production
- ✅ Scripts NPM pour la configuration (`config:setup`, `config:validate`)
- ✅ Documentation complète (`CONFIGURATION.md`)
- ✅ Intégration avec la configuration d'authentification existante
- ✅ Tests de validation des configurations

#### **Phase 5 : Intégration dans l'application** _À faire_

- ⏳ Intégration dans `src/app.ts`
- ⏳ Activation conditionnelle selon l'environnement
- ⏳ Tests complets de bout en bout

## 🎯 **Estimation mise à jour**

| Phase                                  | Temps estimé | Temps réel | Statut          |
| -------------------------------------- | ------------ | ---------- | --------------- |
| Phase 1: Configuration et types        | 1h           | 1h         | ✅ **Terminée** |
| Phase 2: Middleware d'authentification | 3h           | 3h         | ✅ **Terminée** |
| Phase 3: Intégration historisation     | 1h           | 1h         | ✅ **Terminée** |
| Phase 4: Configuration environnement   | 1h           | 1h         | ✅ **Terminée** |
| Phase 5: Intégration application       | 1h           | -          | ⏳ **À faire**  |
| Tests et documentation                 | 2h           | -          | ⏳ **À faire**  |
| **Total**                              | **9h**       | **6h**     | **66% terminé** |

---

## 📚 **Documentation**

### **Pour les développeurs**

- Mise à jour de `CLAUDE.md` avec les patterns d'authentification
- Documentation des types `AuthenticatedRequest`
- Exemples d'utilisation dans les contrôleurs

### **Pour les administrateurs**

- Guide de configuration OIDC
- Procédures de troubleshooting
- Scripts de monitoring

---

## 🎯 **Estimation totale**

_Voir section "État d'avancement" ci-dessus pour les détails mis à jour_

**Remarque** : Ce plan s'appuie sur l'architecture existante solide et le système d'historisation déjà en place, ce qui simplifie considérablement l'implémentation.

### **🏆 Réalisations clés des phases terminées**

#### **Sécurité et robustesse**

- Validation stricte des tokens JWT avec vérification des signatures
- Support complet OIDC avec récupération automatique des clés JWKS
- Rate limiting intelligent pour prévenir les attaques par brute force
- Gestion d'erreurs exhaustive avec logs d'audit

#### **Flexibilité et compatibilité**

- Support universel des fournisseurs OIDC (Azure AD, Keycloak, Auth0, etc.)
- Extraction automatique des rôles selon le format du fournisseur
- Middlewares modulaires et composables
- Configuration par variables d'environnement

#### **Performance et observabilité**

- Cache JWKS avec TTL configurable pour optimiser les performances
- Logs détaillés pour le debugging et l'audit
- Métriques de rate limiting et statistiques de cache
- Mode développement avec bypass configurable

**Prêt pour la Phase 3** : Intégration avec le système d'historisation existant !
