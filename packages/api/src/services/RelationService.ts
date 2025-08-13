import { RelationModel } from '../models/RelationModel';
import { CIModel } from '../models/CIModel';
import { validateStringId, formatIdForApi } from '../utils/validation';
import {
  CIRelation,
  CIRelationType,
  CIRelationCreateRequest,
  CIRelationUpdateRequest,
  RelationQueryFilters,
  CIRelationGraph,
  RelationTypeCreateRequest,
  RelationTypeUpdateRequest,
} from '../types/relations';
import { HistoryContext } from '../types/history';
import { logger } from '../config/logger';

export class RelationService {
  /**
   * Récupère toutes les relations avec filtres et pagination
   */
  static async getAll(
    filters: RelationQueryFilters,
  ): Promise<{ data: CIRelation[]; total: number; page: number; limit: number; totalPages: number }> {
    try {
      const { items, total } = await RelationModel.findAll(filters);

      // Formatage des IDs pour l'API
      const formattedItems = items.map(item => ({
        ...item,
        rel_id: typeof item.rel_id === 'number' ? formatIdForApi(item.rel_id) : item.rel_id,
        rel_type_id: typeof item.rel_type_id === 'number' ? formatIdForApi(item.rel_type_id) : item.rel_type_id,
        src_ci_id: typeof item.src_ci_id === 'number' ? formatIdForApi(item.src_ci_id) : item.src_ci_id,
        dst_ci_id: typeof item.dst_ci_id === 'number' ? formatIdForApi(item.dst_ci_id) : item.dst_ci_id,
      }));

      const limit = filters.limit || 20;
      const offset = filters.offset || 0;
      const page = Math.floor(offset / limit) + 1;
      const totalPages = Math.ceil(total / limit);

      return {
        data: formattedItems,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (error) {
      logger.error('Erreur lors de la récupération des relations:', error);
      throw error;
    }
  }

  /**
   * Récupère une relation par son ID
   */
  static async getById(relId: string): Promise<CIRelation | null> {
    try {
      const numericRelId = validateStringId(relId, 'Relation ID');
      const relation = await RelationModel.findById(numericRelId);

      if (!relation) {
        return null;
      }

      // Formatage des IDs pour l'API
      return {
        ...relation,
        rel_id: typeof relation.rel_id === 'number' ? formatIdForApi(relation.rel_id) : relation.rel_id,
        rel_type_id:
          typeof relation.rel_type_id === 'number' ? formatIdForApi(relation.rel_type_id) : relation.rel_type_id,
        src_ci_id: typeof relation.src_ci_id === 'number' ? formatIdForApi(relation.src_ci_id) : relation.src_ci_id,
        dst_ci_id: typeof relation.dst_ci_id === 'number' ? formatIdForApi(relation.dst_ci_id) : relation.dst_ci_id,
      };
    } catch (error) {
      logger.error(`Erreur lors de la récupération de la relation ${relId}:`, error);
      throw error;
    }
  }

  /**
   * Récupère les relations d'un CI spécifique
   */
  static async getByCIId(ciId: string): Promise<CIRelationGraph> {
    try {
      const numericCiId = validateStringId(ciId, 'CI ID');
      const relationGraph = await RelationModel.findByCIId(numericCiId);

      // Formatage des IDs pour l'API
      const formatRelation = (rel: any) => ({
        ...rel,
        rel_id: typeof rel.rel_id === 'number' ? formatIdForApi(rel.rel_id) : rel.rel_id,
        rel_type_id: typeof rel.rel_type_id === 'number' ? formatIdForApi(rel.rel_type_id) : rel.rel_type_id,
        src_ci_id: typeof rel.src_ci_id === 'number' ? formatIdForApi(rel.src_ci_id) : rel.src_ci_id,
        dst_ci_id: typeof rel.dst_ci_id === 'number' ? formatIdForApi(rel.dst_ci_id) : rel.dst_ci_id,
      });

      return {
        ...relationGraph,
        ci_id: typeof relationGraph.ci_id === 'number' ? formatIdForApi(relationGraph.ci_id) : relationGraph.ci_id,
        outgoing_relations: relationGraph.outgoing_relations.map(formatRelation),
        incoming_relations: relationGraph.incoming_relations.map(formatRelation),
      };
    } catch (error) {
      logger.error(`Erreur lors de la récupération des relations du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Crée une nouvelle relation entre deux CI
   */
  static async create(data: CIRelationCreateRequest, historyContext?: HistoryContext): Promise<CIRelation> {
    try {
      // Validation des données
      this.validateCreateData(data);

      // Vérifier que les CI existent
      const [srcCI, dstCI] = await Promise.all([
        CIModel.findById(validateStringId(data.src_ci_id, 'Source CI ID')),
        CIModel.findById(validateStringId(data.dst_ci_id, 'Destination CI ID')),
      ]);

      if (!srcCI) {
        throw new Error('CI source non trouvé');
      }

      if (!dstCI) {
        throw new Error('CI destination non trouvé');
      }

      // Vérifier que le type de relation existe
      const relationType = await RelationModel.getRelationTypeById(
        validateStringId(data.rel_type_id, 'Relation Type ID'),
      );
      if (!relationType) {
        throw new Error('Type de relation non trouvé');
      }

      // Vérifier la compatibilité des classes si définie dans le type de relation
      if (relationType.src_class_id && srcCI.class_id !== relationType.src_class_id) {
        throw new Error("Le CI source n'est pas compatible avec ce type de relation");
      }

      if (relationType.dst_class_id && dstCI.class_id !== relationType.dst_class_id) {
        throw new Error("Le CI destination n'est pas compatible avec ce type de relation");
      }

      // Vérifier les contraintes de cardinalité
      await this.validateCardinality(data, relationType);

      const newRelation = await RelationModel.create(data, historyContext);

      // Formatage des IDs pour l'API
      const formattedRelation = {
        ...newRelation,
        rel_id: typeof newRelation.rel_id === 'number' ? formatIdForApi(newRelation.rel_id) : newRelation.rel_id,
        rel_type_id:
          typeof newRelation.rel_type_id === 'number'
            ? formatIdForApi(newRelation.rel_type_id)
            : newRelation.rel_type_id,
        src_ci_id:
          typeof newRelation.src_ci_id === 'number' ? formatIdForApi(newRelation.src_ci_id) : newRelation.src_ci_id,
        dst_ci_id:
          typeof newRelation.dst_ci_id === 'number' ? formatIdForApi(newRelation.dst_ci_id) : newRelation.dst_ci_id,
      };

      logger.info(`Relation créée avec succès: ${formattedRelation.rel_id} - ${srcCI.name} -> ${dstCI.name}`, {
        userId: historyContext?.user_id,
        userName: historyContext?.user_name,
        requestId: historyContext?.request_id,
        relationId: formattedRelation.rel_id,
      });

      return formattedRelation;
    } catch (error) {
      logger.error('Erreur lors de la création de la relation:', error);
      throw error;
    }
  }

  /**
   * Met à jour une relation existante
   */
  static async update(relId: string, data: CIRelationUpdateRequest): Promise<CIRelation | null> {
    try {
      // Conversion et validation de l'ID
      const numericRelId = validateStringId(relId, 'Relation ID');

      // Vérifier que la relation existe
      const existingRelation = await RelationModel.findById(numericRelId);
      if (!existingRelation) {
        throw new Error('Relation non trouvée');
      }

      // Validation des données
      this.validateUpdateData(data);

      const updatedRelation = await RelationModel.update(numericRelId, data);

      if (!updatedRelation) {
        return null;
      }

      // Formatage des IDs pour l'API
      const formattedRelation = {
        ...updatedRelation,
        rel_id:
          typeof updatedRelation.rel_id === 'number' ? formatIdForApi(updatedRelation.rel_id) : updatedRelation.rel_id,
        rel_type_id:
          typeof updatedRelation.rel_type_id === 'number'
            ? formatIdForApi(updatedRelation.rel_type_id)
            : updatedRelation.rel_type_id,
        src_ci_id:
          typeof updatedRelation.src_ci_id === 'number'
            ? formatIdForApi(updatedRelation.src_ci_id)
            : updatedRelation.src_ci_id,
        dst_ci_id:
          typeof updatedRelation.dst_ci_id === 'number'
            ? formatIdForApi(updatedRelation.dst_ci_id)
            : updatedRelation.dst_ci_id,
      };

      logger.info(`Relation mise à jour avec succès: ${formattedRelation.rel_id}`);
      return formattedRelation;
    } catch (error) {
      logger.error(`Erreur lors de la mise à jour de la relation ${relId}:`, error);
      throw error;
    }
  }

  /**
   * Supprime une relation
   */
  static async delete(relId: string): Promise<boolean> {
    try {
      // Conversion et validation de l'ID
      const numericRelId = validateStringId(relId, 'Relation ID');

      // Vérifier que la relation existe
      const existingRelation = await RelationModel.findById(numericRelId);
      if (!existingRelation) {
        throw new Error('Relation non trouvée');
      }

      const deleted = await RelationModel.delete(numericRelId);

      if (deleted) {
        logger.info(`Relation supprimée avec succès: ${numericRelId}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Erreur lors de la suppression de la relation ${relId}:`, error);
      throw error;
    }
  }

  /**
   * Récupère tous les types de relations
   */
  static async getRelationTypes(): Promise<CIRelationType[]> {
    try {
      const relationTypes = await RelationModel.getRelationTypes();

      // Formatage des IDs pour l'API
      return relationTypes.map(relType => ({
        ...relType,
        rel_type_id:
          typeof relType.rel_type_id === 'number' ? formatIdForApi(relType.rel_type_id) : relType.rel_type_id,
        src_class_id: relType.src_class_id
          ? typeof relType.src_class_id === 'number'
            ? formatIdForApi(relType.src_class_id)
            : relType.src_class_id
          : undefined,
        dst_class_id: relType.dst_class_id
          ? typeof relType.dst_class_id === 'number'
            ? formatIdForApi(relType.dst_class_id)
            : relType.dst_class_id
          : undefined,
      }));
    } catch (error) {
      logger.error('Erreur lors de la récupération des types de relations:', error);
      throw error;
    }
  }

  /**
   * Récupère un type de relation par son ID
   */
  static async getRelationTypeById(relTypeId: string): Promise<CIRelationType | null> {
    try {
      const numericRelTypeId = validateStringId(relTypeId, 'Relation Type ID');
      const relationType = await RelationModel.getRelationTypeById(numericRelTypeId);

      if (!relationType) {
        return null;
      }

      // Formatage des IDs pour l'API
      return {
        ...relationType,
        rel_type_id:
          typeof relationType.rel_type_id === 'number'
            ? formatIdForApi(relationType.rel_type_id)
            : relationType.rel_type_id,
        src_class_id: relationType.src_class_id
          ? typeof relationType.src_class_id === 'number'
            ? formatIdForApi(relationType.src_class_id)
            : relationType.src_class_id
          : undefined,
        dst_class_id: relationType.dst_class_id
          ? typeof relationType.dst_class_id === 'number'
            ? formatIdForApi(relationType.dst_class_id)
            : relationType.dst_class_id
          : undefined,
      };
    } catch (error) {
      logger.error(`Erreur lors de la récupération du type de relation ${relTypeId}:`, error);
      throw error;
    }
  }

  /**
   * Crée un nouveau type de relation
   */
  static async createRelationType(data: RelationTypeCreateRequest): Promise<CIRelationType> {
    try {
      // Validation des données
      this.validateRelationTypeData(data);

      // Vérifier que les classes existent (si spécifiées)
      if (data.src_class_id || data.dst_class_id) {
        const classes = await CIModel.getClasses();
        const classIds = classes.map(cls =>
          typeof cls.class_id === 'number' ? formatIdForApi(cls.class_id) : cls.class_id,
        );

        if (data.src_class_id && !classIds.includes(data.src_class_id)) {
          throw new Error('Classe source non trouvée');
        }

        if (data.dst_class_id && !classIds.includes(data.dst_class_id)) {
          throw new Error('Classe destination non trouvée');
        }
      }

      // Vérifier l'unicité du nom
      const existingTypes = await RelationModel.getRelationTypes();
      const nameExists = existingTypes.some(type => type.name.toLowerCase() === data.name.toLowerCase());
      if (nameExists) {
        throw new Error('Un type de relation avec ce nom existe déjà');
      }

      const newRelationType = await RelationModel.createRelationType(data);

      // Formatage des IDs pour l'API
      const formattedRelationType = {
        ...newRelationType,
        rel_type_id:
          typeof newRelationType.rel_type_id === 'number'
            ? formatIdForApi(newRelationType.rel_type_id)
            : newRelationType.rel_type_id,
        src_class_id: newRelationType.src_class_id
          ? typeof newRelationType.src_class_id === 'number'
            ? formatIdForApi(newRelationType.src_class_id)
            : newRelationType.src_class_id
          : undefined,
        dst_class_id: newRelationType.dst_class_id
          ? typeof newRelationType.dst_class_id === 'number'
            ? formatIdForApi(newRelationType.dst_class_id)
            : newRelationType.dst_class_id
          : undefined,
      };

      logger.info(
        `Type de relation créé avec succès: ${formattedRelationType.rel_type_id} - ${formattedRelationType.name}`,
      );
      return formattedRelationType;
    } catch (error) {
      logger.error('Erreur lors de la création du type de relation:', error);
      throw error;
    }
  }

  /**
   * Met à jour un type de relation existant
   */
  static async updateRelationType(relTypeId: string, data: RelationTypeUpdateRequest): Promise<CIRelationType | null> {
    try {
      // Conversion et validation de l'ID
      const numericRelTypeId = validateStringId(relTypeId, 'Relation Type ID');

      // Vérifier que le type de relation existe
      const existingType = await RelationModel.getRelationTypeById(numericRelTypeId);
      if (!existingType) {
        return null;
      }

      // Validation des données
      this.validateRelationTypeUpdateData(data);

      // Vérifier que les classes existent (si spécifiées)
      if (data.src_class_id || data.dst_class_id) {
        const classes = await CIModel.getClasses();
        const classIds = classes.map(cls =>
          typeof cls.class_id === 'number' ? formatIdForApi(cls.class_id) : cls.class_id,
        );

        if (data.src_class_id && !classIds.includes(data.src_class_id)) {
          throw new Error('Classe source non trouvée');
        }
        if (data.dst_class_id && !classIds.includes(data.dst_class_id)) {
          throw new Error('Classe destination non trouvée');
        }
      }

      // Vérifier l'unicité du nom (si le nom est modifié)
      if (data.name && data.name !== existingType.name) {
        const existingTypes = await RelationModel.getRelationTypes();
        const nameExists = existingTypes.some(
          type =>
            parseInt(type.rel_type_id) !== numericRelTypeId && type.name.toLowerCase() === data.name!.toLowerCase(),
        );
        if (nameExists) {
          throw new Error('Un type de relation avec ce nom existe déjà');
        }
      }

      const updatedRelationType = await RelationModel.updateRelationType(numericRelTypeId, data);

      if (!updatedRelationType) {
        return null;
      }

      // Formatage des IDs pour l'API
      const formattedRelationType = {
        ...updatedRelationType,
        rel_type_id:
          typeof updatedRelationType.rel_type_id === 'number'
            ? formatIdForApi(updatedRelationType.rel_type_id)
            : updatedRelationType.rel_type_id,
        src_class_id: updatedRelationType.src_class_id
          ? typeof updatedRelationType.src_class_id === 'number'
            ? formatIdForApi(updatedRelationType.src_class_id)
            : updatedRelationType.src_class_id
          : undefined,
        dst_class_id: updatedRelationType.dst_class_id
          ? typeof updatedRelationType.dst_class_id === 'number'
            ? formatIdForApi(updatedRelationType.dst_class_id)
            : updatedRelationType.dst_class_id
          : undefined,
      };

      logger.info(
        `Type de relation mis à jour avec succès: ${formattedRelationType.rel_type_id} - ${formattedRelationType.name}`,
      );
      return formattedRelationType;
    } catch (error) {
      logger.error('Erreur lors de la mise à jour du type de relation:', error);
      throw error;
    }
  }

  /**
   * Supprime un type de relation
   */
  static async deleteRelationType(relTypeId: string): Promise<boolean> {
    try {
      // Conversion et validation de l'ID
      const numericRelTypeId = validateStringId(relTypeId, 'Relation Type ID');

      // Vérifier que le type de relation existe
      const existingType = await RelationModel.getRelationTypeById(numericRelTypeId);
      if (!existingType) {
        return false;
      }

      // Vérifier qu'il n'y a pas de relations utilisant ce type
      const relationsUsingType = await RelationModel.findAll({ rel_type_id: relTypeId, limit: 1 });
      if (relationsUsingType.items.length > 0) {
        throw new Error('Impossible de supprimer ce type de relation car il est utilisé par des relations existantes');
      }

      const deleted = await RelationModel.deleteRelationType(numericRelTypeId);

      if (deleted) {
        logger.info(`Type de relation supprimé avec succès: ${numericRelTypeId} - ${existingType.name}`);
      }

      return deleted;
    } catch (error) {
      logger.error(`Erreur lors de la suppression du type de relation ${relTypeId}:`, error);
      throw error;
    }
  }

  /**
   * Trouve les relations transitives (relations des relations)
   */
  static async findTransitiveRelations(ciId: string, depth: number = 2): Promise<any> {
    try {
      // Conversion et validation de l'ID
      const numericCiId = validateStringId(ciId, 'CI ID');

      // Vérifier que le CI existe
      const ci = await CIModel.findById(numericCiId);
      if (!ci) {
        throw new Error('CI non trouvé');
      }

      // Récupérer les relations directes
      const directRelations = await RelationModel.findByCIId(numericCiId);

      if (depth <= 1) {
        return directRelations;
      }

      // Pour la profondeur 2 et plus, implémenter une traversée récursive
      const visitedCIs = new Set<string>([ciId]);
      const allDiscoveredCIs = new Map<string, any>();
      
      // Breadth-first search pour chaque niveau de profondeur
      let currentLevelCIs = [ciId];
      
      for (let currentDepth = 1; currentDepth < depth; currentDepth++) {
        const nextLevelCIs: string[] = [];
        
        // Pour chaque CI du niveau actuel, récupérer ses relations
        for (const currentCiId of currentLevelCIs) {
          if (!allDiscoveredCIs.has(currentCiId)) {
            const currentCiIdNum = validateStringId(currentCiId, 'CI ID');
            const relations = await RelationModel.findByCIId(currentCiIdNum);
            allDiscoveredCIs.set(currentCiId, {
              ci_id: currentCiId,
              relations,
            });
            
            // Collecter les CIs connectés pour le niveau suivant
            const connectedCIs = [
              ...relations.outgoing_relations.map(rel => rel.dst_ci_id),
              ...relations.incoming_relations.map(rel => rel.src_ci_id),
            ];
            
            for (const connectedCiId of connectedCIs) {
              if (!visitedCIs.has(connectedCiId)) {
                visitedCIs.add(connectedCiId);
                nextLevelCIs.push(connectedCiId);
              }
            }
          }
        }
        
        currentLevelCIs = nextLevelCIs;
        
        // Si aucun nouveau CI trouvé, arrêter la traversée
        if (nextLevelCIs.length === 0) {
          break;
        }
      }

      // Convertir la map en tableau pour la compatibilité avec le format existant
      const transitiveRelations = Array.from(allDiscoveredCIs.values())
        .filter(item => item.ci_id !== ciId); // Exclure le CI central

      return {
        direct: directRelations,
        transitive: transitiveRelations,
      };
    } catch (error) {
      logger.error(`Erreur lors de la recherche des relations transitives du CI ${ciId}:`, error);
      throw error;
    }
  }

  /**
   * Validation des données de création de relation
   */
  private static validateCreateData(data: CIRelationCreateRequest): void {
    if (!data.rel_type_id) {
      throw new Error("L'ID du type de relation est requis");
    }

    if (!data.src_ci_id) {
      throw new Error("L'ID du CI source est requis");
    }

    if (!data.dst_ci_id) {
      throw new Error("L'ID du CI destination est requis");
    }

    if (data.src_ci_id === data.dst_ci_id) {
      throw new Error('Un CI ne peut pas avoir une relation avec lui-même');
    }

    if (data.confidence !== undefined && (data.confidence < 0 || data.confidence > 1)) {
      throw new Error('La confiance doit être entre 0 et 1');
    }
  }

  /**
   * Validation des données de mise à jour de relation
   */
  private static validateUpdateData(data: CIRelationUpdateRequest): void {
    if (data.confidence !== undefined && (data.confidence < 0 || data.confidence > 1)) {
      throw new Error('La confiance doit être entre 0 et 1');
    }
  }

  /**
   * Validation des données de type de relation
   */
  private static validateRelationTypeData(data: RelationTypeCreateRequest): void {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Le nom du type de relation est requis');
    }

    if (data.name.length > 255) {
      throw new Error('Le nom du type de relation ne peut pas dépasser 255 caractères');
    }

    // Les validations d'ID positif sont maintenant gérées par validateStringId
  }

  /**
   * Validation des données de mise à jour de type de relation
   */
  private static validateRelationTypeUpdateData(data: RelationTypeUpdateRequest): void {
    if (data.name !== undefined) {
      if (!data.name || data.name.trim().length === 0) {
        throw new Error('Le nom du type de relation ne peut pas être vide');
      }
      if (data.name.length > 255) {
        throw new Error('Le nom du type de relation ne peut pas dépasser 255 caractères');
      }
    }

    // Les validations d'ID positif sont maintenant gérées par validateStringId
  }

  /**
   * Valide les contraintes de cardinalité
   */
  private static async validateCardinality(data: CIRelationCreateRequest, relationType: CIRelationType): Promise<void> {
    if (!relationType.cardinality) {
      return; // Pas de contrainte
    }

    // Compter les relations existantes
    const existingRelations = await RelationModel.findAll({
      rel_type_id: data.rel_type_id,
      src_ci_id: data.src_ci_id,
    });

    switch (relationType.cardinality) {
      case '1:1':
        if (existingRelations.items.length > 0) {
          throw new Error('Cette relation 1:1 existe déjà');
        }
        break;
      case '1:N':
        // Pour 1:N, le côté "1" (source) ne peut avoir qu'une seule relation sortante de ce type
        if (existingRelations.items.length > 0) {
          throw new Error("Ce CI ne peut avoir qu'une seule relation sortante de ce type (1:N)");
        }
        break;
      case 'N:M':
        // N:M permet plusieurs relations, mais on vérifie qu'il n'y a pas de doublon exact
        /* eslint-disable no-case-declarations */
        const exactDuplicate = existingRelations.items.find(
          rel => rel.src_ci_id === data.src_ci_id && rel.dst_ci_id === data.dst_ci_id,
        );
        if (exactDuplicate) {
          throw new Error('Cette relation exacte existe déjà');
        }
        break;
    }
  }
}
