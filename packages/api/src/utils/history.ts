/**
 * Utilitaires pour l'historisation des entités
 * Support pour l'extraction et la comparaison des données
 */

import { ConfigurationItem } from '../types/ci';
import { CIRelation } from '../types/relations';

/**
 * Champs à exclure de l'historisation (métadonnées techniques)
 */
const CI_EXCLUDED_FIELDS = ['created_at', 'updated_at'];
const RELATION_EXCLUDED_FIELDS = ['created_at', 'updated_at'];

/**
 * Extrait les champs pertinents d'un CI pour l'historisation
 */
export function extractCIRelevantFields(ci: ConfigurationItem): any {
  const result: any = {};

  // Champs de base du CI
  const baseFields = ['ci_id', 'class_id', 'name', 'external_key', 'status', 'env_id', 'org_id'];

  for (const field of baseFields) {
    if (ci[field as keyof ConfigurationItem] !== undefined && !CI_EXCLUDED_FIELDS.includes(field)) {
      result[field] = ci[field as keyof ConfigurationItem];
    }
  }

  // Attributs si présents
  if (ci.attributes && Array.isArray(ci.attributes)) {
    result.attributes = {};
    for (const attr of ci.attributes) {
      if (attr.value !== null && attr.value !== undefined) {
        result.attributes[attr.name] = {
          value: attr.value,
          data_type: attr.data_type,
          is_multi: attr.is_multi,
        };
      }
    }
  }

  return result;
}

/**
 * Compare deux objets et retourne les différences
 */
export function computeDiff(
  oldEntity: any,
  newEntity: any,
): {
  changed_fields: string[];
  old_values: any;
  new_values: any;
} {
  const changedFields: string[] = [];
  const oldValues: any = {};
  const newValues: any = {};

  // Combiner toutes les clés des deux objets
  const allKeys = new Set([...Object.keys(oldEntity || {}), ...Object.keys(newEntity || {})]);

  for (const key of allKeys) {
    const oldValue = oldEntity?.[key];
    const newValue = newEntity?.[key];

    // Comparaison deep pour les objets complexes
    if (!deepEqual(oldValue, newValue)) {
      changedFields.push(key);
      oldValues[key] = oldValue;
      newValues[key] = newValue;
    }
  }

  return {
    changed_fields: changedFields,
    old_values: oldValues,
    new_values: newValues,
  };
}

/**
 * Formate les données d'historisation pour le stockage JSON
 */
export function formatHistoryData(changes: any): any {
  if (!changes) {
    return null;
  }

  // Nettoyer les valeurs undefined/null pour réduire la taille JSON
  const cleaned = JSON.parse(
    JSON.stringify(changes, (key, value) => {
      if (value === undefined) {
        return null;
      }
      return value;
    }),
  );

  return cleaned;
}

/**
 * Comparaison profonde de deux valeurs
 */
function deepEqual(a: any, b: any): boolean {
  if (a === b) {
    return true;
  }

  if (a === null || b === null) {
    return a === b;
  }
  if (a === undefined || b === undefined) {
    return a === b;
  }

  if (typeof a !== typeof b) {
    return false;
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) {
        return false;
      }
    }
    return true;
  }

  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    if (keysA.length !== keysB.length) {
      return false;
    }

    for (const key of keysA) {
      if (!keysB.includes(key)) {
        return false;
      }
      if (!deepEqual(a[key], b[key])) {
        return false;
      }
    }
    return true;
  }

  return false;
}

/**
 * Vérifie si un changement est significatif (pas seulement des métadonnées)
 */
export function isSignificantChange(changedFields: string[]): boolean {
  // Filtrer les champs techniques qui ne sont pas significatifs pour l'historique métier
  const significantFields = changedFields.filter(field => !CI_EXCLUDED_FIELDS.includes(field));

  return significantFields.length > 0;
}

/**
 * Extrait l'état complet d'un CI tel qu'il doit être stocké dans l'historique
 */
export function extractCIStateForHistory(ci: ConfigurationItem | null): any {
  if (!ci) {
    return null;
  }

  return formatHistoryData(extractCIRelevantFields(ci));
}

/**
 * Extrait les champs pertinents d'une relation pour l'historisation
 */
export function extractRelationRelevantFields(relation: CIRelation): any {
  const result: any = {};

  // Champs de base de la relation
  const baseFields = [
    'rel_id',
    'rel_type_id',
    'src_ci_id',
    'dst_ci_id',
    'status',
    'valid_from',
    'valid_to',
    'discovered_by',
    'confidence',
  ];

  for (const field of baseFields) {
    if (relation[field as keyof CIRelation] !== undefined && !RELATION_EXCLUDED_FIELDS.includes(field)) {
      result[field] = relation[field as keyof CIRelation];
    }
  }

  // Informations enrichies (noms des CI et types) pour contexte
  const enrichedFields = ['rel_type_name', 'src_ci_name', 'dst_ci_name', 'src_class_name', 'dst_class_name'];

  for (const field of enrichedFields) {
    if (relation[field as keyof CIRelation] !== undefined) {
      result[field] = relation[field as keyof CIRelation];
    }
  }

  return result;
}

/**
 * Extrait l'état complet d'une relation tel qu'il doit être stocké dans l'historique
 */
export function extractRelationStateForHistory(relation: CIRelation | null): any {
  if (!relation) {
    return null;
  }

  return formatHistoryData(extractRelationRelevantFields(relation));
}
