# Guide d'Utilisation CMDB - Interface Web

## 📋 Vue d'Ensemble

Cette interface web moderne permet de gérer la Configuration Management Database (CMDB) avec une expérience utilisateur intuitive et des fonctionnalités avancées.

### 🎯 Fonctionnalités Principales

- **Dashboard** : Vue d'ensemble avec métriques système
- **Configuration Items (CI)** : Gestion complète des éléments de configuration
- **Classes** : Administration du modèle de données
- **Relations** : Visualisation et gestion des dépendances
- **Audit** : Traçabilité et historique des modifications

---

## 🔐 Connexion et Navigation

### Authentification
L'application supporte plusieurs modes d'authentification :
- **Keycloak** : SSO d'entreprise
- **Mock** : Mode développement avec utilisateur simulé
- **Désactivée** : Accès direct (environnement de test)

### Interface Générale
- **Header** : Logo, menu utilisateur, informations de connexion
- **Sidebar** : Navigation principale (collapsible)
- **Breadcrumb** : Navigation contextuelle
- **Zone principale** : Contenu de la page active

---

## 👤 Gestion par Rôles

### 🔴 Administrateur
- **Accès complet** à toutes les fonctionnalités
- **Gestion des classes** et attributs
- **Configuration système**
- **Audit avancé**

### 🟡 Gestionnaire
- **CRUD sur les CI** et relations
- **Consultation avancée** des données
- **Rapports d'audit**
- **Visualisations graphiques**

### 🟢 Technicien (ReadOnly)
- **Consultation** des CI et relations
- **Recherche et filtrage**
- **Visualisations basiques**
- **Export de données**

---

## 📊 Dashboard

### Vue d'Ensemble
Le dashboard fournit une vue synthétique de l'état du système :

#### Métriques Système
- **Santé API** : Statut temps réel du backend
- **Compteurs** : Nombre de CI, Classes, Relations, Environnements
- **Performance** : Temps de réponse et métriques serveur

#### Actions Rapides
- **Créer un CI** : Accès direct au formulaire de création
- **Consulter les CI** : Navigation vers la liste complète
- **Gérer les Classes** : Administration du modèle (Admin seulement)

#### Panneaux par Rôle
- **Admin** : Statistiques détaillées, endpoints disponibles
- **Gestionnaire** : Tendances et métriques globales
- **Technicien** : Raccourcis et actions fréquentes

---

## 🏗️ Configuration Items (CI)

### Liste des CI

#### Consultation
- **Table paginée** avec tri par colonnes
- **Colonnes** : Nom, Classe, Statut, Environnement, Clé externe, Date modification
- **Pagination serveur** pour optimiser les performances

#### Recherche et Filtrage
- **Recherche textuelle** : Par nom ou clé externe (debouncing automatique)
- **Filtres** :
  - **Classe** : Sélection multiple avec autocomplétion
  - **Statut** : Filtrage par état du cycle de vie
  - **Environnement** : Production, Test, Développement, etc.
- **URL persistante** : Partage de liens avec filtres
- **Reset rapide** : Réinitialisation d'un clic

#### Actions Disponibles
- **Voir** : Navigation vers la page détail
- **Éditer** : Modification (selon permissions)
- **Supprimer** : Suppression avec confirmation (selon permissions)
- **Exporter** : Export des résultats filtrés

### Détail d'un CI

La page détail est organisée en onglets :

#### Vue d'Ensemble
- **Informations principales** : Nom, classe, statut, environnement
- **Métadonnées** : Dates de création/modification, utilisateur
- **Clé externe** : Identifiant système externe
- **Actions** : Éditer, Supprimer (selon permissions)

#### Attributs
- **Affichage typé** : Respect des types de données (string, int, date, bool, JSON)
- **Attributs hérités** : Distinction des attributs de classe parente
- **Multi-valeurs** : Support des attributs à valeurs multiples
- **Format JSON** : Affichage structuré pour les données complexes

#### Relations
- **Relations entrantes** : CI qui pointent vers ce CI
- **Relations sortantes** : CI vers lesquels ce CI pointe
- **Type de relation** : Dépendance, Composition, Association, etc.
- **Actions** : Créer, Modifier, Supprimer relations (selon permissions)

#### Historique
- **Timeline chronologique** : Toutes les modifications
- **Opérations trackées** : CREATE, UPDATE, DELETE, ATTRIBUTE_*
- **Détails des changements** : Comparaison avant/après
- **Attribution** : Utilisateur et horodatage précis

### Création d'un CI

