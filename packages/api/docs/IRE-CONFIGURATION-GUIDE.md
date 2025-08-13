# Guide de Configuration IRE (Identification & Reconciliation Engine)

## Vue d'ensemble

Le système de configuration IRE permet de définir les règles d'identification et les politiques de réconciliation via des fichiers YAML/JSON. Cette approche offre une gestion centralisée, versionnée et facilement auditable de la logique métier.

## Architecture du système de configuration

### Composants principaux

- **ConfigurationService** : Service central de gestion des configurations
- **Configuration YAML** : Fichiers de définition des règles et politiques
- **Cache intelligent** : Système de mise en cache avec TTL configurable
- **Validation** : Validation complète des configurations avant chargement
- **Scripts de setup** : Outils pour initialiser et gérer les configurations

## Structure du fichier de configuration

### Format général

```yaml
version: "1.0"  # Version du format de configuration

global_config:
  # Configuration globale du système IRE
  
classes:
  ClassName:
    identity_rules:
      # Règles d'identification pour cette classe
    reconciliation_policies:
      # Politiques de réconciliation pour cette classe
```

### Configuration globale

```yaml
global_config:
  enabled: true
  
  identification:
    enabled: true
    default_scope: "global"        # global|environment|site
    max_ambiguous_results: 5       # Nombre max de candidats ambigus
    timeout_ms: 5000              # Timeout pour identification
    
  reconciliation:
    enabled: true
    default_source_priority: 100   # Priorité par défaut des sources
    conflict_behavior: "warn"      # warn|error|ignore
    timeout_ms: 10000             # Timeout pour réconciliation
    
  performance:
    cache_enabled: true
    cache_ttl_seconds: 300        # TTL du cache (5 minutes)
    batch_size: 100               # Taille des lots de traitement
    max_parallel_operations: 10   # Opérations parallèles max
    
  monitoring:
    metrics_enabled: true
    detailed_logging: false
    performance_tracking: true
```

### Règles d'identification

```yaml
classes:
  Server:
    identity_rules:
      - name: "Server-Serial"
        priority: 1                # Priorité (1 = plus élevée)
        attributes: ["serial_number"]  # Attributs utilisés
        normalizers:               # Normalisation des données
          serial_number:
            type: "serial"
            options:
              case: "upper"
              trim: true
        scope: "global"           # global|environment|site
        description: "Identification par numéro de série"
        
      - name: "Server-FQDN"
        priority: 2
        attributes: ["fqdn"]
        normalizers:
          fqdn:
            type: "fqdn"
            options:
              case: "lower"
              trim: true
        scope: "global"
        description: "Identification par FQDN"
```

### Politiques de réconciliation

```yaml
classes:
  Server:
    reconciliation_policies:
      - attribute: "serial_number"
        strategy: "never"         # never|always|if_null|if_changed|if_higher
        description: "Le serial ne doit jamais changer"
        
      - attribute: "hostname"
        strategy: "if_changed"
        source_priorities:        # Priorités par source de données
          "monitoring": 90
          "asset_management": 95
          "manual": 100
        description: "Hostname mis à jour si changé"
        
      - attribute: "tags"
        strategy: "merge_array"
        merge_config:
          unique: true            # Supprime les doublons
          max_items: 20          # Limite le nombre d'items
        description: "Fusion des tags de toutes les sources"
```

## Types de normalizers disponibles

### Normalizer text
```yaml
normalizers:
  attribute_name:
    type: "text"
    options:
      case: "lower"              # lower|upper|preserve
      trim: true                 # Supprime espaces début/fin
      removeSpecialChars: false  # Supprime caractères spéciaux
```

### Normalizer serial
```yaml
normalizers:
  serial_number:
    type: "serial"
    options:
      case: "upper"
      trim: true
      format: "standard"         # standard|alphanumeric
```

