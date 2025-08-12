# Integration avec Microsoft Entra ID (Azure AD)

## Vue d'ensemble

Ce guide explique comment adapter l'authentification CMDB pour Microsoft Entra ID tout en maintenant la compatibilité avec Keycloak.

## Stratégies d'intégration

### Option 1: App Roles (Recommandé) ✅

Configurer des **App Roles** dans l'application Entra ID qui correspondent aux rôles Keycloak.

#### Configuration dans Azure Portal

1. **Créer les App Roles** dans votre App Registration :
```json
{
  "appRoles": [
    {
      "allowedMemberTypes": ["User"],
      "displayName": "CMDB Admin",
      "id": "guid-1",
      "isEnabled": true,
      "value": "cmdb-admin"
    },
    {
      "allowedMemberTypes": ["User"], 
      "displayName": "CMDB User",
      "id": "guid-2",
      "isEnabled": true,
      "value": "cmdb-user"
    },
    {
      "allowedMemberTypes": ["User"],
      "displayName": "CMDB Read Only",
      "id": "guid-3",
      "isEnabled": true,
      "value": "cmdb-readonly"
    }
  ]
}
```

2. **Assigner les rôles** aux utilisateurs ou groupes dans Enterprise Applications

#### Adaptation du code

```typescript
// packages/web/src/services/auth.service.ts

extractRolesFromToken(token: string): string[] {
  const payload = this.parseJwt(token)
  if (!payload) return []

  // Support pour Keycloak
  const keycloakRealmRoles = payload.realm_access?.roles || []
  const keycloakClientRoles = payload.resource_access?.[authConfig.keycloak?.clientId || '']?.roles || []
  
  // Support pour Entra ID App Roles
  const entraIdRoles = payload.roles || []
  
  // Combiner toutes les sources
  return [...new Set([
    ...keycloakRealmRoles,
    ...keycloakClientRoles,
    ...entraIdRoles
  ])]
}
```

### Option 2: Groupes AD avec mapping

Utiliser les groupes Active Directory existants et les mapper aux rôles CMDB.

#### Configuration

1. **Ajouter les groupes au token** dans App Registration :
   - Token Configuration → Add groups claim
   - Sélectionner "Security groups" ou "Groups assigned to the application"

2. **Créer le mapping** dans la configuration :

```typescript
// packages/web/src/config/auth.config.ts

export const groupToRoleMapping = {
  // Mapping des Group IDs ou noms vers les rôles CMDB
  'IT-Admins': 'cmdb-admin',
  'IT-Users': 'cmdb-user',
  'IT-Viewers': 'cmdb-readonly',
  // Ou utiliser les Object IDs des groupes
  'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx': 'cmdb-admin',
}
```

3. **Adapter l'extraction des rôles** :

```typescript
// packages/web/src/services/auth.service.ts

extractRolesFromToken(token: string): string[] {
  const payload = this.parseJwt(token)
  if (!payload) return []

  let roles: string[] = []
  
  // Keycloak roles (existant)
  const keycloakRoles = [
    ...(payload.realm_access?.roles || []),
    ...(payload.resource_access?.[authConfig.keycloak?.clientId || '']?.roles || [])
  ]
  
  // Entra ID App Roles
  const appRoles = payload.roles || []
  
  // Entra ID Groups avec mapping
  const groups = payload.groups || []
  const mappedRoles = groups
    .map(group => groupToRoleMapping[group])
    .filter(Boolean)
  
  return [...new Set([
    ...keycloakRoles,
    ...appRoles,
    ...mappedRoles
  ])]
}
```

### Option 3: Claims personnalisés via Azure Functions

Pour des scénarios complexes, utiliser une Azure Function pour enrichir le token.

## Configuration de l'application

### 1. Variables d'environnement

```bash
# packages/web/.env
VITE_AUTH_MODE=entra-id
VITE_ENTRA_ID_TENANT_ID=your-tenant-id
VITE_ENTRA_ID_CLIENT_ID=your-client-id
VITE_ENTRA_ID_REDIRECT_URI=http://localhost:5173/callback
```

### 2. Configuration auth service

```typescript
// packages/web/src/config/auth.config.ts

export const entraIdConfig = {
  authority: `https://login.microsoftonline.com/${import.meta.env.VITE_ENTRA_ID_TENANT_ID}`,
  clientId: import.meta.env.VITE_ENTRA_ID_CLIENT_ID,
  redirectUri: import.meta.env.VITE_ENTRA_ID_REDIRECT_URI,
  scopes: ['openid', 'profile', 'email', 'User.Read'],
  // Pour inclure les groupes dans le token
  optionalClaims: {
    accessToken: [
      { name: 'groups', essential: true },
      { name: 'email', essential: true }
    ]
  }
}
```

## Implémentation avec MSAL

### Installation

```bash
npm install @azure/msal-browser --workspace=@cmdb2/web
```

### Service d'authentification Entra ID

```typescript
// packages/web/src/services/entraIdAuth.service.ts