#### Formulaire de Création
1. **Sélection de classe** : Détermine les attributs disponibles
2. **Informations de base** :
   - **Nom** : Identifiant unique (obligatoire)
   - **Clé externe** : Référence système externe (optionnel)
   - **Statut** : État dans le cycle de vie
   - **Environnement** : Contexte d'exécution
3. **Attributs dynamiques** : Basés sur la classe sélectionnée
4. **Validation temps réel** : Vérification des contraintes

#### Types d'Attributs Supportés
- **String** : Texte libre avec validation longueur
- **Integer** : Nombres entiers avec bornes
- **Date/DateTime** : Sélecteur de date avec validation
- **Boolean** : Cases à cocher
- **JSON** : Éditeur de données structurées
- **CIDR** : Validation des plages réseau
- **Références** : Liens vers d'autres CI

### Modification d'un CI

#### Processus d'Édition
1. **Formulaire pré-rempli** : Valeurs actuelles chargées
2. **Modifications** : Édition des champs modifiables
3. **Validation** : Vérification en temps réel
4. **Sauvegarde** : Persistance avec historisation automatique
5. **Redirection** : Retour à la page détail

#### Contraintes
- **Classe** : Modification limitée (impact sur attributs)
- **Nom** : Doit rester unique
- **Attributs obligatoires** : Validation stricte
- **Cycle de vie** : Respect des transitions de statut

---

## 🏛️ Gestion des Classes (Admin)

### Hiérarchie des Classes

#### Vue Arbre
- **Structure hiérarchique** : Classes parentes et enfants
- **Navigation** : Expand/collapse des branches
- **Informations par classe** :
  - **Nom et description**
  - **Type** : Abstraite ou concrète
  - **Héritage** : Relations parent-enfant
  - **Statistiques** : Nombre de CI par classe

#### Actions sur les Classes
- **Créer** : Nouvelle classe avec héritage
- **Modifier** : Édition des propriétés
- **Supprimer** : Suppression avec vérifications
- **Recherche** : Filtrage dans la hiérarchie

### Gestion des Attributs

#### Attributs par Classe
- **Liste complète** : Attributs propres + hérités
- **Distinction visuelle** : Hérités vs. propres à la classe
- **Configuration** :
  - **Type de données** : String, Int, Date, Bool, JSON, etc.
  - **Obligatoire** : Contrainte de saisie
  - **Multi-valeurs** : Support des arrays
  - **Valeurs autorisées** : Liste prédéfinie
  - **Unités** : Métriques et descriptions

#### Types Avancés
- **JSON** : Données structurées complexes
- **CIDR** : Plages d'adresses réseau
- **Références** : Liens vers autres CI
- **Timestamps** : Dates avec precision microseconde

### Designer de Schéma

#### Vue Graphique
- **Représentation visuelle** : Classes et relations d'héritage
- **Canvas HTML5** : Interactions fluides
- **Contrôles** :
  - **Zoom** : Slider avec niveaux prédéfinis
  - **Pan** : Navigation dans le diagramme
  - **Filtres** : Affichage par type (abstrait/concret)

#### Fonctionnalités
- **Export PNG** : Sauvegarde du schéma
- **Navigation interactive** : Clic sur classes pour édition
- **Légende** : Explication des symboles
- **Statistiques** : Métriques en temps réel

---

## 🔗 Gestion des Relations

### Visualisation des Relations

#### Vue Tabulaire
- **Table complète** : Source, Type, Destination, Propriétés
- **Filtres avancés** :
  - **Type de relation** : Dépendance, Composition, etc.
  - **Statut** : Actif, Planifié, Déprécié
  - **Recherche textuelle** : Par nom de CI
- **Actions par ligne** : Éditer, Supprimer (selon permissions)
- **Export** : Données de relations au format CSV

#### Vue Graphique
- **Canvas interactif** : Visualisation des dépendances
- **CI central** : Navigation autour d'un élément
- **Contrôles** :
  - **Profondeur** : Niveaux d'exploration (1-5)
  - **Types** : Filtrage par type de relation
  - **Direction** : Relations entrantes/sortantes
  - **Zoom/Pan** : Navigation fluide

#### Fonctionnalités Avancées
- **Relations transitives** : API `/transitive` pour analyse approfondie
- **Mode plein écran** : Maximisation du graphique
- **Légende interactive** : Types et statistiques
- **Navigation** : Clic sur nœuds pour détail CI

### Gestion des Relations

#### Création de Relations
1. **Sélection source** : CI point de départ
2. **Type de relation** : Choix dans la liste disponible
3. **Sélection destination** : CI cible avec autocomplétion
4. **Propriétés** :
   - **Statut** : Actif, Planifié, Déprécié, etc.
   - **Confiance** : Niveau de fiabilité (0-100%)
   - **Validité** : Période de validité
   - **Source découverte** : Origine de l'information

