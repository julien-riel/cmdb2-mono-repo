import { Request } from 'express';
import { HistoryContext } from './history';

/**
 * Configuration OIDC pour l'authentification JWT
 */
export interface OIDCConfig {
  issuer: string; // ex: https://login.microsoftonline.com/<tenant>/v2.0
  jwksUri: string; // ex: https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
  audience: string; // client_id de votre application
  algorithms: string[]; // ['RS256']
  cacheTtl?: number; // TTL du cache JWKS en secondes
}

/**
 * Utilisateur authentifié extrait du token JWT
 * Basé sur les claims standards OIDC/OAuth2
 */
export interface AuthenticatedUser {
  sub: string; // ID utilisateur unique (subject)
  name?: string; // Nom d'affichage complet
  email?: string; // Adresse email
  preferred_username?: string; // Nom d'utilisateur préféré
  given_name?: string; // Prénom
  family_name?: string; // Nom de famille
  roles?: string[]; // Rôles/groupes de l'utilisateur
  scope?: string; // Scopes OAuth accordés
  iss?: string; // Issuer du token
  aud?: string; // Audience du token
  exp?: number; // Timestamp d'expiration
  iat?: number; // Timestamp d'émission
  nbf?: number; // Not before timestamp
  jti?: string; // JWT ID unique
  azp?: string; // Authorized party
  session_state?: string; // État de session (pour certains IdP)
}

/**
 * Extension de la Request Express avec les informations d'authentification
 */
export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser; // Utilisateur authentifié
  token?: string; // Token JWT brut
  historyContext?: HistoryContext; // Contexte d'historisation enrichi
}

/**
 * Erreurs d'authentification spécifiques
 */
export class AuthenticationError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

export class UnauthorizedError extends AuthenticationError {
  constructor(message: string = 'Non autorisé') {
    super(message, 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AuthenticationError {
  constructor(message: string = 'Accès interdit') {
    super(message, 'FORBIDDEN');
    this.name = 'ForbiddenError';
  }
}

export class TokenExpiredError extends AuthenticationError {
  constructor(message: string = 'Token expiré') {
    super(message, 'TOKEN_EXPIRED');
    this.name = 'TokenExpiredError';
  }
}

export class InvalidTokenError extends AuthenticationError {
  constructor(message: string = 'Token invalide') {
    super(message, 'INVALID_TOKEN');
    this.name = 'InvalidTokenError';
  }
}

/**
 * Options pour l'extraction de token
 */
export interface TokenExtractionOptions {
  allowApiKey?: boolean; // Permettre l'utilisation de X-API-Key
  requireBearer?: boolean; // Exiger le préfixe "Bearer"
}

/**
 * Résultat de la validation d'un token
 */
export interface TokenValidationResult {
  valid: boolean;
  user?: AuthenticatedUser;
  error?: string;
  errorCode?: string;
}

/**
 * Configuration pour les endpoints publics (sans authentification)
 */
export interface PublicEndpointConfig {
  path: string;
  methods?: string[]; // Si non spécifié, toutes les méthodes sont publiques
}

/**
 * Guard function pour vérifier si un utilisateur a un rôle spécifique
 */
export function hasRole(user: AuthenticatedUser, role: string): boolean {
  return user.roles?.includes(role) ?? false;
}

/**
 * Guard function pour vérifier si un utilisateur a au moins un des rôles spécifiés
 */
export function hasAnyRole(user: AuthenticatedUser, roles: string[]): boolean {
  return roles.some(role => hasRole(user, role));
}

/**
 * Guard function pour vérifier si un utilisateur a tous les rôles spécifiés
 */
export function hasAllRoles(user: AuthenticatedUser, roles: string[]): boolean {
  return roles.every(role => hasRole(user, role));
}

/**
 * Extrait le nom d'affichage prioritaire de l'utilisateur
 */
export function getDisplayName(user: AuthenticatedUser): string {
  return (
    user.name ||
    user.preferred_username ||
    user.email ||
    `${user.given_name || ''} ${user.family_name || ''}`.trim() ||
    user.sub
  );
}

/**
 * Vérifie si le token est proche de l'expiration
 */
export function isTokenNearExpiry(user: AuthenticatedUser, thresholdMinutes: number = 5): boolean {
  if (!user.exp) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresIn = user.exp - now;
  const thresholdSeconds = thresholdMinutes * 60;

  return expiresIn <= thresholdSeconds;
}
