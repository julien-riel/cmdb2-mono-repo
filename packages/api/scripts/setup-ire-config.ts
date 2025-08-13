#!/usr/bin/env npx ts-node

/**
 * Script de configuration initiale IRE
 * Configure les règles d'identification et politiques de réconciliation par défaut
 */

import * as path from 'path';
import { DatabaseConnection } from '../src/config/database';
import { ConfigurationService } from '../src/ire/services/ConfigurationService';
import { LoadConfigOptions } from '../src/ire/types/config';

async function main() {
  console.log('🚀 Configuration initiale IRE - Starting...');
  
  const args = process.argv.slice(2);
  const options = parseCommandLineArgs(args);
  
  let db: DatabaseConnection | null = null;
  
  try {
    // Connexion à la base de données
    console.log('📡 Connecting to database...');
    db = DatabaseConnection.getInstance();
    console.log('✅ Database connection established');
    
    // Création du service de configuration
    const configService = new ConfigurationService(db);
    
    // Configuration du cache
    configService.configureCaching(true, 300);
    
    // Chemin vers la configuration par défaut
    const configPath = path.join(__dirname, '..', 'src', 'ire', 'config', 'default-rules.yaml');
    console.log(`📂 Loading configuration from: ${configPath}`);
    
    // Options de chargement
    const loadOptions: LoadConfigOptions = {
      validate: true,
      merge_with_existing: options.merge,
      backup_existing: options.backup,
      dry_run: options.dryRun,
      class_filter: options.classes
    };
    
    // Validation préliminaire si demandée
    if (options.validateOnly) {
      console.log('🔍 Validation mode - checking configuration...');
      const result = await configService.loadConfigFromFile(configPath, {
        ...loadOptions,
        dry_run: true
      });
      
      if (result.validation_result) {
        console.log('\n📊 Validation Results:');
        console.log(`✅ Valid: ${result.validation_result.valid}`);
        
        if (result.validation_result.errors.length > 0) {
          console.log('\n❌ Errors:');
          result.validation_result.errors.forEach((error, i) => {
            console.log(`  ${i + 1}. ${error.path}: ${error.message}`);
          });
        }
        
        if (result.validation_result.warnings.length > 0) {
          console.log('\n⚠️  Warnings:');
          result.validation_result.warnings.forEach((warning, i) => {
            console.log(`  ${i + 1}. ${warning.path}: ${warning.message}`);
            if (warning.recommendation) {
              console.log(`     💡 ${warning.recommendation}`);
            }
          });
        }
      }
      
      if (!result.success) {
        console.error('\n❌ Configuration validation failed');
        if (result.errors) {
          result.errors.forEach(error => console.error(`   ${error}`));
        }
        process.exit(1);
      }
      
      console.log('\n✅ Configuration is valid!');
      return;
    }
    
    // Chargement de la configuration
    console.log(`🔄 Loading configuration... (dry-run: ${loadOptions.dry_run})`);
    const result = await configService.loadConfigFromFile(configPath, loadOptions);
    
    // Affichage des résultats
    console.log('\n📊 Load Results:');
    console.log(`✅ Success: ${result.success}`);
    console.log(`📁 Classes loaded: ${result.loaded_classes}`);
    console.log(`🎯 Rules loaded: ${result.loaded_rules}`);
    console.log(`🔄 Policies loaded: ${result.loaded_policies}`);
    
    if (result.backup_id) {
      console.log(`💾 Backup created: ${result.backup_id}`);
    }
    
    if (result.validation_result && result.validation_result.warnings.length > 0) {
      console.log('\n⚠️  Warnings:');
      result.validation_result.warnings.forEach((warning, i) => {
        console.log(`  ${i + 1}. ${warning.path}: ${warning.message}`);
      });
    }
    
    if (!result.success) {
      console.error('\n❌ Configuration loading failed:');
      if (result.errors) {
        result.errors.forEach(error => console.error(`   ${error}`));
      }
      process.exit(1);
    }
    
    // Statistiques finales si ce n'est pas un dry-run
    if (!loadOptions.dry_run) {
      console.log('\n📈 Configuration Statistics:');
      const stats = await configService.getConfigStats();
      console.log(`  Total classes: ${stats.total_classes}`);
      console.log(`  Total identity rules: ${stats.total_identity_rules}`);
      console.log(`  Active rules: ${stats.active_rules}`);
      console.log(`  Inactive rules: ${stats.inactive_rules}`);
      
      if (stats.classes_without_rules.length > 0) {
        console.log(`  Classes without rules: ${stats.classes_without_rules.join(', ')}`);
      }
    }
    
    console.log('\n🎉 IRE configuration completed successfully!');
    
  } catch (error) {
    console.error('\n💥 Setup failed:', error);
    process.exit(1);
  } finally {
    // Note: DatabaseConnection is a singleton, no explicit disconnect needed
    console.log('🔌 Database operations completed');
  }
}

interface SetupOptions {
  dryRun: boolean;
  validateOnly: boolean;
  merge: boolean;
  backup: boolean;
  classes?: number[];
}

function parseCommandLineArgs(args: string[]): SetupOptions {
  const options: SetupOptions = {
    dryRun: false,
    validateOnly: false,
    merge: false,
    backup: false
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--validate-only':
        options.validateOnly = true;
        break;
      case '--merge':
        options.merge = true;
        break;
      case '--backup':
        options.backup = true;
        break;
      case '--classes':
        if (i + 1 < args.length) {
          const classIds = args[i + 1].split(',').map(id => parseInt(id.trim()));
          options.classes = classIds.filter(id => !isNaN(id));
          i++; // Skip next argument
        }
        break;
      case '--help':
      case '-h':
        printUsage();
        process.exit(0);
        break;
    }
  }
  
  return options;
}

function printUsage() {
  console.log(`
🔧 IRE Configuration Setup Script

Usage: npm run ire:setup [options]

Options:
  --dry-run         Simulate the configuration loading without applying changes
  --validate-only   Only validate the configuration file without loading
  --merge          Merge with existing configuration instead of replacing
  --backup         Create a backup of the current configuration before loading
  --classes <ids>  Load configuration only for specified class IDs (comma-separated)
  --help, -h       Show this help message

Examples:
  npm run ire:setup                           # Load default configuration
  npm run ire:setup -- --dry-run             # Test configuration loading
  npm run ire:setup -- --validate-only       # Only validate configuration
  npm run ire:setup -- --backup --merge      # Backup and merge configuration
  npm run ire:setup -- --classes 1,2,3       # Load only for classes 1, 2, and 3

Notes:
  - The script loads configuration from src/ire/config/default-rules.yaml
  - Use --dry-run to test configuration before applying
  - Use --backup to preserve existing configuration
  - Configuration includes rules for Server, NetworkDevice, and Workstation classes
`);
}

// Gestion des signaux pour un arrêt propre
process.on('SIGINT', () => {
  console.log('\n🛑 Interrupted by user');
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Terminated');
  process.exit(1);
});

// Lancement du script
if (require.main === module) {
  main().catch(error => {
    console.error('💥 Unhandled error:', error);
    process.exit(1);
  });
}