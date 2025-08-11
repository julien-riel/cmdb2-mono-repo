# Guide d'Installation et Déploiement

## 🚀 Installation Rapide

### Prérequis
- **Node.js** : Version 18+ (recommandé: 20 LTS)
- **npm** : Version 8+ (inclus avec Node.js)
- **API Backend** : CMDB API accessible sur port 3000

### Installation des Dépendances
```bash
# Cloner le repository
git clone <repository-url> cmdb-web
cd cmdb-web

# Installer les dépendances
npm install
```

### Configuration Environnement
```bash
# Copier le template de configuration
cp .env.example .env

# Éditer la configuration
nano .env
```

### Démarrage Développement
```bash
# Lancer le serveur de développement
npm run dev

# L'application sera accessible sur http://localhost:5173
```

---

## ⚙️ Configuration

### Variables d'Environnement

Créez un fichier `.env` à la racine du projet :

```env
# Configuration API
-VITE_API_BASE_URL=http://localhost:3000
+VITE_API_URL=http://localhost:3000/api
 VITE_API_TIMEOUT=30000

# Configuration d'authentification
 VITE_AUTH_MODE=mock
 # Valeurs possibles: keycloak, mock, disabled

# Configuration Keycloak (si VITE_AUTH_MODE=keycloak)
 VITE_KEYCLOAK_URL=https://your-keycloak-server
 VITE_KEYCLOAK_REALM=your-realm
 VITE_KEYCLOAK_CLIENT_ID=cmdb-web

# Configuration de développement
 VITE_DEV_MODE=true
 VITE_LOG_LEVEL=debug

# Configuration de build
 VITE_BUILD_VERSION=1.0.0
 VITE_BUILD_DATE=2025-01-01
```

### Configuration des Modes d'Authentification

#### Mode Mock (Développement)
```env
VITE_AUTH_MODE=mock
```
- Utilisateur simulé automatiquement connecté
- Rôles par défaut assignés
- Idéal pour développement et tests

#### Mode Keycloak (Production)
```env
VITE_AUTH_MODE=keycloak
VITE_KEYCLOAK_URL=https://keycloak.example.com
VITE_KEYCLOAK_REALM=cmdb
VITE_KEYCLOAK_CLIENT_ID=cmdb-web-client
```

#### Mode Désactivé (Tests)
```env
VITE_AUTH_MODE=disabled
```
- Accès direct sans authentification
- À utiliser uniquement en environnement de test

---

## 🏗️ Build et Déploiement

### Build de Production

```bash
# Build optimisé pour production
npm run build

# Le build sera généré dans le dossier /dist
```

### Vérification du Build
```bash
# Prévisualiser le build localement
npm run preview

# Test de production sur http://localhost:4173
```

### Structure du Build
```
dist/
├── assets/           # JS, CSS, et assets optimisés
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── chunks/       # Code splitting par fonctionnalité
├── index.html        # Point d'entrée principal
└── vite.svg         # Favicon et assets statiques
```

---

## 🐳 Déploiement Docker

### Dockerfile
```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine

# Copier les fichiers buildés
COPY --from=builder /app/dist /usr/share/nginx/html

# Configuration Nginx
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### Configuration Nginx
```nginx
# nginx.conf
user nginx;
worker_processes auto;

events {
    worker_connections 1024;
}

http {
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;
    
    # Compression
    gzip on;
    gzip_vary on;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/javascript
        application/xml+rss
        application/json;

    server {
        listen 80;
        server_name localhost;
        root /usr/share/nginx/html;
        index index.html;

        # Gestion SPA (Single Page Application)
        location / {
            try_files $uri $uri/ /index.html;
        }

        # Cache des assets statiques
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }

        # Pas de cache pour index.html
        location = /index.html {
            add_header Cache-Control "no-cache, no-store, must-revalidate";
        }

        # Proxy API (si nécessaire)
        location /api/ {
            proxy_pass http://backend:3000/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }
    }
}
```

### Docker Compose
```yaml
# docker-compose.yml
version: '3.8'

services:
  cmdb-web:
    build: .
    ports:
      - "80:80"
    environment:
      - NGINX_HOST=localhost
      - NGINX_PORT=80
    depends_on:
      - cmdb-api
    restart: unless-stopped

  cmdb-api:
    image: cmdb-api:latest
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://...
    restart: unless-stopped

