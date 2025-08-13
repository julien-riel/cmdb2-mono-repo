# Spécification IRE (Identification & Reconciliation Engine) pour CMDB2

## 1. Vue d'ensemble

### 1.1 Objectif

L'IRE (Identification & Reconciliation Engine) est un moteur d'identification et de réconciliation pour CMDB2 qui permet :

1. **L'identification automatique** des CI sans connaître leur ID, basée sur des règles déclaratives par classe
2. **La réconciliation intelligente** des données provenant de multiples sources
3. **La gestion des alias** et des identifiants historiques
4. **L'arbitrage déterministe** des conflits entre sources

### 1.2 Périmètre MVP

**Inclus :**
- Identification déterministe basée sur des règles par classe
- Réconciliation multi-sources avec priorités configurables
- Gestion des alias et identifiants historiques
- API REST pour upsert sans ID
- Dry-run et validation
- Audit complet des décisions

**Exclus du MVP :**
- Découverte automatique (scanners)
- Rapprochement probabiliste cross-classe
- Merge assisté par interface graphique
- Machine learning pour détection de doublons

### 1.3 Intégration avec l'architecture existante

L'IRE s'intègre dans l'architecture CMDB2 existante :
- **Modèle EAV** : Utilise le système d'attributs existant (ci_attr_def, ci_attr_val)
- **Historisation** : S'appuie sur HistoryService pour tracer toutes les modifications
- **Classes de CI** : Exploite la hiérarchie de classes existante
- **Authentication** : Utilise le système JWT/OIDC existant pour tracer les sources
- **TypeScript** : Suit les patterns et la structure de code existante

## 2. Modèle de données

### 2.1 Extensions du schéma existant

```sql
-- Table de configuration des règles d'identification
CREATE TABLE cmdb.ire_identity_rule (
  rule_id SERIAL PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES cmdb.ci_class(class_id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  scope_type TEXT, -- 'site', 'environment', 'tenant', null pour global
  required_attributes TEXT[] NOT NULL, -- Liste des noms d'attributs requis
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ire_identity_rule_unique UNIQUE (class_id, rule_name)
);

-- Index pour optimiser les recherches
CREATE INDEX idx_ire_identity_rule_class_priority ON cmdb.ire_identity_rule(class_id, priority);

-- Table des alias/identifiants historiques
CREATE TABLE cmdb.ci_identifier (
  identifier_id BIGSERIAL PRIMARY KEY,
  ci_id BIGINT NOT NULL REFERENCES cmdb.ci(ci_id) ON DELETE CASCADE,
  identifier_type TEXT NOT NULL, -- 'serial', 'uuid', 'fqdn', 'name_site', etc.
  identifier_value TEXT NOT NULL,
  source TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index unique pour les identifiants actifs
CREATE UNIQUE INDEX idx_ci_identifier_active ON cmdb.ci_identifier(identifier_type, identifier_value) 
WHERE valid_to IS NULL;

-- Index pour recherche rapide par CI
CREATE INDEX idx_ci_identifier_ci ON cmdb.ci_identifier(ci_id);

-- Table de configuration de réconciliation
CREATE TABLE cmdb.ire_reconciliation_policy (
  policy_id SERIAL PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES cmdb.ci_class(class_id) ON DELETE CASCADE,
  attr_id INTEGER NOT NULL REFERENCES cmdb.ci_attr_def(attr_id) ON DELETE CASCADE,
  source_priority JSONB NOT NULL DEFAULT '["discovery", "mdm", "csv", "manual"]',
  update_strategy TEXT NOT NULL DEFAULT 'always' CHECK (update_strategy IN ('always', 'if_null', 'if_changed', 'never')),
  merge_strategy TEXT CHECK (merge_strategy IN ('replace', 'merge', 'max', 'min', 'latest')),
  trust_window_hours INTEGER,
  lock_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ire_reconciliation_policy_unique UNIQUE (class_id, attr_id)
);

-- Table d'audit des opérations IRE
CREATE TABLE cmdb.ire_event (
  event_id BIGSERIAL PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL,
  user_name TEXT,
  request_id TEXT,
  class_id INTEGER NOT NULL,
  ci_id BIGINT,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'ambiguous', 'noop', 'dry_run')),
  rule_applied TEXT,
  matched_identifiers JSONB,
  attribute_diffs JSONB,
  reconciliation_decisions JSONB,
  candidates JSONB,
  error_details JSONB
);

-- Index pour l'audit
CREATE INDEX idx_ire_event_timestamp ON cmdb.ire_event(timestamp DESC);
CREATE INDEX idx_ire_event_ci ON cmdb.ire_event(ci_id);
CREATE INDEX idx_ire_event_action ON cmdb.ire_event(action);
```

### 2.2 Configuration YAML/JSON

