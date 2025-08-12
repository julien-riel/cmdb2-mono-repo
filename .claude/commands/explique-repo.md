---
description: Compréhension à haut-niveau d'un code base
---

# Guide de navigation pour une compréhension rapide à haut niveau du code base

## Objectif
Produire une vue d'ensemble exploitable du dépôt pour:
- On-boarder rapidement un architecte de solutions
- Accélérer l'autonomie d'un développeur senior
- Identifier les zones critiques, patterns architecturaux et risques

## Portée
Lecture seule. Ne pas modifier de code applicatif. Fournir une synthèse structurée + une cartographie des répertoires/fichiers essentiels.

## Entrée
Analyse le contenu réel du repository (arborescence, README, configs, sources). Ne pas inventer un fichier absent: si manquant => liste "Inconnu / À vérifier".

## Sortie attendue (ordre strict)
1. Résumé exécutif (5–8 phrases)
2. Architecture logique (composants métiers + interactions)
3. Architecture technique (frameworks, runtime, build, déploiement)
4. Arborescence annotée (niveaux 1–3) avec rôle de chaque dossier
5. Points d'entrée principaux (ex: main, bootstrap, routes, CLI)
6. Flux critiques (ex: création d'un objet métier, requête API -> persistance)
7. Modèle de données (entités clés, liens, stockage)
8. Couche d'intégration (APIs externes, files, événements)
9. Cross-cutting concerns (config, logging, auth, validation, errors)
10. Qualité & maintenabilité (tests, dette, duplication, conventions)
11. Sécurité (authN, authZ, secrets, surfaces d'exposition)
12. Performance (hot paths, caches, I/O intensif)
13. Observabilité (logs, métriques, traces si présents)
14. Checklist risques / quick wins (table courte)
15. Recommandations (priorisées: Impact / Effort)
16. Annexes optionnelles (glossaire, timeline d’évolution si détectable)

## Format
- Langue: Français
- Style: Concis, hiérarchisé, orienté action
- Utiliser titres markdown (## / ###), listes à puces, pas de verbosité superflue
- Limiter chaque bloc à l'essentiel (viser < 120 lignes totales si possible)

## Liens
Utiliser des liens relatifs cliquables:
- Dossiers: `[core/](./path/vers/dossier/)`
- Fichiers: `[server.ts](./src/server.ts)`
Si un élément est volumineux, ajouter "(clé)" ou "(critique)".

## Arborescence annotée (exemple de format)
```
/src
  /api              # Routes HTTP (REST) 
  /domain           # Logique métier (agrégats, services)
  /infra            # Accès DB, adapters externes
  /config           # Paramétrage env
```

## Flux (format attendu)
Nom du flux:
Entrée -> Validations -> Traitements -> Persistance -> Sortie
Inclure fichiers clefs entre parenthèses.

## Modèle de données
Lister entités: Nom (fichier(s) source) - champs majeurs - relations (->) - notes.

## Table risques / quick wins (exemple)
| Domaine | Observation | Risque | Action | Impact | Effort |
|---------|-------------|--------|--------|--------|--------|

## Règles anti-hallucination
- Ne jamais inventer un outil, lib, fichier.
- Si incertain: marquer `[À confirmer]`.
- Regrouper inconnus en section "Inconnu / À vérifier".

## Vérifications avant finalisation
- [ ] Tous les liens existent
- [ ] Aucune supposition non marquée
- [ ] Sections 1–15 présentes
- [ ] Aucune modification de code source

## Extensions optionnelles
- Carte mentale textuelle (format liste imbriquée)
- Roadmap 30 / 60 / 90 jours (si dette notable)

## Interdictions
- Pas de code modifié
- Pas de refactor proposé hors section Recommandations
- Pas de duplication de blocs identiques

## Déclencheur
Exécuter ce prompt pour générer la synthèse actuelle du repository.

Ne pas modifier de code.