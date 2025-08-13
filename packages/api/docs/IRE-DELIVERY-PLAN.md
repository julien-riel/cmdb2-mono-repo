# Plan de livraison IRE (Identification & Reconciliation Engine)

## Vue d'ensemble

**Durée totale estimée** : 16 semaines (4 mois)  
**Équipe suggérée** : 2-3 développeurs full-stack  
**Méthodologie** : Agile/Scrum avec sprints de 2 semaines  

## Calendrier global

| Phase | Sprints | Durée | Objectif principal |
|-------|---------|-------|-------------------|
| **Phase 1 - Fondations** | Sprint 1-2 | 4 semaines | Infrastructure de base et modèle de données |
| **Phase 2 - Identification** | Sprint 3-4 | 4 semaines | Moteur d'identification et règles |
| **Phase 3 - Réconciliation** | Sprint 5-6 | 4 semaines | Moteur de réconciliation et politiques |
| **Phase 4 - Production** | Sprint 7-8 | 4 semaines | Interface, monitoring et optimisation |

---

## Sprint 1 : Infrastructure de base (Semaines 1-2)

### Objectifs
Mettre en place l'infrastructure de base et le modèle de données IRE.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-001 | En tant que développeur, je veux créer les tables IRE pour stocker les règles et identifiants | 8 | P0 |
| IRE-002 | En tant que développeur, je veux créer la structure de base du module IRE avec les types TypeScript | 5 | P0 |
| IRE-003 | En tant que développeur, je veux implémenter les fonctions de normalisation de base | 5 | P0 |
| IRE-004 | En tant que développeur, je veux créer les modèles d'accès aux données IRE | 3 | P0 |

### Tâches techniques

```markdown
- [ ] Créer la migration pour les tables IRE
  - [ ] Table ire_identity_rule
  - [ ] Table ci_identifier
  - [ ] Table ire_reconciliation_policy
  - [ ] Table ire_event
  - [ ] Index et contraintes

- [ ] Créer la structure du module IRE
  - [ ] Dossier /src/ire avec sous-dossiers
  - [ ] Types TypeScript (identity.ts, reconciliation.ts, config.ts)
  - [ ] Interfaces de base

- [ ] Implémenter les normalizers
  - [ ] Normalisation texte (trim, case)
  - [ ] Normalisation FQDN
  - [ ] Normalisation UUID
  - [ ] Normalisation MAC
  - [ ] Tests unitaires

- [ ] Créer les modèles de base
  - [ ] IREConfigModel
  - [ ] IdentifierModel
  - [ ] IREEventModel
```

### Critères d'acceptation
- ✅ Les migrations s'exécutent sans erreur
- ✅ Les tables sont créées avec tous les index
- ✅ Les types TypeScript compilent sans erreur
- ✅ Les normalizers ont une couverture de test > 90%
- ✅ La structure du module suit les conventions du projet

### Livrables
- Migration SQL complète
- Structure de base du module IRE
- Normalizers avec tests
- Documentation technique de base

---

## Sprint 2 : Configuration et chargement des règles (Semaines 3-4)

### Objectifs
Implémenter le système de configuration et le chargement des règles d'identification.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-005 | En tant qu'admin, je veux configurer les règles d'identification via YAML/JSON | 8 | P0 |
| IRE-006 | En tant que système, je veux charger et valider les règles au démarrage | 5 | P0 |
| IRE-007 | En tant qu'admin, je veux pouvoir activer/désactiver des règles | 3 | P1 |
| IRE-008 | En tant que développeur, je veux un script de setup des règles par défaut | 3 | P1 |

### Tâches techniques

```markdown
- [ ] Parser de configuration YAML
  - [ ] Lecture du fichier de configuration
  - [ ] Validation du schéma
  - [ ] Conversion en objets TypeScript

- [ ] Service de configuration
  - [ ] ConfigurationService
  - [ ] Cache des règles en mémoire
  - [ ] Rechargement à chaud (optionnel)

- [ ] Script de setup initial
  - [ ] Règles par défaut pour Server
  - [ ] Règles par défaut pour NetworkDevice
  - [ ] Politiques de réconciliation par défaut

- [ ] Tests d'intégration
  - [ ] Chargement de configuration valide
  - [ ] Gestion des erreurs de configuration
  - [ ] Performance du cache
```

### Critères d'acceptation
- ✅ La configuration YAML est chargée et validée
- ✅ Les règles sont stockées en base de données
- ✅ Le cache fonctionne correctement
- ✅ Les règles par défaut sont installées
- ✅ Documentation de la configuration

### Livrables
- Service de configuration complet
- Script de setup des règles
- Fichier de configuration exemple
- Tests d'intégration

---

## Sprint 3 : Moteur d'identification - Partie 1 (Semaines 5-6)