```yaml
# config/ire-rules.yaml
version: 1
classes:
  - name: Server
    identity_rules:
      - name: by_serial
        priority: 10
        scope: null
        attributes: [serial_number]
        normalizers:
          serial_number: uppercase_trim
      
      - name: by_uuid
        priority: 20
        attributes: [system_uuid]
        normalizers:
          system_uuid: uuid_standard
      
      - name: by_fqdn
        priority: 30
        attributes: [fqdn]
        normalizers:
          fqdn: fqdn_canonical
      
      - name: by_name_site
        priority: 40
        scope: site_id
        attributes: [name, site_id]
        normalizers:
          name: lowercase_trim
    
    reconciliation:
      default_source_priority: [discovery, mdm, csv, manual]
      attributes:
        owner:
          update_strategy: never
        fqdn:
          update_strategy: always
          normalizer: fqdn_canonical
        name:
          update_strategy: if_null
        serial_number:
          update_strategy: if_null
        tags:
          update_strategy: merge
          merge_strategy: merge

  - name: IPAddress
    identity_rules:
      - name: by_ip_vrf
        priority: 10
        scope: vrf_id
        attributes: [ip_address, vrf_id]
        normalizers:
          ip_address: ip_canonical
```

## 3. Architecture technique

### 3.1 Structure des composants

```
packages/api/src/
├── ire/
│   ├── types/
│   │   ├── identity.ts      # Types pour l'identification
│   │   ├── reconciliation.ts # Types pour la réconciliation
│   │   └── config.ts        # Types pour la configuration
│   ├── services/
│   │   ├── IREService.ts    # Service principal d'orchestration
│   │   ├── IdentityService.ts # Logique d'identification
│   │   ├── ReconciliationService.ts # Logique de réconciliation
│   │   ├── AliasService.ts  # Gestion des alias
│   │   └── NormalizerService.ts # Normalisation des valeurs
│   ├── models/
│   │   ├── IREConfigModel.ts # Accès aux règles de configuration
│   │   ├── IdentifierModel.ts # Gestion des identifiants
│   │   └── IREEventModel.ts # Audit des événements
│   ├── controllers/
│   │   └── ireController.ts # Endpoints REST
│   ├── middleware/
│   │   └── ireValidation.ts # Validation des requêtes IRE
│   └── utils/
│       ├── normalizers.ts   # Fonctions de normalisation
│       └── matchers.ts      # Logique de matching
```

### 3.2 Types TypeScript

```typescript
// ire/types/identity.ts
export interface IdentityRule {
  rule_id: number;
  class_id: number;
  rule_name: string;
  priority: number;
  scope_type?: 'site' | 'environment' | 'tenant';
  required_attributes: string[];
  normalizers?: Record<string, string>;
  is_active: boolean;
}

export interface IdentityMatch {
  ci_id: string;
  matched_rule: string;
  matched_attributes: Record<string, any>;
  confidence: 'exact' | 'probable' | 'possible';
}

export interface CIIdentifier {
  identifier_id: string;
  ci_id: string;
  identifier_type: string;
  identifier_value: string;
  source: string;
  valid_from: Date;
  valid_to?: Date;
}

// ire/types/reconciliation.ts
export interface ReconciliationPolicy {
  policy_id: number;
  class_id: number;
  attr_id: number;
  source_priority: string[];
  update_strategy: 'always' | 'if_null' | 'if_changed' | 'never';
  merge_strategy?: 'replace' | 'merge' | 'max' | 'min' | 'latest';
  trust_window_hours?: number;
  lock_until?: Date;
}

export interface ReconciliationResult {
  attribute: string;
  old_value: any;
  new_value: any;
  source: string;
  decision: 'accepted' | 'rejected' | 'merged';
  reason: string;
}

// ire/types/config.ts
export interface IREUpsertRequest {
  class: string;
  source: string;
  attributes: Record<string, any>;
  related?: Record<string, any>;
  options?: {
    dryRun?: boolean;
    returnDiff?: boolean;
    forceCreate?: boolean;
  };
}

export interface IREUpsertResponse {
  result: 'create' | 'update' | 'ambiguous' | 'noop';
  ci_id?: string;
  matched_rule?: string;
  applied?: Record<string, ReconciliationResult>;
  identifiers_added?: CIIdentifier[];
  candidates?: IdentityMatch[];
  suggestions?: {
    add_one_of?: string[];
    missing_required?: string[];
  };
  audit_event_id: string;
}
```

### 3.3 Service principal

