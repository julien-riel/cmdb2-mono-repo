import {
  ClassModel,
  ClassCreateRequest,
  ClassUpdateRequest,
  AttributeCreateRequest,
  AttributeUpdateRequest,
} from '../models/ClassModel';
import { CIClass, CIAttributeDefinition } from '../types/ci';
import { validateStringId } from '../utils/validation';

export class ClassService {
  /**
   * Récupère toutes les classes
   */
  static async getAllClasses(): Promise<CIClass[]> {
    return await ClassModel.findAll();
  }

  /**
   * Récupère une classe par son ID
   */
  static async getClassById(classId: string): Promise<CIClass | null> {
    const numericClassId = validateStringId(classId, 'Class ID');
    return await ClassModel.findById(numericClassId);
  }

  /**
   * Récupère une classe par son nom
   */
  static async getClassByName(name: string): Promise<CIClass | null> {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new Error('Nom de classe invalide');
    }

    return await ClassModel.findByName(name.trim());
  }

  /**
   * Crée une nouvelle classe
   */
  static async createClass(data: ClassCreateRequest): Promise<CIClass> {
    // Validation des données
    this.validateClassData(data);

    return await ClassModel.create(data);
  }

  /**
   * Met à jour une classe existante
   */
  static async updateClass(classId: string, data: ClassUpdateRequest): Promise<CIClass | null> {
    const numericClassId = validateStringId(classId, 'Class ID');

    // Validation des données si fournies
    if (Object.keys(data).length === 0) {
      throw new Error('Aucune donnée fournie pour la mise à jour');
    }

    this.validateClassUpdateData(data);

    return await ClassModel.update(numericClassId, data);
  }

  /**
   * Supprime une classe
   */
  static async deleteClass(classId: string): Promise<boolean> {
    const numericClassId = validateStringId(classId, 'Class ID');
    return await ClassModel.delete(numericClassId);
  }

  /**
   * Récupère les attributs d'une classe (uniquement les attributs directs)
   */
  static async getClassAttributes(classId: string): Promise<CIAttributeDefinition[]> {
    const numericClassId = validateStringId(classId, 'Class ID');
    return await ClassModel.getAttributes(numericClassId);
  }

  /**
   * Récupère tous les attributs d'une classe avec héritage
   */
  static async getClassAttributesWithInheritance(classId: string): Promise<CIAttributeDefinition[]> {
    const numericClassId = validateStringId(classId, 'Class ID');
    return await ClassModel.getAttributesWithInheritance(numericClassId);
  }

  /**
   * Ajoute un attribut à une classe
   */
  static async addClassAttribute(classId: string, data: AttributeCreateRequest): Promise<CIAttributeDefinition> {
    const numericClassId = validateStringId(classId, 'Class ID');
    this.validateAttributeData(data);
    return await ClassModel.addAttribute(numericClassId, data);
  }

  /**
   * Met à jour un attribut de classe
   */
  static async updateClassAttribute(
    attrId: string,
    data: AttributeUpdateRequest,
  ): Promise<CIAttributeDefinition | null> {
    const numericAttrId = validateStringId(attrId, 'Attribute ID');

    if (Object.keys(data).length === 0) {
      throw new Error('Aucune donnée fournie pour la mise à jour');
    }

    this.validateAttributeUpdateData(data);
    return await ClassModel.updateAttribute(numericAttrId, data);
  }

  /**
   * Supprime un attribut de classe
   */
  static async deleteClassAttribute(attrId: string): Promise<boolean> {
    const numericAttrId = validateStringId(attrId, 'Attribute ID');
    return await ClassModel.deleteAttribute(numericAttrId);
  }

  /**
   * Récupère la hiérarchie des classes
   */
  static async getClassHierarchy(): Promise<any[]> {
    return await ClassModel.getHierarchy();
  }

  /**
   * Valide les données de création d'une classe
   */
  private static validateClassData(data: ClassCreateRequest): void {
    if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
      throw new Error('Le nom de la classe est requis et doit être une chaîne non vide');
    }

    if (data.name.length > 100) {
      throw new Error('Le nom de la classe ne peut pas dépasser 100 caractères');
    }

    if (!data.name.match(/^[a-zA-Z][a-zA-Z0-9_]*$/)) {
      throw new Error(
        'Le nom de la classe doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores',
      );
    }

    if (data.description && (typeof data.description !== 'string' || data.description.length > 500)) {
      throw new Error('La description doit être une chaîne de moins de 500 caractères');
    }

    if (data.is_abstract !== undefined && typeof data.is_abstract !== 'boolean') {
      throw new Error('Le champ is_abstract doit être un booléen');
    }

    // Les validations d'ID sont maintenant gérées par validateStringId
  }

  /**
   * Valide les données de mise à jour d'une classe
   */
  private static validateClassUpdateData(data: ClassUpdateRequest): void {
    if (data.name !== undefined) {
      if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
        throw new Error('Le nom de la classe doit être une chaîne non vide');
      }

      if (data.name.length > 100) {
        throw new Error('Le nom de la classe ne peut pas dépasser 100 caractères');
      }

      if (!data.name.match(/^[a-zA-Z][a-zA-Z0-9_]*$/)) {
        throw new Error(
          'Le nom de la classe doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores',
        );
      }
    }

    if (data.description !== undefined && data.description !== null) {
      if (typeof data.description !== 'string' || data.description.length > 500) {
        throw new Error('La description doit être une chaîne de moins de 500 caractères');
      }
    }

    if (data.is_abstract !== undefined && typeof data.is_abstract !== 'boolean') {
      throw new Error('Le champ is_abstract doit être un booléen');
    }

    // Les validations d'ID sont maintenant gérées par validateStringId
  }

  /**
   * Valide les données de création d'un attribut
   */
  private static validateAttributeData(data: AttributeCreateRequest): void {
    if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
      throw new Error("Le nom de l'attribut est requis et doit être une chaîne non vide");
    }

    if (data.name.length > 100) {
      throw new Error("Le nom de l'attribut ne peut pas dépasser 100 caractères");
    }

    if (!data.name.match(/^[a-zA-Z][a-zA-Z0-9_]*$/)) {
      throw new Error(
        "Le nom de l'attribut doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores",
      );
    }

    const validDataTypes = [
      'string',
      'text',
      'int',
      'numeric',
      'bool',
      'date',
      'timestamp',
      'json',
      'ref',
      'inet',
      'cidr',
    ];
    if (!data.data_type || !validDataTypes.includes(data.data_type)) {
      throw new Error(`Le type de données doit être l'un de: ${validDataTypes.join(', ')}`);
    }

    if (data.is_required !== undefined && typeof data.is_required !== 'boolean') {
      throw new Error('Le champ is_required doit être un booléen');
    }

    if (data.is_multi !== undefined && typeof data.is_multi !== 'boolean') {
      throw new Error('Le champ is_multi doit être un booléen');
    }

    if (data.allowed_values !== undefined) {
      if (!Array.isArray(data.allowed_values)) {
        throw new Error('allowed_values doit être un tableau');
      }
      if (data.allowed_values.some(val => typeof val !== 'string')) {
        throw new Error('Toutes les valeurs autorisées doivent être des chaînes');
      }
    }

    if (data.units !== undefined && data.units !== null) {
      if (typeof data.units !== 'string' || data.units.length > 50) {
        throw new Error('Les unités doivent être une chaîne de moins de 50 caractères');
      }
    }

    if (data.description !== undefined && data.description !== null) {
      if (typeof data.description !== 'string' || data.description.length > 500) {
        throw new Error('La description doit être une chaîne de moins de 500 caractères');
      }
    }
  }

  /**
   * Valide les données de mise à jour d'un attribut
   */
  private static validateAttributeUpdateData(data: AttributeUpdateRequest): void {
    if (data.name !== undefined) {
      if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
        throw new Error("Le nom de l'attribut doit être une chaîne non vide");
      }

      if (data.name.length > 100) {
        throw new Error("Le nom de l'attribut ne peut pas dépasser 100 caractères");
      }

      if (!data.name.match(/^[a-zA-Z][a-zA-Z0-9_]*$/)) {
        throw new Error(
          "Le nom de l'attribut doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores",
        );
      }
    }

    if (data.data_type !== undefined) {
      const validDataTypes = [
        'string',
        'text',
        'int',
        'numeric',
        'bool',
        'date',
        'timestamp',
        'json',
        'ref',
        'inet',
        'cidr',
      ];
      if (!validDataTypes.includes(data.data_type)) {
        throw new Error(`Le type de données doit être l'un de: ${validDataTypes.join(', ')}`);
      }
    }

    if (data.is_required !== undefined && typeof data.is_required !== 'boolean') {
      throw new Error('Le champ is_required doit être un booléen');
    }

    if (data.is_multi !== undefined && typeof data.is_multi !== 'boolean') {
      throw new Error('Le champ is_multi doit être un booléen');
    }

    if (data.allowed_values !== undefined) {
      if (data.allowed_values !== null && !Array.isArray(data.allowed_values)) {
        throw new Error('allowed_values doit être un tableau ou null');
      }
      if (data.allowed_values && data.allowed_values.some(val => typeof val !== 'string')) {
        throw new Error('Toutes les valeurs autorisées doivent être des chaînes');
      }
    }

    if (data.units !== undefined && data.units !== null) {
      if (typeof data.units !== 'string' || data.units.length > 50) {
        throw new Error('Les unités doivent être une chaîne de moins de 50 caractères');
      }
    }

    if (data.description !== undefined && data.description !== null) {
      if (typeof data.description !== 'string' || data.description.length > 500) {
        throw new Error('La description doit être une chaîne de moins de 500 caractères');
      }
    }
  }
}
