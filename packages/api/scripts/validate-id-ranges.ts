#!/usr/bin/env npx ts-node

/**
 * Script de Validation des Plages d'ID
 *
 * Ce script vérifie que toutes les valeurs d'ID existantes dans la base
 * sont compatibles avec le type integer (< 2^31) avant la migration
 * de normalisation des types.
 *
 * Usage: npm run validate:id-ranges
 * ou: npx ts-node scripts/validate-id-ranges.ts
 */

/* eslint-disable no-console */

import { Pool, PoolConfig } from 'pg';
import { loadEnvironmentConfig } from '../src/config/environment';

interface ValidationResult {
  table: string;
  column: string;
  maxValue: number;
  isValid: boolean;
  recommendation?: string;
}

/**
 * Valide les plages d'ID dans toutes les tables concernées
 */
async function validateIdRanges(): Promise<ValidationResult[]> {
  const envConfig = loadEnvironmentConfig();

  const dbConfig: PoolConfig = {
    host: envConfig.DB_HOST,
    port: envConfig.DB_PORT,
    database: envConfig.DB_NAME,
    user: envConfig.DB_USER,
    password: envConfig.DB_PASSWORD,
    max: 5, // Limité pour ce script
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
  };

  const pool = new Pool(dbConfig);

  // Tables et colonnes à vérifier
  const checksToPerform = [
    { table: 'ci', column: 'ci_id' },
    { table: 'ci_attr_val', column: 'val_id' },
    { table: 'ci_attr_val', column: 'ci_id' },
    { table: 'ci_attr_val', column: 'val_ref_ci' },
    { table: 'ci_rel', column: 'rel_id' },
    { table: 'ci_rel', column: 'src_ci_id' },
    { table: 'ci_rel', column: 'dst_ci_id' },
    { table: 'ci_history', column: 'history_id' },
    { table: 'ci_history', column: 'ci_id' },
  ];

  const results: ValidationResult[] = [];
  const maxIntValue = 2147483647; // 2^31 - 1

  console.log("🔍 Validation des plages d'ID pour migration normalize-id-types");
  console.log(`📊 Limite integer: ${maxIntValue.toLocaleString()}`);
  console.log('');

  try {
    for (const check of checksToPerform) {
      const { table, column } = check;

      // Requête pour obtenir la valeur max, en gérant les NULL
      const query = `
        SELECT COALESCE(MAX(${column}), 0) as max_val,
               COUNT(*) as total_rows,
               COUNT(${column}) as non_null_rows
        FROM cmdb.${table}
      `;

      const result = await pool.query(query);
      const row = result.rows[0];
      const maxValue = parseInt(row.max_val || '0');
      const totalRows = parseInt(row.total_rows || '0');
      const nonNullRows = parseInt(row.non_null_rows || '0');

      const isValid = maxValue < maxIntValue;
      let recommendation: string | undefined;

      if (!isValid) {
        recommendation = `⚠️ Valeur trop grande (${maxValue}) - Migration impossible`;
      } else if (maxValue > maxIntValue * 0.8) {
        recommendation = `⚠️ Proche de la limite (${((maxValue / maxIntValue) * 100).toFixed(1)}%)`;
      }

      results.push({
        table,
        column,
        maxValue,
        isValid,
        recommendation,
      });

      // Affichage des résultats
      const status = isValid ? '✅' : '❌';
      const percentage = maxValue > 0 ? `(${((maxValue / maxIntValue) * 100).toFixed(2)}%)` : '';

      console.log(`${status} ${table}.${column}:`);
      console.log(`    Max: ${maxValue.toLocaleString()} ${percentage}`);
      console.log(`    Lignes: ${totalRows.toLocaleString()} total, ${nonNullRows.toLocaleString()} non-null`);

      if (recommendation) {
        console.log(`    ${recommendation}`);
      }
      console.log('');
    }
  } catch (error) {
    console.error('❌ Erreur lors de la validation:', error);
    throw error;
  } finally {
    await pool.end();
  }

  return results;
}

/**
 * Analyse les résultats et génère un rapport
 */
function generateReport(results: ValidationResult[]): void {
  const validResults = results.filter(r => r.isValid);
  const invalidResults = results.filter(r => !r.isValid);
  const warningResults = results.filter(r => r.isValid && r.recommendation?.includes('Proche'));

  console.log('');
  console.log('===============================================');
  console.log("📋 RAPPORT DE VALIDATION DES PLAGES D'ID");
  console.log('===============================================');
  console.log('');

  console.log(`✅ Validations réussies: ${validResults.length}/${results.length}`);
  console.log(`❌ Validations échouées: ${invalidResults.length}/${results.length}`);
  console.log(`⚠️  Avertissements: ${warningResults.length}/${results.length}`);
  console.log('');

  if (invalidResults.length > 0) {
    console.log('❌ PROBLÈMES CRITIQUES:');
    invalidResults.forEach(result => {
      console.log(`   • ${result.table}.${result.column}: ${result.maxValue.toLocaleString()}`);
    });
    console.log('');
    console.log('🚨 MIGRATION IMPOSSIBLE - Des valeurs dépassent la limite integer');
    console.log('   Solutions possibles:');
    console.log('   1. Nettoyer les données anciennes');
    console.log('   2. Considérer garder bigserial pour certaines tables');
    console.log('   3. Utiliser une stratégie de migration par lots');
    console.log('');
  }

  if (warningResults.length > 0) {
    console.log('⚠️  AVERTISSEMENTS:');
    warningResults.forEach(result => {
      console.log(`   • ${result.table}.${result.column}: ${result.maxValue.toLocaleString()} (proche limite)`);
    });
    console.log('');
    console.log('💡 RECOMMANDATIONS:');
    console.log('   • Surveiller la croissance des ID après migration');
    console.log('   • Prévoir une stratégie de migration vers bigint si nécessaire');
    console.log('   • Considérer des politiques de nettoyage des anciennes données');
    console.log('');
  }

  if (invalidResults.length === 0) {
    console.log('🎉 MIGRATION POSSIBLE');
    console.log('   Toutes les valeurs sont compatibles avec le type integer.');
    console.log('   Vous pouvez procéder avec la migration normalize-id-types.');
    console.log('');
    console.log('📝 ÉTAPES SUIVANTES:');
    console.log('   1. Faire un backup de la base de données');
    console.log('   2. Exécuter: npm run migrate:up');
    console.log('   3. Vérifier les tests: npm run test');
    console.log('   4. Valider en développement avant production');
  }

  console.log('===============================================');
}

/**
 * Fonction principale
 */
async function main(): Promise<void> {
  try {
    console.log("🚀 Démarrage de la validation des plages d'ID...");
    console.log('');

    const results = await validateIdRanges();
    generateReport(results);

    // Code de sortie basé sur les résultats
    const hasErrors = results.some(r => !r.isValid);
    process.exit(hasErrors ? 1 : 0);
  } catch (error) {
    console.error('💥 Erreur fatale:', error);
    process.exit(1);
  }
}

// Exécuter si ce script est appelé directement
if (require.main === module) {
  main();
}

export { validateIdRanges, ValidationResult };