```typescript
// ire/services/IREService.ts
import { IREUpsertRequest, IREUpsertResponse } from '../types/config';
import { IdentityService } from './IdentityService';
import { ReconciliationService } from './ReconciliationService';
import { AliasService } from './AliasService';
import { CIService } from '../../services/CIService';
import { HistoryService } from '../../services/HistoryService';
import { HistoryContext } from '../../types/history';
import { logger } from '../../config/logger';
import { getDb } from '../../config/database';

export class IREService {
  private identityService: IdentityService;
  private reconciliationService: ReconciliationService;
  private aliasService: AliasService;
  private historyService: HistoryService;

  constructor() {
    const pool = getDb();
    this.identityService = new IdentityService(pool);
    this.reconciliationService = new ReconciliationService(pool);
    this.aliasService = new AliasService(pool);
    this.historyService = new HistoryService(pool);
  }

  async upsert(
    request: IREUpsertRequest,
    historyContext: HistoryContext
  ): Promise<IREUpsertResponse> {
    const { class: className, source, attributes, options = {} } = request;

    try {
      // 1. Charger la configuration de la classe
      const classConfig = await this.identityService.getClassConfig(className);
      
      // 2. Normaliser les attributs
      const normalizedAttrs = await this.identityService.normalizeAttributes(
        attributes,
        classConfig
      );

      // 3. Identifier le CI
      const identityResult = await this.identityService.identify(
        classConfig,
        normalizedAttrs
      );

      // 4. Gérer les différents cas
      if (identityResult.status === 'ambiguous') {
        return this.handleAmbiguous(identityResult, options);
      }

      if (identityResult.status === 'not_found') {
        if (options.dryRun) {
          return this.simulateCreate(classConfig, normalizedAttrs, source);
        }
        return this.createCI(classConfig, normalizedAttrs, source, historyContext);
      }

      // 5. CI trouvé - appliquer la réconciliation
      const reconciliationResult = await this.reconciliationService.reconcile(
        identityResult.ci_id!,
        normalizedAttrs,
        source,
        classConfig
      );

      if (options.dryRun) {
        return this.simulateUpdate(identityResult, reconciliationResult);
      }

      // 6. Appliquer les changements
      return this.updateCI(
        identityResult.ci_id!,
        reconciliationResult,
        source,
        historyContext
      );

    } catch (error) {
      logger.error('IRE upsert error:', error);
      throw error;
    }
  }

  private async createCI(
    classConfig: any,
    attributes: Record<string, any>,
    source: string,
    historyContext: HistoryContext
  ): Promise<IREUpsertResponse> {
    // Créer le CI via CIService existant
    const ci = await CIService.create(
      {
        class_id: classConfig.class_id,
        name: attributes.name || 'IRE-Created-CI',
        attributes,
        external_key: attributes.external_key
      },
      historyContext
    );

    // Enregistrer les identifiants
    const identifiers = await this.aliasService.registerIdentifiers(
      ci.ci_id,
      attributes,
      classConfig.identity_rules,
      source
    );

    // Audit
    await this.auditEvent({
      action: 'create',
      class_id: classConfig.class_id,
      ci_id: ci.ci_id,
      source,
      user_name: historyContext.user_name
    });

    return {
      result: 'create',
      ci_id: ci.ci_id,
      identifiers_added: identifiers,
      audit_event_id: 'generated-id'
    };
  }

  private async updateCI(
    ciId: string,
    reconciliationResult: any,
    source: string,
    historyContext: HistoryContext
  ): Promise<IREUpsertResponse> {
    // Appliquer les changements acceptés
    const changes = reconciliationResult.accepted;
    
    if (Object.keys(changes).length === 0) {
      return {
        result: 'noop',
        ci_id: ciId,
        audit_event_id: 'generated-id'
      };
    }

    // Mettre à jour via CIService
    await CIService.update(ciId, { attributes: changes }, historyContext);

    // Mettre à jour les alias si nécessaire
    const identifiers = await this.aliasService.updateIdentifiers(
      ciId,
      changes,
      source
    );

    return {
      result: 'update',
      ci_id: ciId,
      applied: reconciliationResult.decisions,
      identifiers_added: identifiers,
      audit_event_id: 'generated-id'
    };
  }

  private async auditEvent(data: any): Promise<void> {
    // Implémenter l'audit dans ire_event
    // ...
  }
}
```

## 4. API REST

### 4.1 Endpoints

#### POST /api/ire/upsert
Crée ou met à jour un CI sans connaître son ID.

**Request:**
```json
{
  "class": "Server",
  "source": "discovery",
  "attributes": {
    "serial_number": "SN123456",
    "fqdn": "server01.example.com",
    "name": "SERVER01",
    "site_id": "42",
    "cpu_count": 8,
    "memory_gb": 32,
    "tags": ["production", "web"]
  },
  "options": {
    "dryRun": false,
    "returnDiff": true
  }
}
```

**Response (Success - Update):**
```json
{
  "result": "update",
  "ci_id": "98765",
  "matched_rule": "by_serial",
  "applied": {
    "fqdn": {
      "old_value": "server01.old.com",
      "new_value": "server01.example.com",
      "source": "discovery",
      "decision": "accepted",
      "reason": "Source priority: discovery > manual"
    },
    "cpu_count": {
      "old_value": 4,
      "new_value": 8,
      "source": "discovery",
      "decision": "accepted",
      "reason": "Always update strategy"
    }
  },
  "identifiers_added": [
    {
      "identifier_type": "fqdn",
      "identifier_value": "server01.example.com"
    }
  ],
  "audit_event_id": "evt-12345"
}
```

