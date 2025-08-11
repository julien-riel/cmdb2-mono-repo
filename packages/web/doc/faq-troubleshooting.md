# FAQ et Guide de Dépannage

## ❓ Questions Fréquentes

### 🚀 Installation et Configuration

#### Q: Comment démarrer rapidement l'application ?
**R:** Le moyen le plus simple :
```bash
git clone <repository-url> cmdb-web
cd cmdb-web
npm install
npm run dev
```
L'application démarre sur http://localhost:5173 avec l'authentification désactivée par défaut.

#### Q: Quelle est la différence entre les modes d'authentification ?
**R:** 
- **`disabled`** : Accès direct, idéal pour développement rapide
- **`mock`** : Simulation d'authentification, pour tester les flows
- **`keycloak`** : Authentification production avec serveur Keycloak

#### Q: Comment changer le mode d'authentification ?
**R:** 
1. Créez un fichier `.env` (copiez `.env.example`)
2. Modifiez `VITE_AUTH_MODE=disabled|mock|keycloak`
3. Redémarrez le serveur avec `npm run dev`

#### Q: L'API n'est pas sur le port 3000, comment changer ?
**R:** Dans votre fichier `.env` :
```env
-VITE_API_BASE_URL=http://localhost:VOTRE_PORT
+VITE_API_URL=http://localhost:VOTRE_PORT/api
```

### 🔐 Authentification

#### Q: Je suis bloqué sur la page de login en boucle
**R:** 
1. Vérifiez votre mode d'auth : `VITE_AUTH_MODE` dans `.env`
2. Si mode `keycloak`, vérifiez que le serveur Keycloak est accessible
3. Videz le localStorage : `localStorage.clear()` dans la console
4. Redémarrez en mode `disabled` temporairement

#### Q: Comment tester l'authentification sans Keycloak ?
**R:** Utilisez le mode mock :
```env
VITE_AUTH_MODE=mock
VITE_MOCK_USER_EMAIL=admin@test.com
VITE_MOCK_USER_ROLES=Admin,User
```
Tout email/mot de passe fonctionne en mode mock.

#### Q: Quels sont les rôles disponibles ?
**R:** 
- **Admin** : Accès complet (CI, Classes, Relations, Administration)
- **User** : Lecture/écriture sur CI et Relations
- **ReadOnly** : Lecture seule sur toutes les données

#### Q: Comment changer les rôles de l'utilisateur mock ?
**R:** Dans `.env` :
```env
VITE_MOCK_USER_ROLES=Admin,User,ReadOnly
```
Séparez les rôles par des virgules.

### 🏗️ Développement

#### Q: Les tests E2E échouent, que faire ?
**R:** 
1. Vérifiez que l'API CMDB est accessible sur port 3000
2. Installez les navigateurs : `npx playwright install`
3. Lancez les tests : `npm run test:e2e`
4. Pour debug : `npm run test:e2e:debug`

#### Q: Comment voir les tests s'exécuter ?
**R:** 
```bash
npm run test:e2e:headed  # Mode visuel
npm run test:e2e:ui      # Interface graphique Playwright
```

#### Q: Les types TypeScript ne correspondent pas à l'API
**R:** Régénérez les types :
```bash
npm run generate:types
```
Assurez-vous que `doc/api/open-api.yaml` est à jour.

#### Q: Comment activer le mode debug ?
**R:** Dans `.env` :
```env
VITE_DEV_MODE=true
VITE_LOG_LEVEL=debug
```

### 📊 Interface Utilisateur

#### Q: Comment naviguer efficacement dans l'application ?
**R:** 
- Utilisez le **breadcrumb** pour revenir en arrière
- La **sidebar** est collapsible (icône hamburger)
- Les **filtres** sont persistants dans l'URL (bookmarkables)
- **Recherche** avec debouncing automatique

#### Q: Les données ne se mettent pas à jour
**R:** 
- Utilisez le bouton **Actualiser** dans les listes
- Les données sont mises en cache intelligemment
- En cas de problème, rechargez la page (F5)

#### Q: Comment créer un nouveau CI ?
**R:** 
1. Aller dans **Configuration Items**
2. Cliquer **"Créer un CI"**
3. Sélectionner une **classe** (détermine les attributs)
4. Remplir les **champs obligatoires** (marqués *)
5. **Sauvegarder**

#### Q: Comment visualiser les relations entre CI ?
**R:** 
1. Aller dans **Relations**
2. Choisir entre **Vue Tableau** et **Vue Graphique**
3. En vue graphique : sélectionner un CI central
4. Utiliser les contrôles de **zoom** et **filtrage**

#### Q: L'interface est lente, comment l'optimiser ?
**R:** 
- Utilisez les **filtres** pour réduire les datasets
- Activez la **pagination** dans les grandes listes
- L'application utilise le **lazy loading** automatiquement
- Vérifiez votre connexion API

---

## 🔧 Guide de Dépannage

### 🚨 Problèmes Courants

#### Erreur: "API non accessible"
**Symptômes :**
- Messages d'erreur réseau
- Données qui ne se chargent pas
- Icônes de chargement infinis

**Solutions :**
1. **Vérifier l'API CMDB :**
   ```bash
   curl http://localhost:3000/api/health
   ```
