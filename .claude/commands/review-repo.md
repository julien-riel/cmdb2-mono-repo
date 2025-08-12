---
description: Revue du repository
---

# Appréciation du code d'un repository

Comme le ferait un développeur expérimenté, produis un rapport d'appréciation d'un code base.

Considère les aspects suivants:

La méthode d'organisation globale 
La structure et l'arborescence des fichiers
Le nom des fichiers et répertoires
L'uniformité des noms de fichiers (tout kebab vs camelCase)

# Uniformité des fichiers

Les fichiers d'un même répertoire peuvent partager une structure commune par « convention ».

Pour chacun des répertoires, tu vas lire quelques fichiers qui semblent les plus importants.

Tu vas regarder s'ils ont des points en commun (ou divergents).

On veut éviter de mélanger des façons différentes d'implémenter une même fonctionnalité.

# Qualité

Tu peux exécuter les tests. On souhaite des tests nombreux, pertinents et qui passent.

On veut des tests qui couvrent une grande quantité de code, surtout pour les parties plus complexes.

Considère d'autres aspects qui méritent d'être appréciés / mesurés sur un code base.

Vérifie s'il y a des valeurs hard-codées.

## Méthodologie et commandes à exécuter

- Type-check: npm run typecheck
- Lint: npm run lint (et npm run lint:fix si pertinent)
- Tests unitaires: npm test
- Couverture: npm run test:coverage (note le % global, par fichier, et les fichiers non couverts)
- E2E: npm run test:e2e (si applicable, note les flakiness et temps moyen)
- Build: npm run build (vérifie les warnings/erreurs)

Pour chaque commande, consigne: statut (OK/KO), temps d'exécution, erreurs principales, liens vers rapports (coverage, playwright-report, etc.).

## Ce qu'on mesure en priorité

- Typage: erreurs TS, usage de any, qualité des types publics
- Lint: nombre de warnings/erreurs, règles d'accessibilité/React Hooks
- Tests: taux de couverture global (>70% souhaité), couverture des modules complexes, stabilité des tests
- E2E: scénarios critiques couverts, stabilité, isolation des données
- Robustesse: gestion d'erreurs, cas limites, états de chargement/erreur
- Performance DX: temps de build/dev, poids et découpage des bundles (si disponible)
- Sécurité/config: gestion des secrets, .env vs .env.example, validation d'entrées, appels réseau

## Détection de valeurs hard-codées à vérifier

- URLs (http://localhost, IPs), chemins d'API, tokens/keys, secrets
- Magic numbers / strings (statuts, rôles, permissions, délais)
- Textes/labels directement en composant au lieu d'une couche de constantes/i18n
- Délais/fenêtres de rafraîchissement codés en dur (setTimeout, refetchInterval) sans configuration centralisée
- Sélecteurs/identifiants fragiles dans les tests E2E (préférer data-testid)

Propose pour chaque valeur repérée une alternative (config, constante, env, factory, fixture).

# Score
Attribue un score sur 10

## Grille de notation (pondération indicative)

- Organisation, architecture, conventions: /2
- Qualité du code (typage, lint, patterns React/TS): /2
- Tests unitaires (quantité, pertinence, couverture): /3
- Tests E2E et intégration: /1
- Sécurité/configuration (secrets, .env, hard-code): /1
- Documentation & DX (README, scripts, exemples): /1

Explique brièvement la justification de chaque sous-note.

## Livrables attendus

- Synthèse (forces, risques, dettes techniques)
- Résultats chiffrés (lint, typecheck, couverture, e2e)
- 5 actions prioritaires (quick wins → initiatives) avec impact/effort
- Liste des valeurs hard-codées critiques et remédiations
- Score final sur 10 avec justification