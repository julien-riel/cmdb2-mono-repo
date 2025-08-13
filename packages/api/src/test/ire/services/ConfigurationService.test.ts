/**
 * Tests d'intégration pour ConfigurationService
 * Sprint 2 - Configuration et chargement des règles
 */

import { ConfigurationService } from '../../../ire/services/ConfigurationService';
import { DatabaseConnection } from '../../../config/database';
import { IREConfigFile, LoadConfigOptions } from '../../../ire/types/config';
import { setupTestDatabase, cleanupTestDatabase } from '../../setup/setup';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('ConfigurationService Integration Tests', () => {
  let db: DatabaseConnection;
  let configService: ConfigurationService;
  let testDbName: string;
  let tempConfigFile: string;

  beforeAll(async () => {
    testDbName = `test_config_service_${Date.now()}`;
    db = await setupTestDatabase(testDbName);
    configService = new ConfigurationService(db);
  });

  afterAll(async () => {
    await cleanupTestDatabase(testDbName);
    if (tempConfigFile) {
      try {
        await fs.unlink(tempConfigFile);
      } catch (error) {
        // Fichier déjà supprimé
      }
    }
  });

  beforeEach(() => {
    // Nettoie le cache avant chaque test
    configService.clearCache();
  });

  describe('Configuration Loading', () => {
    test('should load configuration from valid YAML file', async () => {
      // Création d'un fichier de configuration temporaire
      const testConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: [
              {
                name: 'Server-Serial-Test',
                priority: 1,
                attributes: ['serial_number'],
                normalizers: {
                  serial_number: {
                    type: 'serial',
                    options: { case: 'upper', trim: true }
                  }
                },
                scope: 'global',
                description: 'Test rule for server identification'
              }
            ],
            reconciliation_policies: [
              {
                attribute: 'serial_number',
                strategy: 'never',
                description: 'Serial number should never be updated'
              }
            ]
          }
        }
      };

      tempConfigFile = path.join(os.tmpdir(), `test-config-${Date.now()}.yaml`);
      await fs.writeFile(tempConfigFile, JSON.stringify(testConfig), 'utf8');

      const options: LoadConfigOptions = {
        validate: true,
        merge_with_existing: false,
        backup_existing: false,
        dry_run: false
      };

      const result = await configService.loadConfigFromFile(tempConfigFile, options);

      expect(result.success).toBe(true);
      expect(result.loaded_classes).toBe(1);
      expect(result.loaded_rules).toBe(1);
      expect(result.loaded_policies).toBe(0); // Pas encore implémenté
      expect(result.errors).toBeUndefined();
    });

    test('should validate configuration before loading', async () => {
      const invalidConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'NonExistentClass': {
            identity_rules: [
              {
                name: 'Invalid-Rule',
                priority: 1,
                attributes: [], // Invalid: empty attributes
                description: 'Invalid rule'
              }
            ],
            reconciliation_policies: []
          }
        }
      };

      const result = await configService.loadConfig(invalidConfig, {
        validate: true,
        merge_with_existing: false,
        backup_existing: false,
        dry_run: false
      });

      expect(result.success).toBe(false);
      expect(result.validation_result).toBeDefined();
      expect(result.validation_result!.valid).toBe(false);
      expect(result.validation_result!.errors.length).toBeGreaterThan(0);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });

    test('should support dry-run mode', async () => {
      const testConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: [
              {
                name: 'Server-DryRun-Test',
                priority: 1,
                attributes: ['hostname'],
                description: 'Dry run test rule'
              }
            ],
            reconciliation_policies: []
          }
        }
      };

      // Mode dry-run
      const dryRunResult = await configService.loadConfig(testConfig, {
        validate: true,
        merge_with_existing: false,
        backup_existing: false,
        dry_run: true
      });

      expect(dryRunResult.success).toBe(true);
      expect(dryRunResult.loaded_classes).toBe(1);
      expect(dryRunResult.loaded_rules).toBe(1);

      // Vérification que rien n'a été réellement chargé
      const activeRules = await configService.getActiveRules(1); // Server class ID
      const dryRunRule = activeRules.find(rule => rule.name === 'Server-DryRun-Test');
      expect(dryRunRule).toBeUndefined();
    });
  });

  describe('Configuration Caching', () => {
    test('should cache configuration data', async () => {
      // Activation du cache
      configService.configureCaching(true, 60);

      // Premier appel - charge depuis la DB
      const start1 = Date.now();
      const config1 = await configService.getClassConfig(1, true);
      const time1 = Date.now() - start1;

      // Deuxième appel - doit utiliser le cache
      const start2 = Date.now();
      const config2 = await configService.getClassConfig(1, true);
      const time2 = Date.now() - start2;

      expect(config1).toEqual(config2);
      expect(time2).toBeLessThan(time1); // Cache doit être plus rapide
    });

    test('should respect cache TTL', async () => {
      // Configuration d'un TTL très court
      configService.configureCaching(true, 1); // 1 seconde

      const config1 = await configService.getClassConfig(1, true);
      
      // Attendre que le cache expire
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      const config2 = await configService.getClassConfig(1, true);
      
      // Les configurations doivent être identiques mais rechargées
      expect(config1).toEqual(config2);
    });

    test('should allow cache invalidation', async () => {
      configService.configureCaching(true, 300);

      await configService.getClassConfig(1, true);
      
      // Invalidation du cache
      configService.invalidateCache();
      
      // Le prochain appel doit recharger depuis la DB
      const config = await configService.getClassConfig(1, true);
      expect(config).toBeDefined();
    });

    test('should allow disabling cache', async () => {
      // Désactivation du cache
      configService.configureCaching(false);

      const start1 = Date.now();
      const config1 = await configService.getClassConfig(1, true);
      const time1 = Date.now() - start1;

      const start2 = Date.now();
      const config2 = await configService.getClassConfig(1, true);
      const time2 = Date.now() - start2;

      expect(config1).toEqual(config2);
      // Sans cache, les temps devraient être similaires
      expect(Math.abs(time2 - time1)).toBeLessThan(50);
    });
  });

  describe('Configuration Validation', () => {
    test('should validate configuration structure', async () => {
      const validConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: [
              {
                name: 'Valid-Rule',
                priority: 1,
                attributes: ['serial_number'],
                description: 'Valid rule'
              }
            ],
            reconciliation_policies: []
          }
        }
      };

      const result = await configService.validateConfig(validConfig);
      
      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    test('should detect missing required fields', async () => {
      const invalidConfig = {
        // version manquante
        global_config: {},
        classes: {}
      } as IREConfigFile;

      const result = await configService.validateConfig(invalidConfig);
      
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(e => e.path === 'version')).toBe(true);
    });

    test('should detect invalid references', async () => {
      const configWithInvalidClass: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'InvalidClassName9999': {
            identity_rules: [{
              name: 'Test-Rule',
              priority: 1,
              attributes: ['test'],
              description: 'Test'
            }],
            reconciliation_policies: []
          }
        }
      };

      const result = await configService.validateConfig(configWithInvalidClass);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.type === 'reference_error')).toBe(true);
    });

    test('should generate appropriate warnings', async () => {
      const configWithWarnings: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: [
              {
                name: 'Rule1',
                priority: -1, // Priorité négative - warning
                attributes: ['attr1'],
                description: 'Rule with negative priority'
              },
              {
                name: 'Rule2',
                priority: -1, // Priorité dupliquée - warning
                attributes: ['attr2'],
                description: 'Rule with duplicate priority'
              }
            ],
            reconciliation_policies: []
          }
        }
      };

      const result = await configService.validateConfig(configWithWarnings);
      
      expect(result.valid).toBe(true); // Valid mais avec warnings
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.type === 'best_practice')).toBe(true);
    });
  });

  describe('Configuration Statistics', () => {
    test('should generate configuration statistics', async () => {
      const stats = await configService.getConfigStats();
      
      expect(stats).toBeDefined();
      expect(typeof stats.total_classes).toBe('number');
      expect(typeof stats.total_identity_rules).toBe('number');
      expect(typeof stats.active_rules).toBe('number');
      expect(typeof stats.inactive_rules).toBe('number');
      expect(Array.isArray(stats.classes_without_rules)).toBe(true);
      expect(Array.isArray(stats.potential_conflicts)).toBe(true);
    });

    test('should track rules and classes correctly', async () => {
      // Charge une configuration test
      const testConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: [
              {
                name: 'Stats-Test-Rule-1',
                priority: 1,
                attributes: ['serial'],
                description: 'Test rule 1'
              },
              {
                name: 'Stats-Test-Rule-2',
                priority: 2,
                attributes: ['hostname'],
                description: 'Test rule 2'
              }
            ],
            reconciliation_policies: []
          }
        }
      };

      await configService.loadConfig(testConfig, {
        validate: true,
        merge_with_existing: true,
        backup_existing: false,
        dry_run: false
      });

      const stats = await configService.getConfigStats();
      
      expect(stats.total_identity_rules).toBeGreaterThanOrEqual(2);
      expect(stats.active_rules).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Performance Tests', () => {
    test('should load configuration efficiently', async () => {
      const largeConfig: IREConfigFile = {
        version: '1.0',
        global_config: {
          enabled: true,
          identification: {
            enabled: true,
            default_scope: 'global',
            max_ambiguous_results: 5,
            timeout_ms: 5000
          },
          reconciliation: {
            enabled: true,
            default_source_priority: 100,
            conflict_behavior: 'warn',
            timeout_ms: 10000
          },
          performance: {
            cache_enabled: true,
            cache_ttl_seconds: 300,
            batch_size: 100,
            max_parallel_operations: 10
          },
          monitoring: {
            metrics_enabled: true,
            detailed_logging: false,
            performance_tracking: true
          }
        },
        classes: {
          'Server': {
            identity_rules: Array.from({ length: 10 }, (_, i) => ({
              name: `Perf-Test-Rule-${i + 1}`,
              priority: i + 1,
              attributes: [`attr${i + 1}`],
              description: `Performance test rule ${i + 1}`
            })),
            reconciliation_policies: []
          }
        }
      };

      const start = Date.now();
      const result = await configService.loadConfig(largeConfig, {
        validate: true,
        merge_with_existing: false,
        backup_existing: false,
        dry_run: false
      });
      const loadTime = Date.now() - start;

      expect(result.success).toBe(true);
      expect(result.loaded_rules).toBe(10);
      expect(loadTime).toBeLessThan(1000); // Moins d'1 seconde pour charger 10 règles
    });

    test('should cache access efficiently', async () => {
      configService.configureCaching(true, 300);

      // Premier accès (chargement depuis DB)
      const start1 = Date.now();
      await configService.getActiveRules(1);
      const firstAccessTime = Date.now() - start1;

      // Accès suivants (depuis cache)
      const cacheAccessTimes: number[] = [];
      for (let i = 0; i < 5; i++) {
        const start = Date.now();
        await configService.getActiveRules(1);
        cacheAccessTimes.push(Date.now() - start);
      }

      const avgCacheTime = cacheAccessTimes.reduce((a, b) => a + b, 0) / cacheAccessTimes.length;
      
      expect(avgCacheTime).toBeLessThan(firstAccessTime);
      expect(avgCacheTime).toBeLessThan(10); // Cache très rapide
    });
  });
});