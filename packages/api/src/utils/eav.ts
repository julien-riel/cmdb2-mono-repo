import { AttributeDataType, CIAttributeValue, CIAttribute } from '../types/ci';

/**
 * Utilitaires pour gérer le modèle EAV (Entity-Attribute-Value)
 */

export class EAVHelper {
  /**
   * Convertit une valeur en fonction du type d'attribut
   */
  static convertValueByType(value: any, dataType: AttributeDataType): any {
    if (value === null || value === undefined) {
      return null;
    }

    switch (dataType) {
      case AttributeDataType.STRING:
      case AttributeDataType.TEXT:
      case AttributeDataType.INET:
      case AttributeDataType.CIDR:
        return String(value);

      case AttributeDataType.INT:
        return parseInt(value);

      case AttributeDataType.NUMERIC:
        return parseFloat(value);

      case AttributeDataType.BOOL:
        return Boolean(value);

      case AttributeDataType.DATE:
        return new Date(value);

      case AttributeDataType.TIMESTAMP:
        return new Date(value);

      case AttributeDataType.JSON:
        return typeof value === 'string' ? JSON.parse(value) : value;

      case AttributeDataType.REF:
        return parseInt(value);

      default:
        return value;
    }
  }

  /**
   * Prépare une valeur pour insertion dans ci_attr_val
   */
  static prepareValueForInsert(value: any, dataType: AttributeDataType): Partial<CIAttributeValue> {
    const converted = this.convertValueByType(value, dataType);
    const result: Partial<CIAttributeValue> = {};

    switch (dataType) {
      case AttributeDataType.STRING:
      case AttributeDataType.TEXT:
        result.val_string = converted;
        break;

      case AttributeDataType.INT:
      case AttributeDataType.NUMERIC:
        result.val_number = converted;
        break;

      case AttributeDataType.BOOL:
        result.val_bool = converted;
        break;

      case AttributeDataType.DATE:
        result.val_date = converted;
        break;

      case AttributeDataType.TIMESTAMP:
        result.val_ts = converted;
        break;

      case AttributeDataType.JSON:
        // Pour PostgreSQL, les valeurs JSON doivent être des strings
        result.val_json = typeof converted === 'string' ? converted : JSON.stringify(converted);
        break;

      case AttributeDataType.REF:
        result.val_ref_ci = converted;
        break;

      case AttributeDataType.INET:
        result.val_inet = converted;
        break;

      case AttributeDataType.CIDR:
        result.val_cidr = converted;
        break;

      default:
        result.val_string = String(converted);
    }

    return result;
  }

  /**
   * Extrait la valeur d'un enregistrement ci_attr_val
   */
  static extractValueFromRecord(record: any, dataType: AttributeDataType | string): any {
    switch (dataType) {
      case AttributeDataType.STRING:
      case 'string':
      case AttributeDataType.TEXT:
      case 'text':
        return record.val_string;

      case AttributeDataType.INT:
      case 'int':
        return record.val_number ? parseInt(record.val_number) : record.val_number;
      case AttributeDataType.NUMERIC:
      case 'numeric':
        return record.val_number ? parseFloat(record.val_number) : record.val_number;

      case AttributeDataType.BOOL:
      case 'bool':
        return record.val_bool;

      case AttributeDataType.DATE:
      case 'date':
        return record.val_date;

      case AttributeDataType.TIMESTAMP:
      case 'timestamp':
        return record.val_ts;

      case AttributeDataType.JSON:
      case 'json':
        return record.val_json;

      case AttributeDataType.REF:
      case 'ref':
        return record.val_ref_ci;

      case AttributeDataType.INET:
      case 'inet':
        return record.val_inet;

      case AttributeDataType.CIDR:
      case 'cidr':
        return record.val_cidr;

      default:
        return record.val_string;
    }
  }

  /**
   * Construit la clause WHERE pour une recherche EAV
   */
  static buildWhereClause(dataType: AttributeDataType): string {
    switch (dataType) {
      case AttributeDataType.STRING:
      case AttributeDataType.TEXT:
        return 'val_string';

      case AttributeDataType.INT:
      case AttributeDataType.NUMERIC:
        return 'val_number';

      case AttributeDataType.BOOL:
        return 'val_bool';

      case AttributeDataType.DATE:
        return 'val_date';

      case AttributeDataType.TIMESTAMP:
        return 'val_ts';

      case AttributeDataType.JSON:
        return 'val_json';

      case AttributeDataType.REF:
        return 'val_ref_ci';

      case AttributeDataType.INET:
        return 'val_inet';

      case AttributeDataType.CIDR:
        return 'val_cidr';

      default:
        return 'val_string';
    }
  }

  /**
   * Groupe les attributs par CI à partir des résultats de requête
   */
  static groupAttributesByCI(rows: any[]): Record<number, CIAttribute[]> {
    const grouped: Record<number, CIAttribute[]> = {};

    rows.forEach(row => {
      if (!grouped[row.ci_id]) {
        grouped[row.ci_id] = [];
      }

      const existingAttr = grouped[row.ci_id].find(attr => attr.attr_id === row.attr_id);
      const value = this.extractValueFromRecord(row, row.data_type);

      if (existingAttr && row.is_multi) {
        // Attribut multi-valué
        if (Array.isArray(existingAttr.value)) {
          existingAttr.value.push(value);
        } else {
          existingAttr.value = [existingAttr.value, value];
        }
      } else if (!existingAttr) {
        // Nouvel attribut
        grouped[row.ci_id].push({
          attr_id: row.attr_id,
          name: row.attr_name,
          data_type: row.data_type,
          value: row.is_multi ? [value] : value,
          is_multi: row.is_multi,
          units: row.units,
          description: row.description,
        });
      }
    });

    return grouped;
  }

  /**
   * Valide une valeur selon les contraintes d'attribut
   */
  static validateValue(value: any, attrDef: any): { valid: boolean; error?: string } {
    // Vérifier si requis
    if (attrDef.is_required && (value === null || value === undefined || value === '')) {
      return { valid: false, error: `L'attribut ${attrDef.name} est requis` };
    }

    // Vérifier les valeurs autorisées
    if (attrDef.allowed_values && attrDef.allowed_values.length > 0) {
      const allowedValues = Array.isArray(attrDef.allowed_values) ? attrDef.allowed_values : [attrDef.allowed_values];
      if (!allowedValues.includes(value)) {
        return {
          valid: false,
          error: `La valeur '${value}' n'est pas autorisée pour ${attrDef.name}. Valeurs autorisées: ${allowedValues.join(', ')}`,
        };
      }
    }

    // Validation par type
    try {
      this.convertValueByType(value, attrDef.data_type);
    } catch (error) {
      return { valid: false, error: `Type de données invalide pour ${attrDef.name}: ${error}` };
    }

    return { valid: true };
  }
}