**Response (Ambiguous):**
```json
{
  "result": "ambiguous",
  "matched_rule": "by_fqdn",
  "candidates": [
    {
      "ci_id": "111",
      "matched_attributes": {
        "fqdn": "server01.example.com",
        "name": "SERVER01-PROD"
      },
      "confidence": "exact"
    },
    {
      "ci_id": "222",
      "matched_attributes": {
        "fqdn": "server01.example.com",
        "name": "SERVER01-TEST"
      },
      "confidence": "exact"
    }
  ],
  "suggestions": {
    "add_one_of": ["serial_number", "system_uuid"],
    "missing_required": []
  },
  "audit_event_id": "evt-12346"
}
```

#### POST /api/ire/validate
Valide qu'un payload peut identifier un CI.

**Request:**
```json
{
  "class": "Server",
  "attributes": {
    "name": "SERVER01"
  }
}
```

**Response:**
```json
{
  "valid": false,
  "matched_rules": [],
  "applicable_rules": [
    {
      "rule_name": "by_serial",
      "priority": 10,
      "missing_attributes": ["serial_number"]
    },
    {
      "rule_name": "by_name_site",
      "priority": 40,
      "missing_attributes": ["site_id"]
    }
  ],
  "warnings": [
    "No identification rule can be satisfied with provided attributes"
  ]
}
```

#### GET /api/ire/config/:className
Retourne la configuration IRE pour une classe.

**Response:**
```json
{
  "class_name": "Server",
  "identity_rules": [
    {
      "rule_name": "by_serial",
      "priority": 10,
      "required_attributes": ["serial_number"],
      "scope": null
    }
  ],
  "reconciliation_policies": {
    "owner": {
      "update_strategy": "never",
      "source_priority": ["manual"]
    },
    "fqdn": {
      "update_strategy": "always",
      "source_priority": ["discovery", "mdm", "csv", "manual"]
    }
  }
}
```

#### GET /api/ire/identifiers/:ciId
Liste les identifiants/alias d'un CI.

**Response:**
```json
{
  "ci_id": "98765",
  "identifiers": [
    {
      "identifier_type": "serial_number",
      "identifier_value": "SN123456",
      "source": "discovery",
      "valid_from": "2024-01-01T00:00:00Z",
      "valid_to": null,
      "is_active": true
    },
    {
      "identifier_type": "fqdn",
      "identifier_value": "server01.old.com",
      "source": "manual",
      "valid_from": "2023-01-01T00:00:00Z",
      "valid_to": "2024-01-01T00:00:00Z",
      "is_active": false
    }
  ]
}
```

### 4.2 Intégration avec l'authentification existante

```typescript
// routes/ire.ts
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { historyContext } from '../middleware/historyContext';
import { IREController } from '../ire/controllers/ireController';
import { ireUpsertSchema, ireValidateSchema } from '../ire/schemas';

const router = Router();

// Upsert nécessite au minimum le rôle User
router.post(
  '/upsert',
  authenticate,
  authorize(['Admin', 'User']),
  historyContext,
  validateRequest(ireUpsertSchema),
  IREController.upsert
);

// Validation en lecture seule
router.post(
  '/validate',
  authenticate,
  authorize(['Admin', 'User', 'ReadOnly']),
  validateRequest(ireValidateSchema),
  IREController.validate
);

// Configuration en lecture seule
router.get(
  '/config/:className',
  authenticate,
  authorize(['Admin', 'User', 'ReadOnly']),
  IREController.getConfig
);

// Identifiants en lecture seule
router.get(
  '/identifiers/:ciId',
  authenticate,
  authorize(['Admin', 'User', 'ReadOnly']),
  IREController.getIdentifiers
);

export default router;
```

## 5. Algorithmes de normalisation

### 5.1 Fonctions de normalisation

```typescript
// ire/utils/normalizers.ts

export const normalizers = {
  // Texte général
  trim: (value: string) => value?.trim(),
  lowercase: (value: string) => value?.toLowerCase(),
  uppercase: (value: string) => value?.toUpperCase(),
  lowercase_trim: (value: string) => value?.trim().toLowerCase(),
  uppercase_trim: (value: string) => value?.trim().toUpperCase(),
  
  // Normalisation FQDN
  fqdn_canonical: (value: string) => {
    if (!value) return value;
    return value
      .toLowerCase()
      .trim()
      .replace(/\.$/, ''); // Enlever le point final
  },
  
  // Normalisation UUID
  uuid_standard: (value: string) => {
    if (!value) return value;
    return value
      .toLowerCase()
      .replace(/[^a-f0-9]/g, '')
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  },
  
  // Normalisation MAC
  mac_standard: (value: string) => {
    if (!value) return value;
    return value
      .toUpperCase()
      .replace(/[^A-F0-9]/g, '')
      .replace(/(.{2})/g, '$1:')
      .slice(0, -1);
  },
  
  // Normalisation IP
  ip_canonical: (value: string) => {
    if (!value) return value;
    // Pour IPv4, enlever les zéros initiaux
    if (value.includes('.')) {
      return value.split('.').map(octet => parseInt(octet, 10).toString()).join('.');
    }
    // Pour IPv6, utiliser la forme canonique
    // ... logique IPv6 ...
    return value;
  },
  
  // Normalisation numéros de série
  serial_clean: (value: string) => {
    if (!value) return value;
    return value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  }
};

export function applyNormalizer(value: any, normalizerName: string): any {
  const normalizer = normalizers[normalizerName];
  if (!normalizer) {
    throw new Error(`Unknown normalizer: ${normalizerName}`);
  }
  return normalizer(value);
}
```

