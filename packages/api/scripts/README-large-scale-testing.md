# Tests de Performance à Grande Échelle - CMDB

Ce dossier contient les scripts pour générer et valider des données à grande échelle afin de tester les performances du CMDB avec ~10 000 Configuration Items.

## Scripts Disponibles

### 1. `populate-large-scale-data.js`

Génère une infrastructure complète simulant une PME "TechCorp Solutions" de 500 employés.

**Architecture simulée :**
- 6 sites géographiques (siège + 5 succursales)
- ~150 serveurs physiques (ESXi/Hyper-V/bare-metal)
- ~800 machines virtuelles
- ~5000 services applicatifs
- ~2000 instances de bases de données
- ~500 équipements réseau
- ~600 personnes et groupes
- ~900 services métier et contrats
- **Plus de 15 000 relations** inter-CI

**Utilisation :**
```bash
# Recommandé - Paramètres optimisés pour éviter les timeouts BD
npm run data:populate:large

# Mode sécurisé - Plus lent mais plus stable
npm run data:populate:large:fast

# Test rapide avec petit échantillon
npm run test:small

# Configuration manuelle
SKIP_JWT=true BATCH_SIZE=5 BATCH_DELAY=2000 node scripts/populate-large-scale-data.js
```

**Fonctionnalités :**
- ✅ **Traitement séquentiel** pour éviter la surcharge BD
- ✅ **Gestion des doublons** avec noms uniques horodatés
- ✅ **Chargement des CIs existants** pour éviter les conflits
- ✅ **Délais configurables** entre lots (BATCH_DELAY)
- ✅ Noms et attributs réalistes
- ✅ Relations intelligentes basées sur l'architecture
- ✅ Statistiques détaillées et métriques de performance
- ✅ Gestion d'erreurs robuste avec retry

### 2. `validate-large-scale-data.js`

Valide l'intégrité des données générées et effectue des tests de performance complets.

**Tests d'intégrité :**
- Comptage total des CIs et relations
- Répartition par classe et type de relation
- Détection des CIs orphelins
- Validation de la cohérence des données

**Tests de performance :**
- Recherches basiques et avancées
- Relations directes et transitives
- Requêtes avec pagination
- Tests de charge (requêtes parallèles)
- Historisation des changements

**Utilisation :**
```bash
# Validation complète
SKIP_JWT=true node scripts/validate-large-scale-data.js

# Avec authentification JWT
JWT_TOKEN="your-jwt-token" node scripts/validate-large-scale-data.js
```

**Fonctionnalités :**
- ✅ 12+ tests de performance automatisés
- ✅ Mesure précise des temps de réponse
- ✅ Détection des requêtes lentes (>5s)
- ✅ Rapport JSON exportable
- ✅ Recommandations d'optimisation

## Utilisation Recommandée

### 1. Préparation de l'Environnement

```bash
# Démarrer la base de données
npm run docker:up

# Démarrer l'API en mode développement (recommandé pour les tests de charge)
npm run dev:no-rate-limit

# Ou démarrer l'API normale
npm run dev
```

### 2. Tests Recommandés

```bash
# Test rapide avec petit échantillon (recommandé pour débuter)
npm run test:small

# Test complet de performance - Mode sécurisé (recommandé)
npm run perf:test:safe

# Test complet de performance - Mode standard
npm run perf:test

# Ou séparément :
npm run data:populate:large        # Génère ~10k CIs (standard)
npm run data:populate:large:fast   # Génère ~10k CIs (sécurisé)
npm run data:validate:large        # Valide et teste performances
```

**Temps estimé :**
- Test rapide : 1-2 minutes
- Mode sécurisé : 15-30 minutes
- Mode standard : 10-20 minutes

### 3. Validation des Résultats

```bash
# Tests de performance et intégrité
npm run data:validate:large
```

**Temps estimé :** 2-5 minutes.

### 4. Nettoyage (optionnel)

```bash
# Reset complet de la base de données
./reset-db.sh
```

## Configuration Avancée

### Variables d'Environnement

```bash
# URL de l'API (défaut: http://localhost:3000/api)
API_URL="http://your-api-server:3000/api"

# Authentification JWT (défaut: false)
SKIP_JWT=true

# Rate-limiting (défaut: activé)
SKIP_RATE_LIMIT=true

# Token JWT si authentification activée
JWT_TOKEN="eyJhbGciOiJSUzI1NiIs..."
```

### Rate-Limiting et Tests de Performance

**Important :** Pour les tests de performance avec beaucoup de requêtes, utilisez :

