/**
 * Normalizers pour le système IRE
 * Fonctions de normalisation des données pour l'identification
 */

import { NormalizerConfig } from '../types/identity';

/**
 * Normalise un texte simple
 */
export function normalizeText(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let normalized = value;

  // Trim par défaut
  if (config?.trim !== false) {
    normalized = normalized.trim();
  }

  // Gestion de la casse
  switch (config?.case) {
    case 'lower':
      normalized = normalized.toLowerCase();
      break;
    case 'upper':
      normalized = normalized.toUpperCase();
      break;
    case 'preserve':
    default:
      // Ne rien faire
      break;
  }

  // Suppression des caractères spéciaux
  if (config?.removeSpecialChars) {
    normalized = normalized.replace(/[^\w\s]/gi, '');
  }

  return normalized;
}

/**
 * Normalise un FQDN (Fully Qualified Domain Name)
 */
export function normalizeFQDN(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let normalized = value.trim();

  // Conversion en minuscules (standard pour les FQDN)
  normalized = normalized.toLowerCase();

  // Suppression du point final s'il existe
  if (normalized.endsWith('.')) {
    normalized = normalized.slice(0, -1);
  }

  // Validation basique du format FQDN
  const fqdnPattern = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;
  if (!fqdnPattern.test(normalized)) {
    throw new Error(`Invalid FQDN format: ${value}`);
  }

  return normalized;
}

/**
 * Normalise un UUID
 */
export function normalizeUUID(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let normalized = value.trim();

  // Suppression des tirets et espaces pour validation
  const cleanUuid = normalized.replace(/[-\s]/g, '');

  // Validation du format UUID (32 caractères hexadécimaux)
  if (!/^[0-9a-fA-F]{32}$/.test(cleanUuid)) {
    throw new Error(`Invalid UUID format: ${value}`);
  }

  // Format canonique avec tirets
  if (config?.format === 'canonical' || !config?.format) {
    normalized = [
      cleanUuid.slice(0, 8),
      cleanUuid.slice(8, 12),
      cleanUuid.slice(12, 16),
      cleanUuid.slice(16, 20),
      cleanUuid.slice(20, 32)
    ].join('-');
  } else {
    normalized = cleanUuid;
  }

  // Conversion en minuscules par défaut
  if (config?.case !== 'upper' && config?.case !== 'preserve') {
    normalized = normalized.toLowerCase();
  } else if (config?.case === 'upper') {
    normalized = normalized.toUpperCase();
  }

  return normalized;
}

/**
 * Normalise une adresse MAC
 */
export function normalizeMAC(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let normalized = value.trim();

  // Suppression de tous les séparateurs
  normalized = normalized.replace(/[-:.\s]/g, '');

  // Validation du format (12 caractères hexadécimaux)
  if (!/^[0-9a-fA-F]{12}$/.test(normalized)) {
    throw new Error(`Invalid MAC address format: ${value}`);
  }

  // Conversion en minuscules par défaut
  if (config?.case !== 'upper' && config?.case !== 'preserve') {
    normalized = normalized.toLowerCase();
  } else if (config?.case === 'upper') {
    normalized = normalized.toUpperCase();
  }

  // Format avec séparateurs
  const format = config?.format || 'colon-separated';
  switch (format) {
    case 'colon-separated':
      return normalized.match(/.{1,2}/g)?.join(':') || normalized;
    case 'dash-separated':
      return normalized.match(/.{1,2}/g)?.join('-') || normalized;
    case 'dot-separated':
      return normalized.match(/.{1,4}/g)?.join('.') || normalized;
    case 'no-separator':
      return normalized;
    default:
      return normalized.match(/.{1,2}/g)?.join(':') || normalized;
  }
}

/**
 * Normalise un numéro de série
 */
export function normalizeSerial(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let normalized = value.trim();

  // Suppression des caractères spéciaux par défaut pour les numéros de série
  if (config?.removeSpecialChars !== false) {
    normalized = normalized.replace(/[^A-Za-z0-9]/g, '');
  }

  // Conversion en majuscules par défaut pour les numéros de série
  if (config?.case === 'lower') {
    normalized = normalized.toLowerCase();
  } else if (config?.case !== 'preserve') {
    normalized = normalized.toUpperCase();
  }

  return normalized;
}