### 5.2 Algorithme d'identification

```typescript
// ire/services/IdentityService.ts (extrait)

async identify(
  classConfig: ClassConfig,
  attributes: Record<string, any>
): Promise<IdentityResult> {
  const rules = classConfig.identity_rules.filter(r => r.is_active)
    .sort((a, b) => a.priority - b.priority);

  for (const rule of rules) {
    // Vérifier que tous les attributs requis sont présents
    const missingAttrs = rule.required_attributes.filter(
      attr => !(attr in attributes) || attributes[attr] === null
    );
    
    if (missingAttrs.length > 0) {
      continue; // Passer à la règle suivante
    }

    // Construire la requête de recherche
    const searchCriteria = this.buildSearchCriteria(rule, attributes);
    
    // Rechercher dans la base
    const candidates = await this.searchCI(classConfig.class_id, searchCriteria);
    
    if (candidates.length === 1) {
      return {
        status: 'found',
        ci_id: candidates[0].ci_id,
        matched_rule: rule.rule_name,
        matched_attributes: searchCriteria
      };
    }
    
    if (candidates.length > 1) {
      return {
        status: 'ambiguous',
        matched_rule: rule.rule_name,
        candidates: candidates.map(c => ({
          ci_id: c.ci_id,
          matched_attributes: this.extractMatchedAttributes(c, rule),
          confidence: 'exact'
        }))
      };
    }
  }

  // Aucune règle n'a matché
  return {
    status: 'not_found',
    applicable_rules: rules.map(r => ({
      rule_name: r.rule_name,
      missing_attributes: r.required_attributes.filter(
        attr => !(attr in attributes)
      )
    }))
  };
}

private buildSearchCriteria(
  rule: IdentityRule,
  attributes: Record<string, any>
): Record<string, any> {
  const criteria: Record<string, any> = {};
  
  for (const attrName of rule.required_attributes) {
    let value = attributes[attrName];
    
    // Appliquer le normalizer si configuré
    if (rule.normalizers && rule.normalizers[attrName]) {
      value = applyNormalizer(value, rule.normalizers[attrName]);
    }
    
    criteria[attrName] = value;
  }
  
  // Ajouter le scope si nécessaire
  if (rule.scope_type && attributes[rule.scope_type]) {
    criteria[rule.scope_type] = attributes[rule.scope_type];
  }
  
  return criteria;
}
```

## 6. Gestion des migrations

### 6.1 Migration pour créer les tables IRE