### Objectifs
Implémenter le cœur du moteur d'identification avec les règles de base.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-009 | En tant que système, je veux identifier un CI par son serial number | 8 | P0 |
| IRE-010 | En tant que système, je veux tester plusieurs règles par ordre de priorité | 8 | P0 |
| IRE-011 | En tant que système, je veux détecter les matchs ambigus | 5 | P0 |
| IRE-012 | En tant que système, je veux gérer les scopes d'unicité (site, environment) | 5 | P0 |

### Tâches techniques

```markdown
- [ ] IdentityService - Core
  - [ ] Méthode identify()
  - [ ] Algorithme de matching par règles
  - [ ] Gestion des priorités
  - [ ] Construction des requêtes SQL

- [ ] Gestion des scopes
  - [ ] Scope par site
  - [ ] Scope par environment
  - [ ] Scope global

- [ ] Détection d'ambiguïté
  - [ ] Retour des candidats multiples
  - [ ] Suggestions d'attributs manquants
  - [ ] Score de confiance

- [ ] Tests unitaires
  - [ ] Test de chaque type de règle
  - [ ] Test des cas ambigus
  - [ ] Test des scopes
```

### Critères d'acceptation
- ✅ Identification par serial number fonctionne
- ✅ Fallback sur règles secondaires fonctionne
- ✅ Détection correcte des ambiguïtés
- ✅ Scopes appliqués correctement
- ✅ Performance < 50ms pour identification simple

### Livrables
- IdentityService fonctionnel
- Tests unitaires complets
- Benchmarks de performance

---

## Sprint 4 : Moteur d'identification - Partie 2 & API (Semaines 7-8)

### Objectifs
Compléter le moteur d'identification et exposer l'API REST de base.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-013 | En tant qu'utilisateur API, je veux faire un upsert sans connaître l'ID du CI | 13 | P0 |
| IRE-014 | En tant qu'utilisateur API, je veux valider mes données avant l'upsert | 5 | P1 |
| IRE-015 | En tant qu'utilisateur API, je veux un mode dry-run pour tester | 5 | P1 |
| IRE-016 | En tant que système, je veux tracer les identifiants/alias | 8 | P0 |

### Tâches techniques

```markdown
- [ ] Endpoint POST /api/ire/upsert
  - [ ] Controller et routing
  - [ ] Validation des requêtes (Joi)
  - [ ] Intégration avec IdentityService
  - [ ] Gestion des erreurs

- [ ] Endpoint POST /api/ire/validate
  - [ ] Validation sans modification
  - [ ] Retour des règles applicables

- [ ] AliasService
  - [ ] Enregistrement des nouveaux identifiants
  - [ ] Clôture des anciens identifiants
  - [ ] Recherche par alias historiques

- [ ] Mode dry-run
  - [ ] Simulation des changements
  - [ ] Retour des diffs prévus

- [ ] Tests d'intégration API
  - [ ] Tests des endpoints
  - [ ] Tests de performance
  - [ ] Tests de concurrence
```

### Critères d'acceptation
- ✅ L'API upsert fonctionne pour les cas simples
- ✅ Les alias sont correctement gérés
- ✅ Le dry-run ne modifie rien
- ✅ La validation retourne les bonnes informations
- ✅ Documentation OpenAPI mise à jour

### Livrables
- API REST fonctionnelle (identification)
- AliasService complet
- Tests d'intégration API
- Documentation OpenAPI

---

## Sprint 5 : Moteur de réconciliation - Partie 1 (Semaines 9-10)

### Objectifs
Implémenter le moteur de réconciliation pour gérer les conflits multi-sources.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-017 | En tant que système, je veux appliquer les priorités de sources | 8 | P0 |
| IRE-018 | En tant que système, je veux respecter les stratégies de mise à jour | 8 | P0 |
| IRE-019 | En tant que système, je veux merger les attributs de type array | 5 | P1 |
| IRE-020 | En tant qu'admin, je veux protéger certains attributs (never strategy) | 5 | P0 |

### Tâches techniques

```markdown
- [ ] ReconciliationService - Core
  - [ ] Méthode reconcile()
  - [ ] Chargement des politiques
  - [ ] Calcul des valeurs gagnantes

- [ ] Stratégies de mise à jour
  - [ ] Strategy: always
  - [ ] Strategy: if_null
  - [ ] Strategy: if_changed
  - [ ] Strategy: never

- [ ] Gestion des types complexes
  - [ ] Merge d'arrays (tags)
  - [ ] Stratégies min/max pour nombres
  - [ ] Latest by timestamp

- [ ] Audit des décisions
  - [ ] Enregistrement des conflits
  - [ ] Justification des décisions
  - [ ] Valeurs rejetées
```