/**
 * Normalise une adresse IP
 */
export function normalizeIP(value: string, config?: NormalizerConfig['options']): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  const trimmed = value.trim();

  // Détection IPv4 vs IPv6
  if (trimmed.includes(':')) {
    return normalizeIPv6(trimmed, config);
  } else {
    return normalizeIPv4(trimmed, config);
  }
}

/**
 * Normalise une adresse IPv4
 */
function normalizeIPv4(value: string, config?: NormalizerConfig['options']): string {
  const parts = value.split('.');
  
  if (parts.length !== 4) {
    throw new Error(`Invalid IPv4 format: ${value}`);
  }

  const normalizedParts = parts.map(part => {
    const num = parseInt(part, 10);
    if (isNaN(num) || num < 0 || num > 255) {
      throw new Error(`Invalid IPv4 octet: ${part}`);
    }
    return num.toString();
  });

  return normalizedParts.join('.');
}

/**
 * Normalise une adresse IPv6
 */
function normalizeIPv6(value: string, config?: NormalizerConfig['options']): string {
  let normalized = value.toLowerCase();

  // Validation basique IPv6
  const ipv6Pattern = /^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$/i;
  const expandedPattern = /^[0-9a-f]{4}(:[0-9a-f]{4}){7}$/i;

  // Expansion des "::" si présents
  if (normalized.includes('::')) {
    const parts = normalized.split('::');
    if (parts.length > 2) {
      throw new Error(`Invalid IPv6 format: ${value}`);
    }
    
    const leftParts = parts[0] ? parts[0].split(':').filter(p => p !== '') : [];
    const rightParts = parts[1] ? parts[1].split(':').filter(p => p !== '') : [];
    const missingParts = 8 - leftParts.length - rightParts.length;
    
    const expandedParts = [
      ...leftParts.map(p => p.padStart(4, '0')),
      ...Array(missingParts).fill('0000'),
      ...rightParts.map(p => p.padStart(4, '0'))
    ];
    
    normalized = expandedParts.join(':');
  }

  // Validation du format étendu
  if (!expandedPattern.test(normalized)) {
    throw new Error(`Invalid IPv6 format: ${value}`);
  }

  // Normalisation finale - suppression des zéros de tête
  if (config?.format === 'canonical' || !config?.format) {
    return normalized.split(':').map(part => 
      part.replace(/^0+/, '') || '0'
    ).join(':');
  }

  return normalized;
}

/**
 * Factory function pour appliquer un normalizer selon sa configuration
 */
export function applyNormalizer(value: string, config: NormalizerConfig): string {
  try {
    switch (config.type) {
      case 'text':
        return normalizeText(value, config.options);
      case 'fqdn':
        return normalizeFQDN(value, config.options);
      case 'uuid':
        return normalizeUUID(value, config.options);
      case 'mac':
        return normalizeMAC(value, config.options);
      case 'serial':
        return normalizeSerial(value, config.options);
      case 'ip':
        return normalizeIP(value, config.options);
      default:
        throw new Error(`Unknown normalizer type: ${(config as any).type}`);
    }
  } catch (error) {
    // Re-throw avec plus de contexte
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Normalization failed for type ${config.type}: ${message}`);
  }
}

/**
 * Applique plusieurs normalizers sur un objet de données
 */
export function applyNormalizers(
  data: Record<string, any>, 
  normalizersConfig: Record<string, NormalizerConfig>
): Record<string, string> {
  const normalized: Record<string, string> = {};

  for (const [attributeName, config] of Object.entries(normalizersConfig)) {
    const value = data[attributeName];
    
    if (value !== undefined && value !== null) {
      try {
        normalized[attributeName] = applyNormalizer(String(value), config);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        throw new Error(`Failed to normalize attribute '${attributeName}': ${message}`);
      }
    }
  }

  return normalized;
}