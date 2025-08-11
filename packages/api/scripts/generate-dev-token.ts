/**
 * Script pour générer des tokens JWT de développement
 * Usage: ts-node scripts/generate-dev-token.ts [type]
 * Types: admin, user, readonly
 */

/* eslint-disable no-console */

import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Générer une paire de clés RSA pour le développement
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem',
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem',
  },
});

// Profils de tokens prédéfinis
const tokenProfiles = {
  admin: {
    sub: 'dev-admin-001',
    name: 'Administrateur Test',
    email: 'admin@cmdb.local',
    preferred_username: 'admin.test',
    given_name: 'Admin',
    family_name: 'Test',
    roles: ['cmdb-admin', 'cmdb-user'],
    scope: 'openid profile email',
    groups: ['CMDB-Administrators', 'CMDB-Users'],
  },
  user: {
    sub: 'dev-user-001',
    name: 'Utilisateur Test',
    email: 'user@cmdb.local',
    preferred_username: 'user.test',
    given_name: 'User',
    family_name: 'Test',
    roles: ['cmdb-user'],
    scope: 'openid profile email',
    groups: ['CMDB-Users'],
  },
  readonly: {
    sub: 'dev-readonly-001',
    name: 'Lecteur Test',
    email: 'readonly@cmdb.local',
    preferred_username: 'readonly.test',
    given_name: 'Reader',
    family_name: 'Test',
    roles: ['cmdb-readonly'],
    scope: 'openid profile',
    groups: ['CMDB-Readers'],
  },
};

function generateDevToken(profileType: keyof typeof tokenProfiles = 'user'): string {
  const profile = tokenProfiles[profileType];

  if (!profile) {
    throw new Error(`Profil inconnu: ${profileType}. Profils disponibles: ${Object.keys(tokenProfiles).join(', ')}`);
  }

  // Claims communs
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    ...profile,
    iss: 'http://localhost:8080/realms/cmdb', // Issuer Keycloak local
    aud: 'cmdb-api', // Audience = notre API
    exp: now + 60 * 60 * 24, // Expire dans 24h
    iat: now, // Issued at
    nbf: now, // Not before
    jti: crypto.randomUUID(), // JWT ID unique
    typ: 'Bearer',
    azp: 'cmdb-api', // Authorized party
    session_state: crypto.randomUUID(),
    realm_access: {
      roles: profile.roles,
    },
    resource_access: {
      'cmdb-api': {
        roles: profile.roles,
      },
    },
  };

  // Signer le token avec la clé privée
  const token = jwt.sign(payload, privateKey, {
    algorithm: 'RS256',
    keyid: 'dev-key-001', // Key ID pour les tests
  });

  return token;
}

function generateJWKS(): object {
  // Extraire la clé publique au format JWK
  const publicKeyBuffer = Buffer.from(
    publicKey.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\r|\n/g, ''),
    'base64',
  );

  return {
    keys: [
      {
        kty: 'RSA',
        use: 'sig',
        kid: 'dev-key-001',
        alg: 'RS256',
        n: publicKeyBuffer.toString('base64url'),
        e: 'AQAB',
      },
    ],
  };
}

// Script principal
function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  try {
    switch (command) {
      case 'admin':
      case 'user':
      case 'readonly': {
        const token = generateDevToken(command);
        console.log('\n🔐 Token JWT de développement généré:');
        console.log('=====================================\n');
        console.log(`Profil: ${command}`);
        console.log(`Token: ${token}`);
        console.log('\n📋 Usage:');
        console.log(`curl -H "Authorization: Bearer ${token}" http://localhost:3000/api/health`);
        console.log('\n');
        break;
      }

      case 'jwks': {
        const jwks = generateJWKS();
        console.log('\n🔑 JWKS pour mock server:');
        console.log('========================\n');
        console.log(JSON.stringify(jwks, null, 2));
        console.log('\n');
        break;
      }

      case 'keys':
        console.log('\n🔑 Clés de développement:');
        console.log('========================\n');
        console.log('Clé privée:');
        console.log(privateKey);
        console.log('\nClé publique:');
        console.log(publicKey);
        console.log('\n');
        break;

      case 'all':
        console.log('\n🔐 Tous les tokens de développement:');
        console.log('====================================\n');

        Object.keys(tokenProfiles).forEach(profile => {
          const token = generateDevToken(profile as keyof typeof tokenProfiles);
          console.log(`${profile.toUpperCase()}:`);
          console.log(`${token}\n`);
        });
        break;

      case 'help':
      default:
        console.log('\n📖 Générateur de tokens JWT de développement');
        console.log('===========================================\n');
        console.log('Usage: ts-node scripts/generate-dev-token.ts [commande]\n');
        console.log('Commandes disponibles:');
        console.log('  admin     - Génère un token administrateur');
        console.log('  user      - Génère un token utilisateur standard');
        console.log('  readonly  - Génère un token lecture seule');
        console.log('  all       - Génère tous les types de tokens');
        console.log('  jwks      - Génère le JWKS pour mock server');
        console.log('  keys      - Affiche les clés privée/publique');
        console.log('  help      - Affiche cette aide\n');
        console.log('Exemple:');
        console.log('  ts-node scripts/generate-dev-token.ts admin\n');
        break;
    }
  } catch (error) {
    console.error('❌ Erreur:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

// Exporter les fonctions pour une utilisation programmatique
export { generateDevToken, generateJWKS, tokenProfiles };

// Exécuter le script si appelé directement
if (require.main === module) {
  main();
}