### Normalizer FQDN
```yaml
normalizers:
  fqdn:
    type: "fqdn"
    options:
      case: "lower"
      trim: true
      validate: true             # Valide le format FQDN
```

### Normalizer MAC
```yaml
normalizers:
  mac_address:
    type: "mac"
    options:
      format: "colon"            # colon|dash|none
      case: "lower"
      validate: true
```

### Normalizer IP
```yaml
normalizers:
  ip_address:
    type: "ip"
    options:
      format: "standard"         # standard|compact
      validate: true             # Valide IPv4/IPv6
```

### Normalizer UUID
```yaml
normalizers:
  uuid:
    type: "uuid"
    options:
      case: "lower"
      format: "standard"         # standard|compact
      validate: true
```

## Stratégies de réconciliation

### never
L'attribut n'est jamais mis à jour automatiquement.
```yaml
- attribute: "serial_number"
  strategy: "never"
```

### always
L'attribut est toujours mis à jour avec la valeur de la source prioritaire.
```yaml
- attribute: "ip_address"
  strategy: "always"
  source_priorities:
    "monitoring": 90
    "manual": 100
```

### if_null
L'attribut n'est mis à jour que s'il est actuellement null/vide.
```yaml
- attribute: "environment"
  strategy: "if_null"
  source_priorities:
    "cmdb": 95
    "manual": 100
```

### if_changed
L'attribut n'est mis à jour que si la nouvelle valeur est différente.
```yaml
- attribute: "hostname"
  strategy: "if_changed"
  source_priorities:
    "dns": 85
    "manual": 100
```

### if_higher
Pour les valeurs numériques, l'attribut n'est mis à jour que si la nouvelle valeur est supérieure.
```yaml
- attribute: "cpu_cores"
  strategy: "if_higher"
  source_priorities:
    "hardware_scan": 90
    "manual": 100
```

### merge_array
Pour les attributs de type array, fusion intelligente des valeurs.
```yaml
- attribute: "tags"
  strategy: "merge_array"
  merge_config:
    unique: true                 # Supprime les doublons
    max_items: 50               # Limite le nombre d'éléments
    sort: true                  # Trie les éléments
```

## Scopes d'identification

### global
Recherche dans toute la base de données sans restriction.
```yaml
scope: "global"
```

### environment
Recherche limitée à l'environnement spécifique (dev, test, prod, etc.).
```yaml
scope: "environment"
# La valeur de l'environnement sera automatiquement déterminée
```

### site
Recherche limitée au site spécifique.
```yaml
scope: "site"
# La valeur du site sera automatiquement déterminée
```

## Utilisation des scripts

### Chargement de la configuration par défaut
```bash
# Chargement standard
npm run ire:setup

# Validation seule (sans chargement)
npm run ire:setup:validate

# Mode dry-run (simulation)
npm run ire:setup:dry-run

# Avec options avancées
npm run ire:setup -- --backup --merge

# Chargement pour classes spécifiques
npm run ire:setup -- --classes 1,2,3
```

### Options de ligne de commande

| Option | Description |
|--------|-------------|
| `--dry-run` | Simule le chargement sans appliquer les changements |
| `--validate-only` | Valide uniquement la configuration |
| `--merge` | Fusionne avec la configuration existante |
| `--backup` | Sauvegarde la configuration actuelle avant chargement |
| `--classes <ids>` | Charge seulement les classes spécifiées |

## API de configuration

### ConfigurationService

```typescript
import { ConfigurationService } from '../ire/services/ConfigurationService';

const configService = new ConfigurationService(db);

// Chargement depuis fichier
const result = await configService.loadConfigFromFile(
  '/path/to/config.yaml',
  {
    validate: true,
    merge_with_existing: false,
    backup_existing: true,
    dry_run: false
  }
);

// Récupération de la configuration d'une classe
const classConfig = await configService.getClassConfig(classId);

// Récupération des règles actives
const activeRules = await configService.getActiveRules(classId);

// Validation de configuration
const validation = await configService.validateConfig(configObject);

// Statistiques
const stats = await configService.getConfigStats();
```