```javascript
// migrations/[timestamp]_add-ire-tables.js

exports.up = async (pgm) => {
  console.log('🚀 Ajout des tables IRE');

  // Table des règles d'identification
  await pgm.createTable({ schema: 'cmdb', name: 'ire_identity_rule' }, {
    rule_id: { type: 'serial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    },
    rule_name: { type: 'text', notNull: true },
    priority: { type: 'integer', notNull: true, default: 100 },
    scope_type: { type: 'text' },
    required_attributes: { type: 'text[]', notNull: true },
    is_active: { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  await pgm.createConstraint(
    { schema: 'cmdb', name: 'ire_identity_rule' },
    'ire_identity_rule_unique',
    'UNIQUE (class_id, rule_name)'
  );

  await pgm.createIndex(
    { schema: 'cmdb', name: 'ire_identity_rule' },
    ['class_id', 'priority']
  );

  // Table des identifiants/alias
  await pgm.createTable({ schema: 'cmdb', name: 'ci_identifier' }, {
    identifier_id: { type: 'bigserial', primaryKey: true },
    ci_id: { 
      type: 'bigint', 
      notNull: true,
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    },
    identifier_type: { type: 'text', notNull: true },
    identifier_value: { type: 'text', notNull: true },
    source: { type: 'text', notNull: true },
    valid_from: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    valid_to: { type: 'timestamptz' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  await pgm.sql(`
    CREATE UNIQUE INDEX idx_ci_identifier_active 
    ON cmdb.ci_identifier(identifier_type, identifier_value) 
    WHERE valid_to IS NULL
  `);

  await pgm.createIndex(
    { schema: 'cmdb', name: 'ci_identifier' },
    ['ci_id']
  );

  // Table de configuration de réconciliation
  await pgm.createTable({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, {
    policy_id: { type: 'serial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    },
    attr_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_attr_def(attr_id)',
      onDelete: 'CASCADE'
    },
    source_priority: { 
      type: 'jsonb', 
      notNull: true, 
      default: '["discovery", "mdm", "csv", "manual"]' 
    },
    update_strategy: { 
      type: 'text', 
      notNull: true, 
      default: 'always',
      check: "update_strategy IN ('always', 'if_null', 'if_changed', 'never')"
    },
    merge_strategy: { 
      type: 'text',
      check: "merge_strategy IN ('replace', 'merge', 'max', 'min', 'latest')"
    },
    trust_window_hours: { type: 'integer' },
    lock_until: { type: 'timestamptz' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  await pgm.createConstraint(
    { schema: 'cmdb', name: 'ire_reconciliation_policy' },
    'ire_reconciliation_policy_unique',
    'UNIQUE (class_id, attr_id)'
  );

  // Table d'audit IRE
  await pgm.createTable({ schema: 'cmdb', name: 'ire_event' }, {
    event_id: { type: 'bigserial', primaryKey: true },
    timestamp: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    source: { type: 'text', notNull: true },
    user_name: { type: 'text' },
    request_id: { type: 'text' },
    class_id: { type: 'integer', notNull: true },
    ci_id: { type: 'bigint' },
    action: { 
      type: 'text', 
      notNull: true,
      check: "action IN ('create', 'update', 'ambiguous', 'noop', 'dry_run')"
    },
    rule_applied: { type: 'text' },
    matched_identifiers: { type: 'jsonb' },
    attribute_diffs: { type: 'jsonb' },
    reconciliation_decisions: { type: 'jsonb' },
    candidates: { type: 'jsonb' },
    error_details: { type: 'jsonb' }
  });

  await pgm.createIndex(
    { schema: 'cmdb', name: 'ire_event' },
    ['timestamp'],
    { method: 'btree', order: 'DESC' }
  );

  await pgm.createIndex(
    { schema: 'cmdb', name: 'ire_event' },
    ['ci_id']
  );

  await pgm.createIndex(
    { schema: 'cmdb', name: 'ire_event' },
    ['action']
  );

  console.log('✅ Tables IRE créées avec succès');
};

exports.down = async (pgm) => {
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_event' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_reconciliation_policy' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_identifier' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_identity_rule' });
};
```

## 7. Tests

### 7.1 Scénarios de test

