import { CIModel } from '../models/CIModel';
import { RelationModel } from '../models/RelationModel';
import {
  ConfigurationItem,
  CICreateRequest,
  CIUpdateRequest,
  CIQueryFilters,
  CIPaginatedResponse,
  CIHistory,
  CIClass,
  CIEnvironment,
  CIAttributeDefinition,
} from '../types/ci';
import { HistoryContext } from '../types/history';
import { logger } from '../config/logger';
import { validateStringId, validateOptionalStringId, formatIdForApi } from '../utils/validation';

export class CIService {
  /**
   * Récupère tous les CI avec filtres et pagination
   */
  static async getAll(filters: CIQueryFilters): Promise<CIPaginatedResponse> {
    try {
      const { items, total } = await CIModel.findAll(filters);
      const pagination = this.buildPaginationResponse(total, filters.limit, filters.offset);

      // Convertir les IDs numériques en strings pour l'API
      const convertedItems = items.map(item => ({
        ...item,
        ci_id: typeof item.ci_id === 'number' ? formatIdForApi(item.ci_id) : item.ci_id,
        class_id: typeof item.class_id === 'number' ? formatIdForApi(item.class_id) : item.class_id,
        env_id: item.env_id ? (typeof item.env_id === 'number' ? formatIdForApi(item.env_id) : item.env_id) : undefined,
        attributes: item.attributes,
      }));

      return {
        data: convertedItems,
        total,
        ...pagination,
      };
    } catch (error) {
      logger.error('Erreur lors de la récupération des CI:', error);
      throw error;
    }
  }

