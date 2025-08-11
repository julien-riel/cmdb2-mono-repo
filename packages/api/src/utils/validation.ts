/**
 * Utilitaires de validation pour la normalisation des IDs
 *
 * Ce module fournit des fonctions pour valider et convertir les IDs
 * dans le cadre de la normalisation des types (string -> number pour DB)
 */

/**
 * Valide et convertit un ID string en number pour usage en base de données
 *
 * @param id - L'ID à valider (string)
 * @param fieldName - Nom du champ pour les messages d'erreur
 * @returns L'ID converti en number
 * @throws Error si l'ID est invalide
 */
export function validateStringId(id: string, fieldName: string = 'ID'): number {
  // Vérifier que c'est une string non-vide
  if (!id || typeof id !== 'string') {
    throw new Error(`${fieldName} invalide: doit être une chaîne non-vide`);
  }

  // Vérifier le format (uniquement des chiffres)
  if (!/^\d+$/.test(id)) {
    throw new Error(`${fieldName} invalide: doit contenir uniquement des chiffres`);
  }

  // Convertir en number
  const numId = parseInt(id, 10);

  // Vérifications supplémentaires
  if (isNaN(numId)) {
    throw new Error(`${fieldName} invalide: conversion impossible`);
  }

  if (numId <= 0) {
    throw new Error(`${fieldName} invalide: doit être un entier positif`);
  }

  if (!Number.isInteger(numId)) {
    throw new Error(`${fieldName} invalide: doit être un entier`);
  }

  // Vérifier la limite integer (2^31 - 1)
  if (numId > 2147483647) {
    throw new Error(`${fieldName} invalide: dépasse la limite maximum (${numId} > 2147483647)`);
  }

  return numId;
}

/**
 * Valide et convertit plusieurs IDs
 *
 * @param ids - Tableau d'IDs à valider
 * @param fieldName - Nom du champ pour les messages d'erreur
 * @returns Tableau des IDs convertis en numbers
 */
export function validateStringIds(ids: string[], fieldName: string = 'IDs'): number[] {
  if (!Array.isArray(ids)) {
    throw new Error(`${fieldName} invalide: doit être un tableau`);
  }

  return ids.map((id, index) => validateStringId(id, `${fieldName}[${index}]`));
}

/**
 * Valide un ID optionnel (peut être undefined/null)
 *
 * @param id - L'ID à valider (string | undefined | null)
 * @param fieldName - Nom du champ pour les messages d'erreur
 * @returns L'ID converti en number ou null si non fourni
 */
export function validateOptionalStringId(id: string | undefined | null, fieldName: string = 'ID'): number | null {
  if (id === undefined || id === null || id === '') {
    return null;
  }

  return validateStringId(id, fieldName);
}

/**
 * Type guard pour vérifier si une valeur est un ID string valide
 *
 * @param value - Valeur à vérifier
 * @returns true si c'est un ID string valide
 */
export function isValidStringId(value: any): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  try {
    validateStringId(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Convertit un number ID en string pour les réponses API
 * Cette fonction est l'inverse de validateStringId
 *
 * @param id - L'ID number de la base de données
 * @returns L'ID formaté en string pour l'API
 */
export function formatIdForApi(id: number): string {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new Error(`ID de base de données invalide: ${id}`);
  }

  return id.toString();
}

/**
 * Convertit un tableau de number IDs en strings pour les réponses API
 *
 * @param ids - Tableau d'IDs numbers de la base de données
 * @returns Tableau des IDs formatés en strings pour l'API
 */
export function formatIdsForApi(ids: number[]): string[] {
  if (!Array.isArray(ids)) {
    throw new Error('IDs doit être un tableau');
  }

  return ids.map(id => formatIdForApi(id));
}

/**
 * Valide un ID string pour les filtres de requête (preserve la string)
 * Cette fonction valide la format mais retourne la string pour usage dans les filtres
 *
 * @param id - L'ID à valider (string)
 * @param fieldName - Nom du champ pour les messages d'erreur
 * @returns L'ID validé en string
 * @throws Error si l'ID est invalide
 */
export function validateStringIdForFilter(id: string, fieldName: string = 'ID'): string {
  // Utilise la validation existante pour vérifier le format
  validateStringId(id, fieldName);
  // Retourne la string originale
  return id;
}

/**
 * Valide un ID optionnel pour les filtres de requête (preserve la string)
 *
 * @param id - L'ID à valider (string | undefined | null)
 * @param fieldName - Nom du champ pour les messages d'erreur
 * @returns L'ID validé en string ou undefined si non fourni
 */
export function validateOptionalStringIdForFilter(
  id: string | undefined | null,
  fieldName: string = 'ID',
): string | undefined {
  if (id === undefined || id === null || id === '') {
    return undefined;
  }

  return validateStringIdForFilter(id, fieldName);
}