#### Contraintes
- **Cardinalité** : Validation des limites (1-1, 1-N, N-N)
- **Cycles** : Détection et prévention des boucles
- **Types compatibles** : Vérification des classes autorisées
- **Historisation** : Traçabilité automatique

---

## 📊 Audit et Historique

### Interface d'Audit Centralisée

#### Dashboard d'Audit
- **Métriques globales** : Activité par période
- **Graphiques** : Évolution des modifications
- **Indicateurs clés** :
  - **Utilisateurs actifs** : Top contributeurs
  - **Types d'opérations** : Répartition CREATE/UPDATE/DELETE
  - **Objets impactés** : CI, Relations, Classes, Attributs

#### Vue Unifiée
- **Journal global** : Toutes les modifications système
- **Colonnes principales** :
  - **Date/Heure** : Horodatage précis
  - **Utilisateur** : Auteur de la modification
  - **Type d'objet** : CI, Relation, Classe, Attribut
  - **Nom de l'objet** : Identifiant de l'élément
  - **Opération** : Type de modification
  - **Détails** : Informations complémentaires

### Filtrage et Recherche

#### Filtres Avancés
- **Période** : Plage de dates avec presets (aujourd'hui, semaine, mois)
- **Utilisateur** : Sélection avec autocomplétion
- **Type d'objet** : CI, Relation, Classe, Attribut
- **Opération** : CREATE, UPDATE, DELETE, ATTRIBUTE_*
- **Nom d'objet** : Recherche textuelle
- **Combinaisons** : Logique ET entre filtres

#### Presets Rapides
- **Activité récente** : Dernières 24h
- **Mes modifications** : Utilisateur connecté
- **Modifications critiques** : Suppressions et changements majeurs
- **Activité par projet** : Filtrage par environnement

### Exports et Rapports

#### Formats Disponibles
- **CSV** : Export avec tous les champs visibles
- **Métadonnées** : Date génération, utilisateur, critères appliqués
- **Respect des filtres** : Export des données filtrées uniquement

#### Modèles de Rapports
- **Activité mensuelle** : Synthèse des modifications
- **Audit de conformité** : Vérifications réglementaires
- **Rapport utilisateur** : Activité par personne
- **Modifications critiques** : Changements à risque

---

## 🚀 Conseils d'Utilisation

### Bonnes Pratiques

#### Navigation
- **Utilisez les breadcrumbs** pour revenir facilement
- **Exploitez la recherche globale** pour trouver rapidement
- **Bookmarkez les vues filtrées** avec URLs persistantes

#### Gestion des Données
- **Nommage cohérent** : Conventions claires pour les CI
- **Clés externes** : Maintenir la traçabilité système
- **Documentation** : Remplir les descriptions et commentaires

#### Performance
- **Filtres** : Réduire les datasets pour améliorer la vitesse
- **Pagination** : Utiliser la navigation par pages
- **Cache** : Les données sont mises en cache intelligemment

### Raccourcis Clavier

#### Navigation
- **Tab/Shift+Tab** : Navigation entre éléments
- **Entrée** : Activation des boutons/liens focalisés
- **Échap** : Fermeture des modales/dropdowns

#### Recherche
- **Ctrl+F** : Recherche dans la page
- **Ctrl+K** : Focus sur recherche globale (si disponible)

### Résolution de Problèmes

#### Problèmes Courants
- **Données non à jour** : Utilizer le bouton Actualiser
- **Permissions** : Vérifier le rôle utilisateur assigné
- **Performance lente** : Réduire les filtres et pagination
- **Erreurs de validation** : Vérifier les champs obligatoires

#### Contact Support
- **Logs d'erreur** : Consultables via console navigateur
- **Informations système** : Disponibles dans le dashboard
- **Version** : Affichée dans le footer de l'application

---

## 📱 Compatibilité et Accessibilité

### Navigateurs Supportés
- **Chrome** : Version 90+
- **Firefox** : Version 88+
- **Safari** : Version 14+
- **Edge** : Version 90+

### Responsive Design
- **Desktop** : Expérience complète (1200px+)
- **Tablette** : Interface adaptée (768px-1199px)
- **Mobile** : Fonctionnalités essentielles (< 768px)

### Accessibilité
- **Navigation clavier** : Support complet
- **Lecteurs d'écran** : Attributs ARIA implémentés
- **Contraste** : Conformité WCAG 2.1 AA
- **Textes alternatifs** : Images et graphiques décrits

---

Cette documentation couvre l'utilisation complète de l'interface CMDB. Pour toute question supplémentaire ou support technique, consultez l'équipe IT ou référez-vous à la documentation technique.