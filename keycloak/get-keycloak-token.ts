/**
 * Script pour obtenir des tokens JWT réels depuis Keycloak
 * Usage: ts-node scripts/get-keycloak-token.ts [username] [password]
 */

/* eslint-disable no-console */

import https from 'https';
import http from 'http';

interface KeycloakTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_expires_in: number;
  refresh_token: string;
  token_type: string;
  'not-before-policy': number;
  session_state: string;
  scope: string;
}

interface TokenRequest {
  username: string;
  password: string;
  grantType?: string;
  clientId?: string;
  realm?: string;
  keycloakUrl?: string;
}

// Configuration par défaut
const DEFAULT_CONFIG = {
  keycloakUrl: 'http://localhost:8080',
  realm: 'cmdb',
  clientId: 'cmdb-api',
  grantType: 'password',
};

// Utilisateurs prédéfinis
const PREDEFINED_USERS = {
  admin: { username: 'admin.test', password: 'admin123' },
  user: { username: 'user.test', password: 'user123' },
  readonly: { username: 'readonly.test', password: 'readonly123' },
};

/**
 * Effectue une requête HTTP
 */
function makeRequest(
  url: string,
  data: string,
  headers: Record<string, string>,
  method: string = 'POST',
): Promise<string> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const client = isHttps ? https : http;

    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: method,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(data),
        ...headers,
      },
    };

    const req = client.request(options, res => {
      let responseData = '';

      res.on('data', chunk => {
        responseData += chunk;
      });

      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
          resolve(responseData);
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${responseData}`));
        }
      });
    });

    req.on('error', err => {
      reject(err);
    });

    req.write(data);
    req.end();
  });
}

/**
 * Obtient un token depuis Keycloak
 */
async function getKeycloakToken(request: TokenRequest): Promise<KeycloakTokenResponse> {
  const config = { ...DEFAULT_CONFIG, ...request };

  const tokenUrl = `${config.keycloakUrl}/realms/${config.realm}/protocol/openid-connect/token`;

  const formData = new URLSearchParams({
    username: request.username,
    password: request.password,
    grant_type: config.grantType,
    client_id: config.clientId,
  }).toString();

  try {
    const response = await makeRequest(tokenUrl, formData, {});
    return JSON.parse(response) as KeycloakTokenResponse;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Erreur lors de l'obtention du token: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Décode un token JWT (sans vérification)
 */
function decodeJWT(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Token JWT invalide');
    }

    const payload = parts[1];
    const decoded = Buffer.from(payload, 'base64url').toString('utf8');
    return JSON.parse(decoded);
  } catch (error) {
    throw new Error('Impossible de décoder le token JWT');
  }
}

/**
 * Formate l'affichage d'un token
 */
function displayToken(tokenResponse: KeycloakTokenResponse, userType: string) {
  const decoded = decodeJWT(tokenResponse.access_token);

  console.log(`\n🔐 Token JWT Keycloak (${userType}):`);
  console.log('='.repeat(50));
  console.log(`\nUtilisateur: ${decoded.preferred_username || decoded.sub}`);
  console.log(`Nom: ${decoded.name || 'N/A'}`);
  console.log(`Email: ${decoded.email || 'N/A'}`);
  console.log(`Rôles: ${(decoded.realm_access?.roles || []).join(', ')}`);
  console.log(`Groupes: ${(decoded.groups || []).join(', ')}`);
  console.log(`Expire dans: ${Math.floor(tokenResponse.expires_in / 60)} minutes`);
  console.log(`\nToken:`);
  console.log(tokenResponse.access_token);
  console.log(`\n📋 Usage:`);
  console.log(`curl -H "Authorization: Bearer ${tokenResponse.access_token}" http://localhost:3000/api/health`);
  console.log('');
}

/**
 * Teste la connectivité avec Keycloak
 */
async function testKeycloakConnectivity(keycloakUrl: string = DEFAULT_CONFIG.keycloakUrl): Promise<boolean> {
  try {
    const realmUrl = `${keycloakUrl}/realms/${DEFAULT_CONFIG.realm}`;
    await makeRequest(realmUrl, '', {}, 'GET');
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Script principal
 */
async function main() {
  const args = process.argv.slice(2);

  try {
    // Vérifier la connectivité avec Keycloak
    console.log('🔍 Vérification de la connectivité avec Keycloak...');
    const isKeycloakReady = await testKeycloakConnectivity();

    if (!isKeycloakReady) {
      console.log("❌ Keycloak n'est pas accessible sur http://localhost:8080");
      console.log('💡 Assurez-vous que Keycloak est démarré avec: npm run keycloak:start');
      process.exit(1);
    }

    console.log('✅ Keycloak est accessible\n');

    if (args.length === 0 || args[0] === 'help') {
      console.log('📖 Obtention de tokens JWT depuis Keycloak');
      console.log('==========================================\n');
      console.log('Usage: ts-node scripts/get-keycloak-token.ts [utilisateur] [mot_de_passe]');
      console.log('       ts-node scripts/get-keycloak-token.ts [profil_prédéfini]\n');
      console.log('Profils prédéfinis:');
      console.log('  admin     - admin.test / admin123');
      console.log('  user      - user.test / user123');
      console.log('  readonly  - readonly.test / readonly123\n');
      console.log('Exemples:');
      console.log('  ts-node scripts/get-keycloak-token.ts admin');
      console.log('  ts-node scripts/get-keycloak-token.ts admin.test admin123\n');
      return;
    }

    let username: string;
    let password: string;
    let userType: string;

    if (args.length === 1 && args[0] in PREDEFINED_USERS) {
      // Utiliser un profil prédéfini
      const profile = PREDEFINED_USERS[args[0] as keyof typeof PREDEFINED_USERS];
      username = profile.username;
      password = profile.password;
      userType = args[0];
    } else if (args.length === 2) {
      // Utiliser les paramètres fournis
      username = args[0];
      password = args[1];
      userType = 'custom';
    } else {
      console.error('❌ Paramètres invalides. Utilisez: ts-node scripts/get-keycloak-token.ts help');
      process.exit(1);
    }

    console.log(`🔑 Obtention du token pour: ${username}`);

    const tokenResponse = await getKeycloakToken({ username, password });
    displayToken(tokenResponse, userType);
  } catch (error) {
    console.error('❌ Erreur:', error instanceof Error ? error.message : error);
    console.log('\n💡 Suggestions:');
    console.log('  - Vérifiez que Keycloak est démarré: npm run keycloak:start');
    console.log('  - Vérifiez que le realm CMDB est configuré: npm run keycloak:setup');
    console.log('  - Vérifiez les identifiants utilisateur');
    process.exit(1);
  }
}

// Exporter les fonctions pour une utilisation programmatique
export { getKeycloakToken, decodeJWT, testKeycloakConnectivity };

// Exécuter le script si appelé directement
if (require.main === module) {
  main();
}