2. **Vérifier la configuration :**
   ```bash
-   echo $VITE_API_BASE_URL  # Doit pointer vers votre API
+   echo $VITE_API_URL  # Doit pointer vers votre API
   ```
3. **Vérifier les CORS :**
   - L'API doit accepter `http://localhost:5173`
   - Vérifier les headers CORS dans la réponse
4. **Vérifier le proxy Vite :**
   - Configuration dans `vite.config.ts`

#### Erreur: "Module not found" ou erreurs de build
**Solutions :**
1. **Nettoyer et réinstaller :**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```
2. **Vérifier la version Node.js :**
   ```bash
   node --version  # Doit être 18+
   ```
3. **Nettoyer le cache Vite :**
   ```bash
   rm -rf .vite
   npm run dev
   ```

#### Erreur: "TypeScript errors"
**Solutions :**
1. **Vérifier le build TypeScript :**
   ```bash
   npm run typecheck
   ```
2. **Régénérer les types API :**
   ```bash
   npm run generate:types
   ```
3. **Mode strict désactivé temporairement :**
   Dans `tsconfig.json`, commenter `"strict": true`

#### Performance dégradée
**Diagnostics :**
1. **Vérifier la taille du bundle :**
   ```bash
   npm run build
   ls -la dist/assets/  # Fichiers JS/CSS
   ```
2. **Analyser les performances :**
   - Utiliser les DevTools Chrome (onglet Performance)
   - Vérifier les requêtes réseau (onglet Network)
3. **Vérifier le cache :**
   - Données en cache dans React Query
   - LocalStorage pour l'authentification

### 🔍 Outils de Debug

#### Console du Navigateur
```javascript
// Vérifier l'état d'authentification
localStorage.getItem('auth-storage')

// Vérifier la configuration
window.ENV  // Variables d'environnement

// Nettoyer le cache
localStorage.clear()
sessionStorage.clear()
```

#### Logs de l'Application
En mode debug (`VITE_LOG_LEVEL=debug`), les logs détaillés s'affichent dans la console :
- Requêtes API
- Changements d'état
- Erreurs détaillées

#### DevTools React
Installation de l'extension React DevTools :
- Inspection des composants
- État des hooks
- Profiling des performances

#### Network Tab (Chrome DevTools)
- Vérifier les requêtes API
- Temps de réponse
- Erreurs HTTP
- Headers CORS

### 📱 Problèmes Spécifiques

#### Sur Mobile/Tablette
- **Interface tronquée :** L'app est responsive, vérifiez le viewport
- **Gestures non fonctionnels :** Certaines interactions sont desktop-only
- **Performance :** Réduisez les données affichées sur mobile

#### Sur Safari
- **LocalStorage :** Vérifiez les restrictions de stockage
- **CORS :** Safari est plus strict sur les CORS
- **Cache :** Videz le cache Safari régulièrement

#### Tests E2E Spécifiques
```bash
# Test d'un seul fichier
npx playwright test auth.spec.ts

# Test avec timeout plus long
npx playwright test --timeout=60000

# Test en mode debug (pause)
npx playwright test --debug

# Générer un rapport
npx playwright test --reporter=html
```

---

## 📞 Support et Contact

### 🔍 Avant de Contacter le Support

1. **Consultez cette FAQ**
2. **Vérifiez les logs** (console navigateur)
3. **Testez en mode désactivé** (`VITE_AUTH_MODE=disabled`)
4. **Vérifiez la connectivité API** (`curl http://localhost:3000/api/health`)

### 📝 Informations à Fournir

Quand vous contactez le support, incluez :

1. **Environnement :**
   - OS et version
   - Navigateur et version
   - Version Node.js (`node --version`)

2. **Configuration :**
   - Mode d'authentification utilisé
   - URL de l'API
   - Variables d'environnement (sans secrets)

3. **Erreur :**
   - Message d'erreur exact
   - Étapes pour reproduire
   - Capture d'écran si pertinent
   - Logs de la console

4. **Logs techniques :**
   ```bash
   # Logs de build
   npm run build 2>&1 | tee build.log
   
   # Logs de développement
   npm run dev 2>&1 | tee dev.log
   
   # Logs des tests
   npm run test:e2e 2>&1 | tee test.log
   ```

### 🛠️ Auto-Diagnostic

```bash
# Script de diagnostic complet
echo "=== CMDB Web Diagnostic ==="
echo "Node.js: $(node --version)"
echo "npm: $(npm --version)"
echo "API Health: $(curl -s http://localhost:3000/api/health | head -1)"
echo "Build Status: $(npm run build 2>&1 | tail -1)"
echo "Test Status: $(npm run test:e2e 2>&1 | grep -E 'passed|failed' | tail -1)"
```

### 📚 Ressources Supplémentaires

- **Documentation technique :** `/docs/`
- **Spécifications API :** `/doc/api/open-api.yaml`
- **Tests de référence :** `/e2e/`
- **Exemples de configuration :** `.env.example`

---

Cette FAQ couvre les problèmes les plus fréquents. N'hésitez pas à contribuer en ajoutant de nouveaux cas d'usage ou solutions !