```bash
# Démarrer le serveur sans rate-limiting
npm run dev:no-rate-limit
```

**Pourquoi ?**
- Les tests génèrent beaucoup de requêtes rapidement
- Le rate-limiting normal (1000 req/15min) bloque les tests de charge
- `SKIP_RATE_LIMIT=true` désactive complètement la limitation
- Tous les scripts de test utilisent déjà cette variable automatiquement

### Personnalisation des Scripts

**Dans `populate-large-scale-data.js` :**

```javascript
// Configuration des quantités
const CONFIG = {
  sites: 6,              // Nombre de sites
  serversPerSite: 25,    // Serveurs par site
  vmsPerServer: 5.3,     // Ratio VMs/serveur
  servicesPerVm: 6.25,   // Ratio services/VM
  // ...
};

// Taille des lots (performance)
const BATCH_SIZE = 50;   // Éléments traités en parallèle
```

## Métriques de Performance Attendues

### Système de Référence
- **Matériel :** CPU moderne, 16GB RAM, SSD
- **Base de données :** PostgreSQL 15+ local
- **API :** Node.js avec optimisations de production

### Performances Cibles
- **Création CI :** < 100ms par élément
- **Création relation :** < 50ms par élément
- **Recherche basique :** < 500ms pour 100 CIs
- **Relations transitives (depth=2) :** < 2s
- **Relations transitives (depth=4) :** < 10s

### Seuils d'Alerte
- ⚠️ Temps de réponse moyen > 1s
- ⚠️ Requête individuelle > 5s
- ⚠️ Plus de 10% de CIs orphelins

## Cas d'Utilisation

### 1. Tests de Charge
Utilisez ces scripts pour valider que votre CMDB peut gérer une charge réaliste d'une PME.

### 2. Benchmarking
Comparez les performances avant/après modifications du code ou de la base de données.

### 3. Validation de Déploiement
Vérifiez qu'un nouveau déploiement fonctionne correctement avec des données volumineuses.

### 4. Tests de Régression
Automatisez ces scripts dans votre CI/CD pour détecter les régressions de performance.

## Structure des Données Générées

### Hiérarchie Réaliste
```
TechCorp Solutions (Organisation)
├── Sites (6)
│   ├── Serveurs physiques (~25 par site)
│   │   ├── VMs (~5 par serveur)
│   │   │   ├── Services applicatifs (~6 par VM)
│   │   │   └── Bases de données
│   │   └── Équipements réseau
│   └── Personnel & Groupes
└── Services métier
```

### Relations Principales
- **HostedOn :** Infrastructure → Sites
- **RunsOn_VM :** VMs → Serveurs physiques
- **RunsOn :** Services → VMs/Serveurs
- **Uses :** Services → Bases de données
- **DependsOn :** Dépendances fonctionnelles
- **MaintainedBy :** Maintenance → Équipes IT
- **ProvidedBy :** Services métier → Services techniques

## Dépannage

### Erreurs Courantes

**1. Timeout API**
```bash
# Augmenter le timeout
export API_TIMEOUT=60000
```

**2. Mémoire insuffisante**
```bash
# Réduire la taille des lots
# Dans le script: BATCH_SIZE = 25
```

**3. Base de données surchargée**
```bash
# Vérifier les connexions
docker exec cmdb-postgres psql -U postgres -c "SELECT * FROM pg_stat_activity;"
```

### Monitoring en Temps Réel

```bash
# Surveiller les logs de l'API
npm run dev | grep -E "(POST|GET|PUT|DELETE)"

# Surveiller PostgreSQL
docker logs cmdb-postgres -f
```

## Intégration CI/CD

### GitHub Actions Example
```yaml
name: Performance Tests
on: [push, pull_request]

jobs:
  large-scale-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm ci
      - name: Start services
        run: |
          npm run docker:up
          npm run dev &
          sleep 30
      - name: Generate large-scale data
        run: SKIP_JWT=true timeout 900s node scripts/populate-large-scale-data.js
      - name: Validate performance
        run: SKIP_JWT=true node scripts/validate-large-scale-data.js
      - name: Upload performance report
        uses: actions/upload-artifact@v3
        with:
          name: performance-report
          path: validation-report-*.json
```

## Contribution

Pour améliorer ces scripts :

1. **Nouveaux générateurs :** Ajoutez des types de CI ou relations
2. **Tests de performance :** Créez de nouveaux benchmarks
3. **Optimisations :** Améliorez l'efficacité des algorithmes
4. **Monitoring :** Ajoutez des métriques système (CPU, mémoire)

Les contributions sont les bienvenues via pull requests avec tests appropriés.