```typescript
// src/test/ire/ireService.test.ts

describe('IREService', () => {
  let ireService: IREService;
  
  beforeEach(async () => {
    await setupTestDatabase();
    ireService = new IREService();
  });

  describe('Identification', () => {
    it('should identify CI by serial number', async () => {
      // Créer un CI avec serial_number
      const ci = await createTestCI({
        class: 'Server',
        attributes: { serial_number: 'SN123' }
      });

      // Tenter upsert avec le même serial
      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          serial_number: 'SN123',
          cpu_count: 8
        }
      }, testContext);

      expect(result.result).toBe('update');
      expect(result.ci_id).toBe(ci.ci_id);
      expect(result.matched_rule).toBe('by_serial');
    });

    it('should handle ambiguous identification', async () => {
      // Créer deux CI avec le même FQDN
      await createTestCI({
        class: 'Server',
        attributes: { fqdn: 'server.example.com', name: 'SERVER-PROD' }
      });
      await createTestCI({
        class: 'Server',
        attributes: { fqdn: 'server.example.com', name: 'SERVER-TEST' }
      });

      // Tenter upsert avec seulement FQDN
      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: { fqdn: 'server.example.com' }
      }, testContext);

      expect(result.result).toBe('ambiguous');
      expect(result.candidates).toHaveLength(2);
      expect(result.suggestions.add_one_of).toContain('serial_number');
    });

    it('should create new CI when no match found', async () => {
      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          name: 'NEW-SERVER',
          serial_number: 'NEW-SN-123'
        }
      }, testContext);

      expect(result.result).toBe('create');
      expect(result.ci_id).toBeDefined();
      expect(result.identifiers_added).toContainEqual(
        expect.objectContaining({
          identifier_type: 'serial_number',
          identifier_value: 'NEW-SN-123'
        })
      );
    });
  });

  describe('Reconciliation', () => {
    it('should respect source priority', async () => {
      // Créer CI avec attributs de source manuelle
      const ci = await createTestCI({
        class: 'Server',
        attributes: {
          serial_number: 'SN456',
          owner: 'john.doe',
          cpu_count: 4
        }
      });

      // Upsert depuis discovery (priorité plus haute)
      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          serial_number: 'SN456',
          owner: 'jane.doe', // Ne devrait pas changer (never strategy)
          cpu_count: 8 // Devrait changer
        }
      }, testContext);

      expect(result.applied.cpu_count.decision).toBe('accepted');
      expect(result.applied.owner.decision).toBe('rejected');
      expect(result.applied.owner.reason).toContain('never update strategy');
    });

    it('should merge array attributes', async () => {
      const ci = await createTestCI({
        class: 'Server',
        attributes: {
          serial_number: 'SN789',
          tags: ['production', 'web']
        }
      });

      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          serial_number: 'SN789',
          tags: ['database', 'web']
        }
      }, testContext);

      expect(result.applied.tags.new_value).toEqual(
        expect.arrayContaining(['production', 'web', 'database'])
      );
    });
  });

  describe('Alias Management', () => {
    it('should track identifier changes', async () => {
      // Créer CI avec FQDN initial
      const ci = await createTestCI({
        class: 'Server',
        attributes: {
          serial_number: 'SN999',
          fqdn: 'old.example.com'
        }
      });

      // Changer le FQDN
      await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          serial_number: 'SN999',
          fqdn: 'new.example.com'
        }
      }, testContext);

      // Vérifier les identifiants
      const identifiers = await ireService.getIdentifiers(ci.ci_id);
      
      const oldFqdn = identifiers.find(
        i => i.identifier_value === 'old.example.com'
      );
      const newFqdn = identifiers.find(
        i => i.identifier_value === 'new.example.com'
      );

      expect(oldFqdn.valid_to).toBeDefined();
      expect(newFqdn.valid_to).toBeNull();
    });

    it('should match CI using old identifier', async () => {
      // Créer CI et changer son FQDN
      const ci = await createTestCI({
        class: 'Server',
        attributes: {
          serial_number: 'SN888',
          fqdn: 'original.example.com'
        }
      });

      await ireService.upsert({
        class: 'Server',
        source: 'manual',
        attributes: {
          serial_number: 'SN888',
          fqdn: 'changed.example.com'
        }
      }, testContext);

      // Tenter de matcher avec l'ancien FQDN
      const result = await ireService.upsert({
        class: 'Server',
        source: 'csv',
        attributes: {
          fqdn: 'original.example.com',
          cpu_count: 16
        }
      }, testContext);

      expect(result.result).toBe('update');
      expect(result.ci_id).toBe(ci.ci_id);
    });
  });

  describe('Dry Run', () => {
    it('should simulate without changes', async () => {
      const ci = await createTestCI({
        class: 'Server',
        attributes: {
          serial_number: 'SN777',
          cpu_count: 2
        }
      });

      const result = await ireService.upsert({
        class: 'Server',
        source: 'discovery',
        attributes: {
          serial_number: 'SN777',
          cpu_count: 4
        },
        options: { dryRun: true }
      }, testContext);

      expect(result.result).toBe('update');
      expect(result.applied.cpu_count.old_value).toBe(2);
      expect(result.applied.cpu_count.new_value).toBe(4);

      // Vérifier que la valeur n'a pas changé
      const unchanged = await CIService.getById(ci.ci_id);
      expect(unchanged.attributes.cpu_count).toBe(2);
    });
  });

  describe('Performance', () => {
    it('should handle bulk upserts efficiently', async () => {
      const start = Date.now();
      const promises = [];

      for (let i = 0; i < 100; i++) {
        promises.push(
          ireService.upsert({
            class: 'Server',
            source: 'discovery',
            attributes: {
              serial_number: `PERF-SN-${i}`,
              name: `server-${i}`,
              cpu_count: Math.floor(Math.random() * 32) + 1
            }
          }, testContext)
        );
      }

      await Promise.all(promises);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(5000); // < 50ms par upsert
    });
  });
});
```

## 8. Configuration et déploiement

### 8.1 Variables d'environnement

```bash
# .env
# Configuration IRE
IRE_ENABLED=true
IRE_CONFIG_PATH=./config/ire-rules.yaml
IRE_DEFAULT_SOURCE_PRIORITY=discovery,mdm,csv,manual
IRE_CACHE_TTL=300
IRE_MAX_CANDIDATES=10
IRE_ENABLE_ALIAS_TRACKING=true
IRE_AUDIT_RETENTION_DAYS=90
```

### 8.2 Configuration initiale des règles

```typescript
// scripts/setup-ire-rules.ts

async function setupDefaultRules() {
  const pool = getDb();
  
  // Règles pour la classe Server
  await pool.query(`
    INSERT INTO cmdb.ire_identity_rule 
    (class_id, rule_name, priority, required_attributes, is_active)
    VALUES
    ((SELECT class_id FROM cmdb.ci_class WHERE name = 'Server'),
     'by_serial', 10, ARRAY['serial_number'], true),
    ((SELECT class_id FROM cmdb.ci_class WHERE name = 'Server'),
     'by_uuid', 20, ARRAY['system_uuid'], true),
    ((SELECT class_id FROM cmdb.ci_class WHERE name = 'Server'),
     'by_fqdn', 30, ARRAY['fqdn'], true),
    ((SELECT class_id FROM cmdb.ci_class WHERE name = 'Server'),
     'by_name_site', 40, ARRAY['name', 'site_id'], true)
  `);

  // Politiques de réconciliation par défaut
  await pool.query(`
    INSERT INTO cmdb.ire_reconciliation_policy
    (class_id, attr_id, update_strategy, source_priority)
    SELECT 
      c.class_id,
      a.attr_id,
      CASE 
        WHEN a.name = 'owner' THEN 'never'
        WHEN a.name IN ('serial_number', 'system_uuid') THEN 'if_null'
        ELSE 'always'
      END,
      '["discovery", "mdm", "csv", "manual"]'::jsonb
    FROM cmdb.ci_class c
    JOIN cmdb.ci_attr_def a ON c.class_id = a.class_id
    WHERE c.name = 'Server'
  `);

  console.log('✅ Règles IRE par défaut configurées');
}
```