  /**
   * Récupère un CI par son ID
   */
  static async getById(ciId: string): Promise<ConfigurationItem | null> {
    try {
      const numericCiId = validateStringId(ciId, 'CI ID');
      const ci = await CIModel.findById(numericCiId);

      if (!ci) {
        return null;
      }

      // Convertir les IDs numériques en strings pour l'API
      return {
        ...ci,
        ci_id: typeof ci.ci_id === 'number' ? formatIdForApi(ci.ci_id) : ci.ci_id,
        class_id: typeof ci.class_id === 'number' ? formatIdForApi(ci.class_id) : ci.class_id,
        env_id: ci.env_id ? (typeof ci.env_id === 'number' ? formatIdForApi(ci.env_id) : ci.env_id) : undefined,
        attributes: ci.attributes,
      };
    } catch (error) {
      logger.error(`Erreur lors de la récupération du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Crée un nouveau CI
   */
  static async create(data: CICreateRequest, historyContext?: HistoryContext): Promise<ConfigurationItem> {
    try {
      // Validation des données
      this.validateCreateData(data);

      // Vérifier que la classe existe et n'est pas abstraite
      const numericClassId = validateStringId(data.class_id, 'Class ID');
      await this.validateClassForCreation(numericClassId);

      // Vérifier que l'environnement existe (si fourni)
      const numericEnvId = data.env_id ? validateStringId(data.env_id, 'Environment ID') : null;
      if (numericEnvId) {
        await this.validateEnvironmentExists(numericEnvId);
      }

      // Vérifier l'unicité du nom dans la classe
      await this.validateNameUniqueness(numericClassId, data.name);

      // Créer les données pour le modèle avec les IDs convertis
      const modelData = {
        ...data,
        class_id: formatIdForApi(numericClassId),
        env_id: numericEnvId ? formatIdForApi(numericEnvId) : undefined,
      };

      const newCI = await CIModel.create(modelData, historyContext);

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const resultCI = {
        ...newCI,
        ci_id: typeof newCI.ci_id === 'number' ? formatIdForApi(newCI.ci_id) : newCI.ci_id,
        class_id: typeof newCI.class_id === 'number' ? formatIdForApi(newCI.class_id) : newCI.class_id,
        env_id: newCI.env_id
          ? typeof newCI.env_id === 'number'
            ? formatIdForApi(newCI.env_id)
            : newCI.env_id
          : undefined,
        attributes: newCI.attributes,
      };

      logger.info(`CI créé avec succès: ${resultCI.ci_id} - ${resultCI.name}`, {
        userId: historyContext?.user_id,
        userName: historyContext?.user_name,
        requestId: historyContext?.request_id,
        ciId: resultCI.ci_id,
      });

      return resultCI;
    } catch (error) {
      logger.error('Erreur lors de la création du CI:', error);
      throw error;
    }
  }

  /**
   * Met à jour un CI existant
   */
  static async update(
    ciId: string,
    data: CIUpdateRequest,
    historyContext?: HistoryContext,
  ): Promise<ConfigurationItem> {
    try {
      // Conversion et validation des IDs
      const numericCiId = validateStringId(ciId, 'CI ID');
      const numericEnvId = validateOptionalStringId(data.env_id, 'Environment ID');

      // Vérifier que le CI existe
      const existingCI = await this.validateCIExists(numericCiId);

      // Validation des données
      this.validateUpdateData(data);

      // Vérifier que l'environnement existe (si fourni)
      if (numericEnvId) {
        await this.validateEnvironmentExists(numericEnvId);
      }

      // Vérifier l'unicité du nom dans la classe (si le nom change)
      if (data.name && data.name !== existingCI.name) {
        await this.validateNameUniqueness(existingCI.class_id as any, data.name, numericCiId);
      }

      // Créer les données pour le modèle avec les IDs convertis
      const modelData = {
        ...data,
        env_id: numericEnvId ? formatIdForApi(numericEnvId) : undefined,
      };

      const updatedCI = await CIModel.update(numericCiId, modelData, historyContext);

      if (!updatedCI) {
        throw new Error('Erreur lors de la mise à jour du CI');
      }

      // Convertir les IDs numériques en strings pour l'API
      const resultCI = {
        ...updatedCI,
        ci_id: typeof updatedCI.ci_id === 'number' ? formatIdForApi(updatedCI.ci_id) : updatedCI.ci_id,
        class_id: typeof updatedCI.class_id === 'number' ? formatIdForApi(updatedCI.class_id) : updatedCI.class_id,
        env_id: updatedCI.env_id
          ? typeof updatedCI.env_id === 'number'
            ? formatIdForApi(updatedCI.env_id)
            : updatedCI.env_id
          : undefined,
        attributes: updatedCI.attributes,
      };

      logger.info(`CI mis à jour avec succès: ${resultCI.ci_id} - ${resultCI.name}`, {
        userId: historyContext?.user_id,
        userName: historyContext?.user_name,
        requestId: historyContext?.request_id,
        ciId: resultCI.ci_id,
      });

      return resultCI;
    } catch (error) {
      logger.error(`Erreur lors de la mise à jour du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Supprime un CI
   */
  static async delete(ciId: string, historyContext?: HistoryContext): Promise<void> {
    try {
      // Conversion et validation de l'ID
      const numericCiId = validateStringId(ciId, 'CI ID');

      // Vérifier que le CI existe
      const existingCI = await this.validateCIExists(numericCiId);

      // Vérifier qu'il n'y a pas de relations actives
      await this.validateNoActiveRelations(numericCiId);

      const deleted = await CIModel.delete(numericCiId, historyContext);

      if (!deleted) {
        throw new Error('Erreur lors de la suppression du CI');
      }

      logger.info(`CI supprimé avec succès: ${numericCiId} - ${existingCI.name}`, {
        userId: historyContext?.user_id,
        userName: historyContext?.user_name,
        requestId: historyContext?.request_id,
        ciId: numericCiId,
      });
    } catch (error) {
      logger.error(`Erreur lors de la suppression du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Récupère l'historique d'un CI
   */
  static async getHistory(ciId: string, limit: number = 50): Promise<CIHistory[]> {
    try {
      // Conversion et validation de l'ID
      const numericCiId = validateStringId(ciId, 'CI ID');

      // Vérifier que le CI existe
      await this.validateCIExists(numericCiId);

      const history = await CIModel.getHistory(numericCiId, limit);

      // Convertir les IDs numériques en strings pour l'API
      return history.map(entry => ({
        ...entry,
        history_id: typeof entry.history_id === 'number' ? formatIdForApi(entry.history_id) : entry.history_id,
        ci_id: typeof entry.ci_id === 'number' ? formatIdForApi(entry.ci_id) : entry.ci_id,
      }));
    } catch (error) {
      logger.error(`Erreur lors de la récupération de l'historique du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Récupère toutes les classes CI
   */
  static async getClasses(): Promise<CIClass[]> {
    try {
      const classes = await CIModel.getClasses();

      // Convertir les IDs numériques en strings pour l'API
      return classes.map(cls => ({
        ...cls,
        class_id: typeof cls.class_id === 'number' ? formatIdForApi(cls.class_id) : cls.class_id,
        parent_class_id: cls.parent_class_id
          ? typeof cls.parent_class_id === 'number'
            ? formatIdForApi(cls.parent_class_id)
            : cls.parent_class_id
          : undefined,
      }));
    } catch (error) {
      logger.error('Erreur lors de la récupération des classes CI:', error);
      throw error;
    }
  }

  /**
   * Récupère tous les environnements
   */
  static async getEnvironments(): Promise<CIEnvironment[]> {
    try {
      const environments = await CIModel.getEnvironments();

      // Convertir les IDs numériques en strings pour l'API
      return environments.map(env => ({
        ...env,
        env_id: typeof env.env_id === 'number' ? formatIdForApi(env.env_id) : env.env_id,
      }));
    } catch (error) {
      logger.error('Erreur lors de la récupération des environnements:', error);
      throw error;
    }
  }

  /**
   * Récupère les définitions d'attributs d'une classe
   */
  static async getAttributeDefinitions(classId: string): Promise<CIAttributeDefinition[]> {
    try {
      // Conversion et validation de l'ID
      const numericClassId = validateStringId(classId, 'Class ID');

      // Vérifier que la classe existe
      await this.validateClassExists(numericClassId);

      const attributes = await CIModel.getAttributeDefinitions(numericClassId);

      // Convertir les IDs numériques en strings pour l'API
      return attributes.map(attr => ({
        ...attr,
        attr_id: typeof attr.attr_id === 'number' ? formatIdForApi(attr.attr_id) : attr.attr_id,
        class_id: typeof attr.class_id === 'number' ? formatIdForApi(attr.class_id) : attr.class_id,
      }));
    } catch (error) {
      logger.error(`Erreur lors de la récupération des attributs de la classe ${classId}:`, error);
      throw error;
    }
  }

  /**
   * Recherche de CI par texte
   */
  static async search(query: string, filters: Partial<CIQueryFilters> = {}): Promise<CIPaginatedResponse> {
    try {
      const searchFilters: CIQueryFilters = {
        ...filters,
        search: query,
        limit: filters.limit || 20,
        offset: filters.offset || 0,
      };

      return await this.getAll(searchFilters);
    } catch (error) {
      logger.error(`Erreur lors de la recherche de CI avec "${query}":`, error);
      throw error;
    }
  }

  /**
   * Validation des données de création
   */
  private static validateCreateData(data: CICreateRequest): void {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Le nom du CI est requis');
    }

    if (!data.class_id) {
      throw new Error("L'ID de classe est requis");
    }

    if (data.name.length > 255) {
      throw new Error('Le nom du CI ne peut pas dépasser 255 caractères');
    }

    if (data.external_key && data.external_key.length > 255) {
      throw new Error('La clé externe ne peut pas dépasser 255 caractères');
    }
  }

  /**
   * Validation des données de mise à jour
   */
  private static validateUpdateData(data: CIUpdateRequest): void {
    if (data.name !== undefined) {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error('Le nom du CI ne peut pas être vide');
      }
      if (data.name.length > 255) {
        throw new Error('Le nom du CI ne peut pas dépasser 255 caractères');
      }
    }

    if (data.external_key !== undefined && data.external_key && data.external_key.length > 255) {
      throw new Error('La clé externe ne peut pas dépasser 255 caractères');
    }
  }

  /**
   * Valide qu'un CI existe et le retourne
   */
  private static async validateCIExists(ciId: number): Promise<ConfigurationItem> {
    const ci = await CIModel.findById(ciId);
    if (!ci) {
      throw new Error('CI non trouvé');
    }
    return ci;
  }

  /**
   * Valide qu'une classe existe
   */
  private static async validateClassExists(classId: number): Promise<CIClass> {
    const classes = await CIModel.getClasses();
    const targetClass = classes.find(cls => (cls.class_id as any) === classId);
    if (!targetClass) {
      throw new Error('Classe CI non trouvée');
    }
    return targetClass;
  }

  /**
   * Valide qu'une classe existe et peut être utilisée pour créer un CI
   */
  private static async validateClassForCreation(classId: number): Promise<CIClass> {
    const targetClass = await this.validateClassExists(classId);
    if (targetClass.is_abstract) {
      throw new Error("Impossible de créer une instance d'une classe abstraite");
    }
    return targetClass;
  }

  /**
   * Valide qu'un environnement existe
   */
  private static async validateEnvironmentExists(envId: number): Promise<void> {
    const environments = await CIModel.getEnvironments();
    const envExists = environments.some(env => (env.env_id as any) === envId);
    if (!envExists) {
      throw new Error('Environnement non trouvé');
    }
  }

  /**
   * Valide l'unicité du nom dans une classe
   */
  private static async validateNameUniqueness(classId: number, name: string, excludeCiId?: number): Promise<void> {
    const existingCI = await CIModel.findAll({
      class_id: formatIdForApi(classId),
      name: name,
      limit: 1,
    });

    const duplicates = excludeCiId
      ? existingCI.items.filter(ci => (ci.ci_id as any) !== excludeCiId)
      : existingCI.items;

    if (duplicates.length > 0) {
      throw new Error('Un CI avec ce nom existe déjà dans cette classe');
    }
  }

  /**
   * Valide qu'un CI n'a pas de relations actives avant suppression
   */
  private static async validateNoActiveRelations(ciId: number): Promise<void> {
    // Vérifier les relations où le CI est source (toutes relations, pas seulement 'active')
    const sourceRelations = await RelationModel.findAll({
      src_ci_id: formatIdForApi(ciId),
      limit: 1,
    });

    if (sourceRelations.items.length > 0) {
      throw new Error('Impossible de supprimer le CI : il a des relations en tant que source');
    }

    // Vérifier les relations où le CI est destination
    const destRelations = await RelationModel.findAll({
      dst_ci_id: formatIdForApi(ciId),
      limit: 1,
    });

    if (destRelations.items.length > 0) {
      throw new Error('Impossible de supprimer le CI : il a des relations en tant que destination');
    }
  }

  /**
   * Construit la réponse de pagination
   */
  private static buildPaginationResponse(
    total: number,
    limit?: number,
    offset?: number,
  ): { page: number; limit: number; totalPages: number } {
    const validLimit = limit || 20;
    const validOffset = offset || 0;
    const page = Math.floor(validOffset / validLimit) + 1;
    const totalPages = Math.ceil(total / validLimit);

    return {
      page,
      limit: validLimit,
      totalPages,
    };
  }
}
