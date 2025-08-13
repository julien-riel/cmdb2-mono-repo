/**
 * Service de configuration IRE
 * Gère le chargement, la validation et le cache des règles d'identification
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { DatabaseConnection } from '../../config/database';
import { IREIdentityRuleModel } from '../models/IREIdentityRuleModel';
import { 
  IREConfig, 
  IREConfigFile, 
  ClassIREConfig,
  ConfigValidationResult,
  LoadConfigOptions,
  LoadConfigResult,
  ConfigStats,
  ConfigError,
  ConfigWarning
} from '../types/config';
import { IREIdentityRule } from '../types/identity';
import { IREReconciliationPolicy } from '../types/reconciliation';

export class ConfigurationService {
  private db: DatabaseConnection;
  private identityRuleModel: IREIdentityRuleModel;
  private configCache: Map<string, any> = new Map();
  private lastCacheUpdate: Date | null = null;
  private cacheEnabled: boolean = true;
  private cacheTTL: number = 300; // 5 minutes par défaut

  constructor(db: DatabaseConnection) {
    this.db = db;
    this.identityRuleModel = new IREIdentityRuleModel(db);
  }

  /**
   * Configure le service de cache
   */
  configureCaching(enabled: boolean, ttlSeconds: number = 300): void {
    this.cacheEnabled = enabled;
    this.cacheTTL = ttlSeconds;
    
    if (!enabled) {
      this.clearCache();
    }
  }

  /**
   * Charge la configuration depuis un fichier YAML/JSON
   */
  async loadConfigFromFile(
    filePath: string, 
    options: LoadConfigOptions = { validate: true, merge_with_existing: false, backup_existing: false, dry_run: false }
  ): Promise<LoadConfigResult> {
    try {
      // Lecture du fichier
      const fileContent = await fs.readFile(filePath, 'utf8');
      const config = this.parseConfigFile(fileContent, path.extname(filePath));

      return await this.loadConfig(config, options);
    } catch (error) {
      return {
        success: false,
        loaded_classes: 0,
        loaded_rules: 0,
        loaded_policies: 0,
        errors: [`Failed to read config file: ${error}`]
      };
    }
  }

  /**
   * Charge une configuration depuis un objet
   */
  async loadConfig(
    config: IREConfigFile, 
    options: LoadConfigOptions
  ): Promise<LoadConfigResult> {
    const result: LoadConfigResult = {
      success: false,
      loaded_classes: 0,
      loaded_rules: 0,
      loaded_policies: 0
    };

    try {
      // Validation si demandée
      if (options.validate) {
        const validation = await this.validateConfig(config);
        result.validation_result = validation;
        
        if (!validation.valid) {
          result.errors = validation.errors.map(e => e.message);
          return result;
        }
      }

      // Mode dry-run
      if (options.dry_run) {
        return await this.simulateConfigLoad(config, options);
      }

      // Backup si demandé
      if (options.backup_existing) {
        result.backup_id = await this.backupCurrentConfig();
      }

      // Chargement de la configuration
      const pool = this.db.getPool();
      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        // Chargement par classe
        for (const [className, classConfig] of Object.entries(config.classes)) {
          const classId = await this.resolveClassId(className, client);
          
          if (!classId) {
            throw new Error(`Class ${className} not found`);
          }

          // Filtrage par classe si spécifié
          if (options.class_filter && !options.class_filter.includes(classId)) {
            continue;
          }

          // Suppression des règles existantes si merge_with_existing est false
          if (!options.merge_with_existing) {
            await this.clearClassRules(classId, client);
          }

          // Chargement des règles d'identification
          for (const ruleConfig of classConfig.identity_rules) {
            await this.loadIdentityRule(classId, ruleConfig, client);
            result.loaded_rules++;
          }

          // Chargement des politiques de réconciliation
          for (const policyConfig of classConfig.reconciliation_policies) {
            await this.loadReconciliationPolicy(classId, policyConfig, client);
            result.loaded_policies++;
          }

          result.loaded_classes++;
        }

        await client.query('COMMIT');
        result.success = true;

        // Mise à jour du cache
        this.invalidateCache();

      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }

    } catch (error) {
      result.success = false;
      result.errors = result.errors || [];
      result.errors.push(`Configuration loading failed: ${error}`);
    }

    return result;
  }

  /**
   * Récupère la configuration pour une classe
   */
  async getClassConfig(classId: number, useCache: boolean = true): Promise<ClassIREConfig | null> {
    const cacheKey = `class_config_${classId}`;
    
    // Vérification du cache
    if (useCache && this.cacheEnabled && this.isCacheValid()) {
      const cached = this.configCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    try {
      // Récupération des règles d'identification
      const identityRules = await this.identityRuleModel.findAll({ class_id: classId });
      
      // Récupération des politiques de réconciliation (TODO: implement model)
      const reconciliationPolicies: IREReconciliationPolicy[] = [];

      // Récupération du nom de la classe
      const className = await this.getClassName(classId);

      const config: ClassIREConfig = {
        class_id: classId,
        class_name: className || `Class_${classId}`,
        identity_rules: identityRules,
        reconciliation_policies: reconciliationPolicies,
        config: {
          identification_enabled: identityRules.length > 0,
          reconciliation_enabled: reconciliationPolicies.length > 0
        }
      };

      // Mise en cache
      if (this.cacheEnabled) {
        this.configCache.set(cacheKey, config);
        this.lastCacheUpdate = new Date();
      }

      return config;
    } catch (error) {
      console.error(`Failed to get class config for ${classId}:`, error);
      return null;
    }
  }

  /**
   * Récupère les règles actives pour une classe
   */
  async getActiveRules(classId: number): Promise<IREIdentityRule[]> {
    const cacheKey = `active_rules_${classId}`;
    
    // Vérification du cache
    if (this.cacheEnabled && this.isCacheValid()) {
      const cached = this.configCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const rules = await this.identityRuleModel.findActiveRulesForClass(classId);
    
    // Mise en cache
    if (this.cacheEnabled) {
      this.configCache.set(cacheKey, rules);
      this.lastCacheUpdate = new Date();
    }

    return rules;
  }

  /**
   * Valide une configuration
   */
  async validateConfig(config: IREConfigFile): Promise<ConfigValidationResult> {
    const errors: ConfigError[] = [];
    const warnings: ConfigWarning[] = [];

    // Validation de la version
    if (!config.version) {
      errors.push({
        type: 'missing_required',
        path: 'version',
        message: 'Configuration version is required'
      });
    }

    // Validation de la configuration globale
    if (!config.global_config) {
      errors.push({
        type: 'missing_required',
        path: 'global_config',
        message: 'Global configuration is required'
      });
    }

    // Validation des classes
    for (const [className, classConfig] of Object.entries(config.classes || {})) {
      const basePath = `classes.${className}`;
      
      // Vérification de l'existence de la classe
      try {
        const classId = await this.resolveClassId(className);
        if (!classId) {
          errors.push({
            type: 'reference_error',
            path: basePath,
            message: `Class '${className}' not found in database`
          });
          continue;
        }
      } catch (error) {
        errors.push({
          type: 'reference_error',
          path: basePath,
          message: `Failed to validate class '${className}': ${error}`
        });
        continue;
      }

      // Validation des règles d'identification
      if (!classConfig.identity_rules || classConfig.identity_rules.length === 0) {
        warnings.push({
          type: 'best_practice',
          path: `${basePath}.identity_rules`,
          message: `Class '${className}' has no identity rules`,
          recommendation: 'Consider adding at least one identity rule'
        });
      }

      // Validation de chaque règle
      for (let i = 0; i < (classConfig.identity_rules?.length || 0); i++) {
        const rule = classConfig.identity_rules[i];
        const rulePath = `${basePath}.identity_rules[${i}]`;

        if (!rule.name) {
          errors.push({
            type: 'missing_required',
            path: `${rulePath}.name`,
            message: 'Rule name is required'
          });
        }

        if (!rule.attributes || rule.attributes.length === 0) {
          errors.push({
            type: 'missing_required',
            path: `${rulePath}.attributes`,
            message: 'Rule must have at least one attribute'
          });
        }

        if (rule.priority < 0) {
          warnings.push({
            type: 'best_practice',
            path: `${rulePath}.priority`,
            message: 'Negative priority values may cause unexpected behavior',
            recommendation: 'Use positive priority values'
          });
        }
      }

      // Vérification des priorités dupliquées
      const priorities = classConfig.identity_rules?.map(r => r.priority) || [];
      const duplicatePriorities = priorities.filter((p, i) => priorities.indexOf(p) !== i);
      
      if (duplicatePriorities.length > 0) {
        warnings.push({
          type: 'best_practice',
          path: `${basePath}.identity_rules`,
          message: `Class '${className}' has duplicate priorities: ${duplicatePriorities.join(', ')}`,
          recommendation: 'Use unique priorities for predictable rule ordering'
        });
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Génère des statistiques sur la configuration actuelle
   */
  async getConfigStats(): Promise<ConfigStats> {
    const pool = this.db.getPool();
    
    // Statistiques de base
    const [classesResult, rulesResult, activeRulesResult] = await Promise.all([
      pool.query('SELECT COUNT(*) as count FROM cmdb.ci_class'),
      pool.query('SELECT COUNT(*) as count FROM cmdb.ire_identity_rule'),
      pool.query('SELECT COUNT(*) as count FROM cmdb.ire_identity_rule WHERE is_active = true')
    ]);

    const totalClasses = parseInt(classesResult.rows[0].count);
    const totalRules = parseInt(rulesResult.rows[0].count);
    const activeRules = parseInt(activeRulesResult.rows[0].count);

    // Classes sans règles
    const classesWithoutRulesResult = await pool.query(`
      SELECT c.name 
      FROM cmdb.ci_class c 
      LEFT JOIN cmdb.ire_identity_rule r ON c.class_id = r.class_id 
      WHERE r.class_id IS NULL
    `);

    const classesWithoutRules = classesWithoutRulesResult.rows.map(row => row.name);

    return {
      total_classes: totalClasses,
      total_identity_rules: totalRules,
      total_reconciliation_policies: 0, // TODO: implement when reconciliation policies are added
      active_rules: activeRules,
      inactive_rules: totalRules - activeRules,
      classes_without_rules: classesWithoutRules,
      potential_conflicts: [] // TODO: implement conflict detection
    };
  }

  /**
   * Invalide le cache
   */
  invalidateCache(): void {
    this.configCache.clear();
    this.lastCacheUpdate = null;
  }

  /**
   * Vide le cache
   */
  clearCache(): void {
    this.configCache.clear();
    this.lastCacheUpdate = null;
  }

  // Méthodes privées

  private parseConfigFile(content: string, extension: string): IREConfigFile {
    try {
      if (extension === '.yaml' || extension === '.yml') {
        return yaml.load(content) as IREConfigFile;
      } else if (extension === '.json') {
        return JSON.parse(content);
      } else {
        throw new Error(`Unsupported file format: ${extension}`);
      }
    } catch (error) {
      throw new Error(`Failed to parse configuration file: ${error}`);
    }
  }

  private async simulateConfigLoad(config: IREConfigFile, options: LoadConfigOptions): Promise<LoadConfigResult> {
    const result: LoadConfigResult = {
      success: true,
      loaded_classes: 0,
      loaded_rules: 0,
      loaded_policies: 0
    };

    // Simulation du chargement
    for (const [className, classConfig] of Object.entries(config.classes)) {
      const classId = await this.resolveClassId(className);
      
      if (!classId) {
        result.errors = result.errors || [];
        result.errors.push(`Class ${className} not found`);
        continue;
      }

      if (options.class_filter && !options.class_filter.includes(classId)) {
        continue;
      }

      result.loaded_classes++;
      result.loaded_rules += classConfig.identity_rules?.length || 0;
      result.loaded_policies += classConfig.reconciliation_policies?.length || 0;
    }

    return result;
  }

  private async resolveClassId(className: string, client?: any): Promise<number | null> {
    const pool = client || this.db.getPool();
    
    const result = await pool.query(
      'SELECT class_id FROM cmdb.ci_class WHERE name = $1',
      [className]
    );
    
    return result.rows.length > 0 ? result.rows[0].class_id : null;
  }

  private async getClassName(classId: number): Promise<string | null> {
    const pool = this.db.getPool();
    
    const result = await pool.query(
      'SELECT name FROM cmdb.ci_class WHERE class_id = $1',
      [classId]
    );
    
    return result.rows.length > 0 ? result.rows[0].name : null;
  }

  private async clearClassRules(classId: number, client: any): Promise<void> {
    await client.query(
      'DELETE FROM cmdb.ire_identity_rule WHERE class_id = $1',
      [classId]
    );
  }

  private async loadIdentityRule(classId: number, ruleConfig: any, client: any): Promise<void> {
    const query = `
      INSERT INTO cmdb.ire_identity_rule (
        class_id, name, priority, is_active, attributes, normalizers, scope, scope_value, description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;

    const values = [
      classId,
      ruleConfig.name,
      ruleConfig.priority || 0,
      true, // active par défaut
      ruleConfig.attributes,
      JSON.stringify(ruleConfig.normalizers || {}),
      ruleConfig.scope || 'global',
      null, // scope_value
      ruleConfig.description || null
    ];

    await client.query(query, values);
  }

  private async loadReconciliationPolicy(classId: number, policyConfig: any, client: any): Promise<void> {
    // TODO: Implement when reconciliation policy table is created
    console.log(`Loading reconciliation policy for class ${classId}:`, policyConfig);
  }

  private async backupCurrentConfig(): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupId = `config_backup_${timestamp}`;
    
    // TODO: Implement configuration backup
    console.log(`Creating backup with ID: ${backupId}`);
    
    return backupId;
  }

  private isCacheValid(): boolean {
    if (!this.lastCacheUpdate) {
      return false;
    }
    
    const now = new Date();
    const cacheAge = (now.getTime() - this.lastCacheUpdate.getTime()) / 1000;
    
    return cacheAge < this.cacheTTL;
  }
}