### Configuration du cache

```typescript
// Activation du cache avec TTL de 300 secondes
configService.configureCaching(true, 300);

// Désactivation du cache
configService.configureCaching(false);

// Invalidation manuelle du cache
configService.invalidateCache();
```

## Exemples de configuration

### Configuration complète pour Server
```yaml
version: "1.0"

global_config:
  enabled: true
  identification:
    enabled: true
    default_scope: "global"
    max_ambiguous_results: 5
    timeout_ms: 5000
  reconciliation:
    enabled: true
    default_source_priority: 100
    conflict_behavior: "warn"
    timeout_ms: 10000

classes:
  Server:
    identity_rules:
      - name: "Server-Serial-Primary"
        priority: 1
        attributes: ["serial_number"]
        normalizers:
          serial_number:
            type: "serial"
            options:
              case: "upper"
              trim: true
        scope: "global"
        description: "Identification primaire par numéro de série"
        
      - name: "Server-FQDN-Secondary"
        priority: 2
        attributes: ["fqdn"]
        normalizers:
          fqdn:
            type: "fqdn"
            options:
              case: "lower"
              trim: true
        scope: "global"
        description: "Identification secondaire par FQDN"
        
      - name: "Server-Hostname-Environment"
        priority: 3
        attributes: ["hostname", "environment"]
        normalizers:
          hostname:
            type: "text"
            options:
              case: "lower"
              trim: true
          environment:
            type: "text"
            options:
              case: "lower"
              trim: true
        scope: "environment"
        description: "Identification par hostname dans environnement"
        
    reconciliation_policies:
      - attribute: "serial_number"
        strategy: "never"
        description: "Le numéro de série ne change jamais"
        
      - attribute: "hostname"
        strategy: "if_changed"
        source_priorities:
          "monitoring": 90
          "dns": 85
          "asset_management": 95
          "manual": 100
        description: "Hostname mis à jour si changé, priorité au manuel"
        
      - attribute: "ip_address"
        strategy: "always"
        source_priorities:
          "dhcp": 70
          "network_scan": 85
          "monitoring": 90
          "manual": 100
        description: "IP toujours mise à jour avec priorité monitoring"
        
      - attribute: "tags"
        strategy: "merge_array"
        merge_config:
          unique: true
          max_items: 20
          sort: true
        description: "Fusion des tags de toutes sources"
```

## Validation et erreurs

### Types d'erreurs de validation

- **missing_required** : Champ obligatoire manquant
- **invalid_value** : Valeur invalide pour un champ
- **conflict** : Conflit dans la configuration
- **reference_error** : Référence invalide (classe inexistante, etc.)

### Types d'avertissements

- **deprecated** : Utilisation d'une fonctionnalité dépréciée
- **performance** : Configuration pouvant impacter les performances
- **best_practice** : Recommandation de bonne pratique

### Exemple de résultat de validation

```json
{
  "valid": false,
  "errors": [
    {
      "type": "missing_required",
      "path": "classes.Server.identity_rules[0].name",
      "message": "Rule name is required"
    }
  ],
  "warnings": [
    {
      "type": "best_practice",
      "path": "classes.Server.identity_rules",
      "message": "Consider using unique priorities for predictable ordering",
      "recommendation": "Assign different priority values to each rule"
    }
  ]
}
```

## Migration et sauvegarde

### Sauvegarde automatique
```bash
# Sauvegarde avant chargement
npm run ire:setup -- --backup
```

### Migration entre versions
```yaml
# Utiliser le champ version pour tracker les formats
version: "1.0"  # Version actuelle du format

# Futures versions pourront avoir des migrations automatiques
version: "1.1"  # Nouvelle version avec nouveaux champs
```

## Monitoring et performance