### Critères d'acceptation
- ✅ Les priorités de sources sont respectées
- ✅ Les stratégies de mise à jour fonctionnent
- ✅ Le merge d'arrays fonctionne
- ✅ Les attributs protégés ne changent pas
- ✅ Toutes les décisions sont auditées

### Livrables
- ReconciliationService fonctionnel
- Tests unitaires des stratégies
- Audit des décisions de réconciliation

---

## Sprint 6 : Moteur de réconciliation - Partie 2 & Intégration (Semaines 11-12)

### Objectifs
Compléter la réconciliation et intégrer le système complet.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-021 | En tant que système, je veux un upsert complet avec identification ET réconciliation | 13 | P0 |
| IRE-022 | En tant qu'utilisateur, je veux voir les diffs appliqués dans la réponse | 5 | P1 |
| IRE-023 | En tant que système, je veux historiser toutes les modifications IRE | 5 | P0 |
| IRE-024 | En tant qu'admin, je veux des métriques sur les réconciliations | 3 | P2 |

### Tâches techniques

```markdown
- [ ] Intégration complète IREService
  - [ ] Orchestration identify + reconcile
  - [ ] Gestion transactionnelle
  - [ ] Rollback en cas d'erreur

- [ ] Intégration avec HistoryService
  - [ ] Contexte IRE dans l'historisation
  - [ ] Trace des sources
  - [ ] Diffs détaillés

- [ ] Réponse API enrichie
  - [ ] Diffs appliqués
  - [ ] Décisions de réconciliation
  - [ ] Identifiants ajoutés/modifiés

- [ ] Tests end-to-end
  - [ ] Scénarios complets
  - [ ] Tests de charge
  - [ ] Tests de régression
```

### Critères d'acceptation
- ✅ L'upsert complet fonctionne
- ✅ L'historisation capture tout
- ✅ Les réponses API sont complètes
- ✅ Performance < 100ms pour upsert avec réconciliation
- ✅ Aucune régression sur le code existant

### Livrables
- IREService complet et intégré
- Tests end-to-end
- Intégration avec l'historisation

---

## Sprint 7 : Interface d'administration et outils (Semaines 13-14)

### Objectifs
Créer les outils d'administration et l'interface web de gestion.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-025 | En tant qu'admin, je veux visualiser les règles d'identification par classe | 5 | P1 |
| IRE-026 | En tant qu'admin, je veux modifier les priorités des règles | 5 | P1 |
| IRE-027 | En tant qu'admin, je veux voir l'historique des décisions IRE | 5 | P1 |
| IRE-028 | En tant qu'admin, je veux gérer les identifiants/alias d'un CI | 3 | P2 |

### Tâches techniques

```markdown
- [ ] API d'administration
  - [ ] GET /api/ire/config/:className
  - [ ] PUT /api/ire/config/:className
  - [ ] GET /api/ire/events
  - [ ] GET /api/ire/identifiers/:ciId

- [ ] Interface React (packages/web)
  - [ ] Page de configuration IRE
  - [ ] Composant de visualisation des règles
  - [ ] Composant d'édition des priorités
  - [ ] Timeline des décisions

- [ ] Scripts utilitaires
  - [ ] Import de règles depuis fichier
  - [ ] Export de configuration
  - [ ] Nettoyage des anciens events

- [ ] Documentation utilisateur
  - [ ] Guide d'administration
  - [ ] Exemples de configuration
  - [ ] Troubleshooting
```

### Critères d'acceptation
- ✅ L'interface permet de voir/modifier les règles
- ✅ L'historique des décisions est consultable
- ✅ Les scripts fonctionnent correctement
- ✅ Documentation complète pour les admins

### Livrables
- Interface d'administration web
- Scripts utilitaires
- Documentation utilisateur

---

## Sprint 8 : Monitoring, optimisation et finalisation (Semaines 15-16)

### Objectifs
Optimiser les performances, ajouter le monitoring et finaliser pour la production.

### User Stories

| ID | Story | Points | Priorité |
|----|-------|--------|----------|
| IRE-029 | En tant qu'ops, je veux des métriques Prometheus sur l'IRE | 5 | P0 |
| IRE-030 | En tant qu'ops, je veux des alertes sur les anomalies IRE | 3 | P1 |
| IRE-031 | En tant que développeur, je veux des imports bulk optimisés | 8 | P1 |
| IRE-032 | En tant qu'admin, je veux un dashboard Grafana pour l'IRE | 5 | P2 |

### Tâches techniques