networks:
  default:
    driver: bridge
```

### Commandes Docker
```bash
# Build de l'image
docker build -t cmdb-web:latest .

# Lancement avec Docker
docker run -d -p 80:80 --name cmdb-web cmdb-web:latest

# Lancement avec Docker Compose
docker-compose up -d
```

---

## 🌐 Déploiement en Production

### Serveur Web (Apache/Nginx)

#### Configuration Apache
```apache
<VirtualHost *:80>
    ServerName cmdb.example.com
    DocumentRoot /var/www/cmdb-web
    
    # Gestion SPA
    <Directory /var/www/cmdb-web>
        Options -Indexes
        AllowOverride All
        Require all granted
        
        # Réécriture pour SPA
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>
    
    # Cache des assets
    <LocationMatch "\.(js|css|png|jpg|jpeg|gif|ico|svg)$">
        ExpiresActive On
        ExpiresDefault "access plus 1 year"
    </LocationMatch>
</VirtualHost>
```

#### Configuration Nginx
```nginx
server {
    listen 80;
    server_name cmdb.example.com;
    root /var/www/cmdb-web;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Déploiement avec CI/CD

#### GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '20'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Run tests
      run: npm run test:e2e
    
    - name: Build for production
      run: npm run build
      env:
        VITE_API_URL: ${{ secrets.API_BASE_URL }}
        VITE_AUTH_MODE: keycloak
        
    - name: Deploy to server
      uses: appleboy/scp-action@v0.1.4
      with:
        host: ${{ secrets.HOST }}
        username: ${{ secrets.USERNAME }}
        key: ${{ secrets.SSH_KEY }}
        source: "dist/*"
        target: "/var/www/cmdb-web"
```

---

## 🔧 Maintenance et Monitoring

### Scripts de Maintenance
```bash
# Mise à jour des dépendances
npm update

# Audit de sécurité
npm audit fix

# Nettoyage
npm run clean

# Vérification TypeScript
npm run typecheck

# Linting
npm run lint
```

### Monitoring
```bash
# Vérification de santé
curl -f http://localhost/api/health

# Métriques de performance
curl http://localhost/api/metrics

# Logs d'application
docker logs cmdb-web
```

### Sauvegarde
```bash
# Sauvegarde de la configuration
tar -czf cmdb-web-config.tar.gz .env nginx.conf

# Sauvegarde des assets personnalisés
tar -czf cmdb-web-assets.tar.gz public/custom/
```

---

## 🛠️ Dépannage

### Problèmes Courants

#### Erreur de Build
```bash
# Nettoyer le cache
rm -rf node_modules package-lock.json
npm install

# Vérifier les variables d'environnement
npm run build -- --debug
```

#### Problèmes d'API
```bash
# Vérifier la connectivité
curl -v http://localhost:3000/api/health

# Vérifier les CORS
curl -H "Origin: http://localhost:5173" \
     -H "Access-Control-Request-Method: GET" \
     -H "Access-Control-Request-Headers: X-Requested-With" \
     -X OPTIONS \
     http://localhost:3000/api/
```

#### Problèmes d'Authentification
```bash
# Mode debug pour Keycloak
VITE_LOG_LEVEL=debug npm run dev

# Vérifier la configuration
echo $VITE_KEYCLOAK_URL
```

### Logs et Debugging
```bash
# Logs de développement
npm run dev -- --debug

# Logs de build
npm run build -- --verbose

# Logs Docker
docker logs -f cmdb-web
```

---

## 📊 Performance et Optimisation

### Métriques Cibles
- **First Load** : < 3 secondes
- **Navigation** : < 1 seconde
- **Bundle Principal** : < 1.5 MB
- **Cache Hit Rate** : > 90%

### Optimisations Activées
- **Code Splitting** : Lazy loading par fonctionnalité
- **Tree Shaking** : Suppression du code mort
- **Minification** : JS, CSS, HTML optimisés
- **Compression Gzip** : Réduction de 70% des tailles
- **Cache Stratégique** : Assets avec versioning

### Monitoring Performance
```bash
# Analyse du bundle
npm run build:analyze

# Test Lighthouse
npm run lighthouse

# Tests de charge
npm run load-test
```

---

Cette documentation couvre l'installation, la configuration et le déploiement complets de l'interface CMDB. Pour toute question spécifique, consultez la documentation technique ou l'équipe de développement.