### Métriques de configuration
- Nombre de classes configurées
- Nombre de règles actives/inactives
- Temps de chargement de configuration
- Utilisation du cache (hit rate)
- Erreurs de validation

### Optimisation des performances
- Utiliser le cache pour les accès fréquents
- Configurer des TTL appropriés selon l'usage
- Limiter le nombre de règles par classe
- Optimiser l'ordre des priorités

### Exemple de monitoring

```typescript
// Récupération des statistiques
const stats = await configService.getConfigStats();

console.log(`Classes configurées: ${stats.total_classes}`);
console.log(`Règles actives: ${stats.active_rules}`);
console.log(`Classes sans règles: ${stats.classes_without_rules.join(', ')}`);

// Monitoring des performances
const start = Date.now();
const config = await configService.getClassConfig(1);
const loadTime = Date.now() - start;

if (loadTime > 100) {
  console.warn(`Configuration load time: ${loadTime}ms (> 100ms threshold)`);
}
```

## Bonnes pratiques

### Organisation des règles
1. **Ordre de priorité** : Règles les plus fiables en premier (priorité 1)
2. **Attributs uniques** : Privilégier les identifiants uniques (serial, UUID)
3. **Fallback approprié** : Prévoir des règles de secours
4. **Scopes pertinents** : Utiliser les scopes pour éviter les faux positifs

### Gestion des priorités
```yaml
# ✅ Bon : priorités distinctes et logiques
identity_rules:
  - name: "Primary-Serial"
    priority: 1        # Plus haute priorité
  - name: "Secondary-FQDN"
    priority: 2        # Priorité moyenne
  - name: "Fallback-Hostname"
    priority: 3        # Priorité la plus basse

# ❌ Éviter : priorités identiques
identity_rules:
  - name: "Rule1"
    priority: 1
  - name: "Rule2"
    priority: 1        # Ordre imprévisible
```

### Configuration des normalizers
```yaml
# ✅ Bon : normalisation cohérente
normalizers:
  serial_number:
    type: "serial"
    options:
      case: "upper"    # Cohérent pour tous les serials
      trim: true

# ❌ Éviter : normalisation incohérente
normalizers:
  serial_number:
    type: "text"       # Moins spécialisé que "serial"
    options:
      case: "lower"    # Incohérent avec conventions
```

### Politiques de réconciliation
```yaml
# ✅ Bon : stratégies appropriées par type d'attribut
reconciliation_policies:
  - attribute: "serial_number"
    strategy: "never"              # Identifiants permanents
  - attribute: "ip_address"
    strategy: "always"             # Données volatiles
  - attribute: "environment"
    strategy: "if_null"            # Données de référence
  - attribute: "tags"
    strategy: "merge_array"        # Données cumulatives
```

## Dépannage

### Problèmes courants

**Configuration non chargée**
```bash
# Vérifier la validation
npm run ire:setup:validate

# Mode dry-run pour tester
npm run ire:setup:dry-run
```

**Règles non appliquées**
```typescript
// Vérifier le cache
configService.invalidateCache();
const rules = await configService.getActiveRules(classId);
```

**Performances dégradées**
```typescript
// Optimiser le cache
configService.configureCaching(true, 600); // TTL plus long

// Vérifier les statistiques
const stats = await configService.getConfigStats();
```

### Debug et logs

```typescript
// Activer les logs détaillés en développement
global_config:
  monitoring:
    detailed_logging: true
    performance_tracking: true
```

## Référence complète

### Types TypeScript

Voir les types détaillés dans :
- `src/ire/types/config.ts` - Types de configuration
- `src/ire/types/identity.ts` - Types d'identification
- `src/ire/types/reconciliation.ts` - Types de réconciliation

### API complète

Voir la documentation API du `ConfigurationService` dans :
- `src/ire/services/ConfigurationService.ts`

### Tests

Les tests complets sont disponibles dans :
- `src/test/ire/services/ConfigurationService.test.ts`