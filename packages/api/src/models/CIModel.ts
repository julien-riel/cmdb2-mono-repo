import {
  ConfigurationItem,
  CICreateRequest,
  CIUpdateRequest,
  CIQueryFilters,
  CIHistory,
  CIAttributeDefinition,
  CIClass,
  CIEnvironment,
} from '../types/ci';
import { HistoryContext } from '../types/history';
import { CIQueryOperations } from './operations/CIQueryOperations';
import { CIBasicOperations } from './operations/CIBasicOperations';
import { CIHistoryOperations } from './operations/CIHistoryOperations';
import { CIMetadataOperations } from './operations/CIMetadataOperations';

/**
 * Main CI Model that delegates operations to specialized operation classes
 */
export class CIModel {
  // Query operations
  static async findAll(filters: CIQueryFilters = {}): Promise<{ items: ConfigurationItem[]; total: number }> {
    return CIQueryOperations.findAll(filters);
  }

  static async findById(ciId: number): Promise<ConfigurationItem | null> {
    return CIQueryOperations.findById(ciId);
  }

  // CRUD operations
  static async create(data: CICreateRequest, historyContext?: HistoryContext): Promise<ConfigurationItem> {
    return CIBasicOperations.create(data, historyContext);
  }

  static async update(
    ciId: number,
    data: CIUpdateRequest,
    historyContext?: HistoryContext,
  ): Promise<ConfigurationItem> {
    return CIBasicOperations.update(ciId, data, historyContext);
  }

  static async delete(ciId: number, historyContext?: HistoryContext): Promise<boolean> {
    return CIBasicOperations.delete(ciId, historyContext);
  }

  // History operations
  static async getHistory(ciId: number, limit: number = 50): Promise<CIHistory[]> {
    return CIHistoryOperations.getHistory(ciId, limit);
  }

  // Metadata operations
  static async getClasses(): Promise<CIClass[]> {
    return CIMetadataOperations.getClasses();
  }

  static async getEnvironments(): Promise<CIEnvironment[]> {
    return CIMetadataOperations.getEnvironments();
  }

  static async getAttributeDefinitions(classId: number): Promise<CIAttributeDefinition[]> {
    return CIMetadataOperations.getAttributeDefinitions(classId);
  }
}