```markdown
- [ ] Métriques Prometheus
  - [ ] Compteurs d'upserts par résultat
  - [ ] Histogrammes de latence
  - [ ] Gauge des identifiants actifs
  - [ ] Compteurs de conflits

- [ ] Optimisation performance
  - [ ] Cache des règles
  - [ ] Index optimisés
  - [ ] Batch processing
  - [ ] Connection pooling

- [ ] Dashboard Grafana
  - [ ] Panel upserts/minute
  - [ ] Panel ambiguïtés
  - [ ] Panel performance P95
  - [ ] Panel top conflits

- [ ] Tests de charge
  - [ ] 1000 upserts/minute
  - [ ] Imports bulk 10k items
  - [ ] Stabilité sur 24h

- [ ] Documentation production
  - [ ] Guide de déploiement
  - [ ] Configuration production
  - [ ] Runbook incidents
```

### Critères d'acceptation
- ✅ Métriques exposées et fonctionnelles
- ✅ Dashboard Grafana opérationnel
- ✅ Performance: P95 < 100ms, P99 < 200ms
- ✅ Tests de charge passent
- ✅ Documentation production complète

### Livrables
- Monitoring complet (Prometheus + Grafana)
- Optimisations de performance
- Documentation de production
- Rapport de tests de charge

---

## Risques et mitigation

| Risque | Probabilité | Impact | Mitigation |
|--------|------------|--------|------------|
| Complexité du matching d'identité | Moyen | Haut | Commencer par cas simples, itérer |
| Performance avec volumes importants | Moyen | Haut | Optimisation dès Sprint 1, benchmarks réguliers |
| Conflits avec le code existant | Faible | Moyen | Tests de régression, feature flag |
| Adoption par les utilisateurs | Moyen | Moyen | Documentation, formation, migration progressive |

## Dépendances

### Prérequis techniques
- PostgreSQL 14+ (pour JSONB et index avancés)
- Node.js 18+ (déjà en place)
- Infrastructure de monitoring (Prometheus/Grafana)

### Dépendances externes
- Aucune nouvelle librairie majeure requise
- Réutilisation maximale du code existant

## Métriques de succès

### KPIs techniques
- ✅ Couverture de tests > 80%
- ✅ Performance P95 < 100ms
- ✅ Zéro régression sur le code existant
- ✅ Disponibilité > 99.9%

### KPIs métier
- ✅ Réduction de 90% des doublons
- ✅ Réduction de 75% du temps d'intégration de données
- ✅ Amélioration de la qualité des données de 50%
- ✅ Adoption par 100% des sources d'import

## Budget et ressources

### Équipe
- **Product Owner** : 20% sur 4 mois
- **Développeurs** : 2-3 full-time sur 4 mois
- **DevOps** : 20% sur Sprint 7-8
- **QA** : 50% sur Sprint 3-8

### Estimation totale
- **Effort développement** : ~320 jours-homme
- **Effort QA** : ~40 jours-homme
- **Effort DevOps** : ~16 jours-homme
- **Total** : ~376 jours-homme

## Stratégie de rollout

### Phase 1 : Beta (Fin Sprint 6)
- Activation sur environnement de test
- Tests avec données réelles anonymisées
- Feedback des early adopters

### Phase 2 : Production limitée (Fin Sprint 7)
- Activation pour 10% du trafic
- Monitoring intensif
- Ajustements des règles

### Phase 3 : Production complète (Fin Sprint 8)
- Activation pour 100% du trafic
- Migration des imports existants
- Désactivation progressive des anciens mécanismes

## Notes pour l'équipe de développement

### Bonnes pratiques
1. **Tests first** : Écrire les tests avant le code
2. **Code review** : PR obligatoires avec 2 reviewers minimum
3. **Documentation** : Documenter au fur et à mesure
4. **Performance** : Benchmarker dès le début
5. **Monitoring** : Instrumenter le code dès Sprint 1

### Points d'attention
1. **Compatibilité** : Ne pas casser l'API existante
2. **Migration** : Prévoir la migration des données existantes
3. **Rollback** : Toujours avoir un plan de rollback
4. **Feature flags** : Utiliser des flags pour activer/désactiver l'IRE
5. **Audit** : Tout doit être traçable

### Communication
- **Daily standup** : 15 min chaque matin
- **Sprint review** : Fin de chaque sprint avec démo
- **Retrospective** : Amélioration continue
- **Documentation** : Wiki projet mis à jour régulièrement

---

## Conclusion

Ce plan de livraison permet une implémentation progressive et sécurisée de l'IRE dans CMDB2. Chaque sprint apporte de la valeur métier tout en minimisant les risques. La durée totale de 4 mois permet une livraison rapide tout en maintenant la qualité.

Les sprints sont organisés pour :
1. **Minimiser les risques** : Infrastructure d'abord, fonctionnalités ensuite
2. **Apporter de la valeur rapidement** : MVP fonctionnel dès Sprint 4
3. **Permettre les ajustements** : Feedback loops courts
4. **Assurer la qualité** : Tests et monitoring intégrés

Le succès dépendra de :
- L'engagement de l'équipe
- La disponibilité des ressources
- La communication régulière
- L'adaptation aux retours utilisateurs