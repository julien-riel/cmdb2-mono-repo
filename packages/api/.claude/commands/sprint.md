---
description: Réalise un sprint de développement front-end
---

# 📋 Commande Sprint

## 1️⃣ Préparation du sprint

- Consulte le fichier @docs/IRE-DELIVERY-PLAN.md et identifie le premier sprint non terminé
- Met à jour la roadmap pour indiquer que tu travailles actuellement sur ce sprint
- Choisi un gros sujet à la fois (Un objet d'affaire, une fonctionnalité, etc). On peut réaliser le sprint un sujet à la fois
- Vérifie les dépendances et prérequis techniques pour ce sprint
- Établis une estimation du temps nécessaire et de la complexité des tâches

## 2️⃣ Analyse du code existant

- Examine la structure générale du projet pour comprendre l'organisation
- Analyse les fichiers pertinents pour les fonctionnalités à développer
- Identifie les patterns de code et les conventions existantes à suivre
- Note les bibliothèques et services déjà en place qui pourraient être réutilisés

## 3️⃣ Implémentation du sprint

- Développe les fonctionnalités requises selon les spécifications de la roadmap
- Assure-toi de créer des tests appropriés:
  - Tests unitaires pour les composants et fonctions
  - Tests d'intégration pour les interactions entre composants
  - Tests E2E pour les parcours utilisateur critiques
- Respecte les standards de code du projet (TypeScript strict, conventions de nommage)
- Gère correctement les dépendances et met à jour package.json si nécessaire

## 4️⃣ Documentation et maintenabilité

- Mets à jour ou crée la documentation des nouvelles fonctionnalités
- Ajoute des commentaires explicatifs pour le code complexe
- Assure-toi que les types TypeScript sont correctement définis
- Vérifie que les nouveaux composants suivent les principes de réutilisabilité

## 5️⃣ Revue de code et optimisation

Fais une revue détaillée du code produit selon les angles suivants:
- **Qualité**: tous les tests passent 
- **Uniformité**: cohérence avec le style et les patterns du code existant
- **Sécurité**: validation des entrées, protection contre les vulnérabilités courantes
- **Performance**: optimisations, memoization, lazy loading quand approprié
- **Maintenabilité**: lisibilité, modularité, testabilité
- **Accessibilité**: conformité aux standards WCAG où applicable

## 6️⃣ Finalisation du sprint

- Ajuste le code selon les problèmes identifiés lors de la revue
- Vérifie que tous les tests passent
- Génère un rapport de progression du sprint avec:
  - Fonctionnalités complétées
  - Défis rencontrés et solutions appliquées
  - Métriques (tests, couverture, performance)
- Mets à jour  @docs/IRE-DELIVERY-PLAN.md pour marquer le sprint comme terminé
- Propose des recommandations détaillées pour le sprint suivant:
  - Points d'attention techniques
  - Dépendances à considérer
  - Optimisations futures possibles