## 9. Monitoring et métriques

### 9.1 Métriques Prometheus

```typescript
// ire/metrics.ts

import { Counter, Histogram, Gauge } from 'prom-client';

export const ireMetrics = {
  upsertTotal: new Counter({
    name: 'ire_upsert_total',
    help: 'Total number of IRE upsert operations',
    labelNames: ['class', 'source', 'result']
  }),

  upsertDuration: new Histogram({
    name: 'ire_upsert_duration_seconds',
    help: 'Duration of IRE upsert operations',
    labelNames: ['class', 'source'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
  }),

  ambiguousMatches: new Counter({
    name: 'ire_ambiguous_matches_total',
    help: 'Total number of ambiguous matches',
    labelNames: ['class', 'rule']
  }),

  reconciliationConflicts: new Counter({
    name: 'ire_reconciliation_conflicts_total',
    help: 'Total number of reconciliation conflicts',
    labelNames: ['class', 'attribute', 'decision']
  }),

  identifierChanges: new Counter({
    name: 'ire_identifier_changes_total',
    help: 'Total number of identifier changes',
    labelNames: ['class', 'identifier_type']
  }),

  activeIdentifiers: new Gauge({
    name: 'ire_active_identifiers',
    help: 'Number of active identifiers',
    labelNames: ['identifier_type']
  })
};
```

### 9.2 Dashboard de monitoring

```yaml
# grafana/dashboards/ire-dashboard.json
{
  "dashboard": {
    "title": "IRE - Identification & Reconciliation Engine",
    "panels": [
      {
        "title": "Upsert Operations",
        "targets": [
          {
            "expr": "rate(ire_upsert_total[5m])",
            "legendFormat": "{{result}}"
          }
        ]
      },
      {
        "title": "Ambiguous Matches",
        "targets": [
          {
            "expr": "sum(rate(ire_ambiguous_matches_total[5m])) by (class)"
          }
        ]
      },
      {
        "title": "Reconciliation Conflicts",
        "targets": [
          {
            "expr": "sum(rate(ire_reconciliation_conflicts_total[5m])) by (attribute, decision)"
          }
        ]
      },
      {
        "title": "Upsert Performance (p95)",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(ire_upsert_duration_seconds_bucket[5m]))"
          }
        ]
      }
    ]
  }
}
```

## 10. Roadmap et évolutions futures

### Phase 1 (MVP) - 3 mois
- ✅ Identification déterministe
- ✅ Réconciliation basique
- ✅ Gestion des alias
- ✅ API REST
- ✅ Audit et monitoring

### Phase 2 - 6 mois
- Matching probabiliste avec score de confiance
- Interface graphique de gestion des règles
- Merge assisté de doublons
- Import/export de configuration
- Webhook pour notifications d'ambiguïtés

### Phase 3 - 9 mois
- Machine learning pour détection de patterns
- Réconciliation cross-classe
- Graphes de relations pour améliorer l'identification
- API GraphQL
- Plugins de normalisation personnalisés

### Phase 4 - 12 mois
- Intégration avec scanners de découverte
- Réconciliation temps réel avec streaming
- Cache distribué pour performances
- Multi-tenancy complet
- SDK client (Python, Go, Java)

## 11. Conclusion

Cette spécification définit un système IRE complet et évolutif pour CMDB2, permettant :

1. **L'identification robuste** des CI sans connaître leur ID
2. **La réconciliation intelligente** multi-sources
3. **La traçabilité complète** via l'historisation
4. **L'extensibilité** via configuration déclarative
5. **La performance** avec indexation optimisée

Le système s'intègre parfaitement dans l'architecture existante de CMDB2 tout en ajoutant des capacités essentielles pour une CMDB moderne.

### Points clés d'implémentation

1. **Réutilisation maximale** : Le code existant (CIService, HistoryService, auth) est réutilisé
2. **Migration progressive** : Les tables IRE sont ajoutées sans modifier l'existant
3. **Configuration flexible** : YAML/JSON pour les règles, permettant des modifications sans code
4. **Performance** : Index optimisés et normalisation en cache
5. **Observabilité** : Métriques et audit intégrés dès le début

Cette approche permet un déploiement progressif avec un risque minimal sur le système existant.