import { PublicClientApplication, InteractionRequiredAuthError } from '@azure/msal-browser'

class EntraIdAuthService {
  private msalInstance: PublicClientApplication

  constructor() {
    this.msalInstance = new PublicClientApplication({
      auth: {
        clientId: entraIdConfig.clientId,
        authority: entraIdConfig.authority,
        redirectUri: entraIdConfig.redirectUri
      },
      cache: {
        cacheLocation: 'localStorage',
        storeAuthStateInCookie: false
      }
    })
  }

  async login(): Promise<AuthTokens> {
    try {
      const response = await this.msalInstance.loginPopup({
        scopes: entraIdConfig.scopes
      })
      
      return {
        access_token: response.accessToken,
        refresh_token: '', // MSAL gère automatiquement le refresh
        expires_in: Math.floor((response.expiresOn.getTime() - Date.now()) / 1000)
      }
    } catch (error) {
      throw new Error('Entra ID login failed')
    }
  }

  async getToken(): Promise<string> {
    const accounts = this.msalInstance.getAllAccounts()
    if (accounts.length === 0) throw new Error('No account found')

    try {
      const response = await this.msalInstance.acquireTokenSilent({
        scopes: entraIdConfig.scopes,
        account: accounts[0]
      })
      return response.accessToken
    } catch (error) {
      if (error instanceof InteractionRequiredAuthError) {
        const response = await this.msalInstance.acquireTokenPopup({
          scopes: entraIdConfig.scopes
        })
        return response.accessToken
      }
      throw error
    }
  }
}
```

## Migration progressive

### Phase 1: Support dual
Supporter Keycloak ET Entra ID simultanément :

```typescript
// Détection automatique basée sur l'issuer du token
detectAuthProvider(token: string): 'keycloak' | 'entra-id' {
  const payload = this.parseJwt(token)
  if (payload?.iss?.includes('sts.windows.net') || 
      payload?.iss?.includes('login.microsoftonline.com')) {
    return 'entra-id'
  }
  return 'keycloak'
}
```

### Phase 2: Configuration unifiée

```typescript
interface UnifiedAuthConfig {
  provider: 'keycloak' | 'entra-id' | 'multi'
  keycloak?: KeycloakConfig
  entraId?: EntraIdConfig
  roleMapping?: {
    [key: string]: string[]  // provider role -> app permissions
  }
}
```

## Considérations de sécurité

1. **Validation des tokens** : Vérifier l'issuer et l'audience
2. **Gestion des groupes** : Limiter à 200 groupes dans le token (limite Azure)
3. **Cache des permissions** : Implémenter un cache côté serveur pour les grosses organisations
4. **Audit** : Logger les mappings de rôles pour traçabilité

## Exemple de configuration complète

```typescript
// packages/web/src/config/auth.unified.ts

export const authConfig = {
  provider: process.env.VITE_AUTH_PROVIDER || 'keycloak',
  
  providers: {
    keycloak: {
      url: process.env.VITE_KEYCLOAK_URL,
      realm: process.env.VITE_KEYCLOAK_REALM,
      clientId: process.env.VITE_KEYCLOAK_CLIENT_ID
    },
    entraId: {
      tenantId: process.env.VITE_ENTRA_ID_TENANT_ID,
      clientId: process.env.VITE_ENTRA_ID_CLIENT_ID,
      redirectUri: process.env.VITE_ENTRA_ID_REDIRECT_URI
    }
  },
  
  // Mapping unifié des rôles
  roleMapping: {
    // Keycloak -> Permissions
    'cmdb-admin': ['ci:*', 'relation:*', 'admin:*'],
    'cmdb-user': ['ci:create', 'ci:read', 'ci:update', 'relation:*'],
    'cmdb-readonly': ['ci:read', 'relation:read'],
    
    // Entra ID Groups -> Permissions (exemples)
    'IT-Administrators': ['ci:*', 'relation:*', 'admin:*'],
    'IT-ServiceDesk': ['ci:create', 'ci:read', 'ci:update', 'relation:*'],
    'IT-Auditors': ['ci:read', 'relation:read', 'audit:read']
  }
}
```

## Tests

### Simuler les tokens Entra ID

```typescript
// packages/web/src/services/__tests__/entraId.test.ts

const mockEntraIdToken = {
  iss: 'https://sts.windows.net/tenant-id/',
  aud: 'client-id',
  roles: ['cmdb-admin'],  // App Roles
  groups: ['group-id-1', 'group-id-2'],  // AD Groups
  name: 'Test User',
  email: 'user@company.com',
  exp: Date.now() / 1000 + 3600
}
```

## Ressources

- [Microsoft Entra ID App Roles](https://docs.microsoft.com/azure/active-directory/develop/howto-add-app-roles-in-azure-ad-apps)
- [MSAL.js Documentation](https://github.com/AzureAD/microsoft-authentication-library-for-js)
- [Configure group claims](https://docs.microsoft.com/azure/active-directory/develop/active-directory-optional-claims)