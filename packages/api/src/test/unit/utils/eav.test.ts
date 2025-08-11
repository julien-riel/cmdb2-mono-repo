import { EAVHelper } from '../../../utils/eav';
import { AttributeDataType } from '../../../types/ci';

describe('EAVHelper', () => {
  describe('convertValueByType', () => {
    it('should return null for null/undefined values', () => {
      expect(EAVHelper.convertValueByType(null, AttributeDataType.STRING)).toBeNull();
      expect(EAVHelper.convertValueByType(undefined, AttributeDataType.INT)).toBeNull();
    });

    it('should convert string values correctly', () => {
      expect(EAVHelper.convertValueByType(123, AttributeDataType.STRING)).toBe('123');
      expect(EAVHelper.convertValueByType('test', AttributeDataType.STRING)).toBe('test');
      expect(EAVHelper.convertValueByType(true, AttributeDataType.STRING)).toBe('true');
    });

    it('should convert text values correctly', () => {
      expect(EAVHelper.convertValueByType('long text content', AttributeDataType.TEXT)).toBe('long text content');
      expect(EAVHelper.convertValueByType(42, AttributeDataType.TEXT)).toBe('42');
    });

    it('should convert integer values correctly', () => {
      expect(EAVHelper.convertValueByType('123', AttributeDataType.INT)).toBe(123);
      expect(EAVHelper.convertValueByType(456, AttributeDataType.INT)).toBe(456);
      expect(EAVHelper.convertValueByType('42.7', AttributeDataType.INT)).toBe(42);
    });

    it('should convert numeric values correctly', () => {
      expect(EAVHelper.convertValueByType('123.45', AttributeDataType.NUMERIC)).toBe(123.45);
      expect(EAVHelper.convertValueByType(456.78, AttributeDataType.NUMERIC)).toBe(456.78);
      expect(EAVHelper.convertValueByType('42', AttributeDataType.NUMERIC)).toBe(42);
    });

    it('should convert boolean values correctly', () => {
      expect(EAVHelper.convertValueByType(true, AttributeDataType.BOOL)).toBe(true);
      expect(EAVHelper.convertValueByType(false, AttributeDataType.BOOL)).toBe(false);
      expect(EAVHelper.convertValueByType('true', AttributeDataType.BOOL)).toBe(true);
      expect(EAVHelper.convertValueByType('false', AttributeDataType.BOOL)).toBe(true); // JavaScript truthiness
      expect(EAVHelper.convertValueByType(1, AttributeDataType.BOOL)).toBe(true);
      expect(EAVHelper.convertValueByType(0, AttributeDataType.BOOL)).toBe(false);
    });

    it('should convert date values correctly', () => {
      const dateString = '2023-01-01T00:00:00Z';
      const result = EAVHelper.convertValueByType(dateString, AttributeDataType.DATE);
      expect(result).toBeInstanceOf(Date);
      expect(result.getUTCFullYear()).toBe(2023);
    });

    it('should convert timestamp values correctly', () => {
      const timestampString = '2023-01-01T10:30:00Z';
      const result = EAVHelper.convertValueByType(timestampString, AttributeDataType.TIMESTAMP);
      expect(result).toBeInstanceOf(Date);
      expect(result.getFullYear()).toBe(2023);
    });

    it('should convert JSON values correctly', () => {
      const jsonObject = { name: 'test', value: 123 };
      const jsonString = '{"name":"test","value":123}';

      expect(EAVHelper.convertValueByType(jsonObject, AttributeDataType.JSON)).toEqual(jsonObject);
      expect(EAVHelper.convertValueByType(jsonString, AttributeDataType.JSON)).toEqual(jsonObject);
    });

    it('should convert reference values correctly', () => {
      expect(EAVHelper.convertValueByType('123', AttributeDataType.REF)).toBe(123);
      expect(EAVHelper.convertValueByType(456, AttributeDataType.REF)).toBe(456);
    });

    it('should convert INET values correctly', () => {
      const ipAddress = '192.168.1.1';
      expect(EAVHelper.convertValueByType(ipAddress, AttributeDataType.INET)).toBe(ipAddress);
    });

    it('should convert CIDR values correctly', () => {
      const cidr = '192.168.1.0/24';
      expect(EAVHelper.convertValueByType(cidr, AttributeDataType.CIDR)).toBe(cidr);
    });

    it('should return original value for unknown types', () => {
      const value = 'unknown';
      expect(EAVHelper.convertValueByType(value, 'unknown' as AttributeDataType)).toBe(value);
    });
  });

  describe('prepareValueForInsert', () => {
    it('should prepare string values for insert', () => {
      const result = EAVHelper.prepareValueForInsert('test string', AttributeDataType.STRING);
      expect(result).toEqual({ val_string: 'test string' });
    });

    it('should prepare text values for insert', () => {
      const result = EAVHelper.prepareValueForInsert('long text content', AttributeDataType.TEXT);
      expect(result).toEqual({ val_string: 'long text content' });
    });

    it('should prepare integer values for insert', () => {
      const result = EAVHelper.prepareValueForInsert('123', AttributeDataType.INT);
      expect(result).toEqual({ val_number: 123 });
    });

    it('should prepare numeric values for insert', () => {
      const result = EAVHelper.prepareValueForInsert('123.45', AttributeDataType.NUMERIC);
      expect(result).toEqual({ val_number: 123.45 });
    });

    it('should prepare boolean values for insert', () => {
      const result = EAVHelper.prepareValueForInsert(true, AttributeDataType.BOOL);
      expect(result).toEqual({ val_bool: true });
    });

    it('should prepare date values for insert', () => {
      const date = new Date('2023-01-01');
      const result = EAVHelper.prepareValueForInsert(date, AttributeDataType.DATE);
      expect(result).toEqual({ val_date: date });
    });

    it('should prepare timestamp values for insert', () => {
      const timestamp = new Date('2023-01-01T10:30:00Z');
      const result = EAVHelper.prepareValueForInsert(timestamp, AttributeDataType.TIMESTAMP);
      expect(result).toEqual({ val_ts: timestamp });
    });

    it('should prepare JSON values for insert', () => {
      const jsonObject = { name: 'test', value: 123 };
      const result = EAVHelper.prepareValueForInsert(jsonObject, AttributeDataType.JSON);
      expect(result).toEqual({ val_json: JSON.stringify(jsonObject) });

      const jsonString = '{"name":"test"}';
      const result2 = EAVHelper.prepareValueForInsert(jsonString, AttributeDataType.JSON);
      expect(result2).toEqual({ val_json: jsonString });
    });

    it('should prepare reference values for insert', () => {
      const result = EAVHelper.prepareValueForInsert('123', AttributeDataType.REF);
      expect(result).toEqual({ val_ref_ci: 123 });
    });

    it('should prepare INET values for insert', () => {
      const ipAddress = '192.168.1.1';
      const result = EAVHelper.prepareValueForInsert(ipAddress, AttributeDataType.INET);
      expect(result).toEqual({ val_inet: ipAddress });
    });

    it('should prepare CIDR values for insert', () => {
      const cidr = '192.168.1.0/24';
      const result = EAVHelper.prepareValueForInsert(cidr, AttributeDataType.CIDR);
      expect(result).toEqual({ val_cidr: cidr });
    });

    it('should prepare unknown types as string', () => {
      const value = 'unknown value';
      const result = EAVHelper.prepareValueForInsert(value, 'unknown' as AttributeDataType);
      expect(result).toEqual({ val_string: value });
    });
  });

  describe('extractValueFromRecord', () => {
    it('should extract string values from record', () => {
      const record = { val_string: 'test value' };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.STRING)).toBe('test value');
      expect(EAVHelper.extractValueFromRecord(record, 'string')).toBe('test value');
    });

    it('should extract text values from record', () => {
      const record = { val_string: 'long text content' };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.TEXT)).toBe('long text content');
      expect(EAVHelper.extractValueFromRecord(record, 'text')).toBe('long text content');
    });

    it('should extract integer values from record', () => {
      const record = { val_number: 123 };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.INT)).toBe(123);
      expect(EAVHelper.extractValueFromRecord(record, 'int')).toBe(123);
    });

    it('should extract numeric values from record', () => {
      const record = { val_number: 123.45 };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.NUMERIC)).toBe(123.45);
      expect(EAVHelper.extractValueFromRecord(record, 'numeric')).toBe(123.45);
    });

    it('should extract boolean values from record', () => {
      const record = { val_bool: true };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.BOOL)).toBe(true);
      expect(EAVHelper.extractValueFromRecord(record, 'bool')).toBe(true);
    });

    it('should extract date values from record', () => {
      const date = new Date('2023-01-01');
      const record = { val_date: date };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.DATE)).toBe(date);
      expect(EAVHelper.extractValueFromRecord(record, 'date')).toBe(date);
    });

    it('should extract timestamp values from record', () => {
      const timestamp = new Date('2023-01-01T10:30:00Z');
      const record = { val_ts: timestamp };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.TIMESTAMP)).toBe(timestamp);
      expect(EAVHelper.extractValueFromRecord(record, 'timestamp')).toBe(timestamp);
    });

    it('should extract JSON values from record', () => {
      const jsonData = { name: 'test', value: 123 };
      const record = { val_json: jsonData };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.JSON)).toEqual(jsonData);
      expect(EAVHelper.extractValueFromRecord(record, 'json')).toEqual(jsonData);
    });

    it('should extract reference values from record', () => {
      const record = { val_ref_ci: 123 };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.REF)).toBe(123);
      expect(EAVHelper.extractValueFromRecord(record, 'ref')).toBe(123);
    });

    it('should extract INET values from record', () => {
      const ipAddress = '192.168.1.1';
      const record = { val_inet: ipAddress };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.INET)).toBe(ipAddress);
      expect(EAVHelper.extractValueFromRecord(record, 'inet')).toBe(ipAddress);
    });

    it('should extract CIDR values from record', () => {
      const cidr = '192.168.1.0/24';
      const record = { val_cidr: cidr };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.CIDR)).toBe(cidr);
      expect(EAVHelper.extractValueFromRecord(record, 'cidr')).toBe(cidr);
    });

    it('should handle null values correctly', () => {
      const record = { val_number: null };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.INT)).toBeNull();
    });

    it('should handle parsing edge cases', () => {
      // Test parseInt with non-numeric values
      const record1 = { val_number: NaN };
      expect(EAVHelper.extractValueFromRecord(record1, AttributeDataType.INT)).toBeNaN();

      // Test parseFloat with non-numeric values
      const record2 = { val_number: NaN };
      expect(EAVHelper.extractValueFromRecord(record2, AttributeDataType.NUMERIC)).toBeNaN();
    });

    it('should default to val_string for unknown types', () => {
      const record = { val_string: 'default value' };
      expect(EAVHelper.extractValueFromRecord(record, 'unknown')).toBe('default value');
    });
  });

  describe('buildWhereClause', () => {
    it('should return correct column names for each data type', () => {
      expect(EAVHelper.buildWhereClause(AttributeDataType.STRING)).toBe('val_string');
      expect(EAVHelper.buildWhereClause(AttributeDataType.TEXT)).toBe('val_string');
      expect(EAVHelper.buildWhereClause(AttributeDataType.INT)).toBe('val_number');
      expect(EAVHelper.buildWhereClause(AttributeDataType.NUMERIC)).toBe('val_number');
      expect(EAVHelper.buildWhereClause(AttributeDataType.BOOL)).toBe('val_bool');
      expect(EAVHelper.buildWhereClause(AttributeDataType.DATE)).toBe('val_date');
      expect(EAVHelper.buildWhereClause(AttributeDataType.TIMESTAMP)).toBe('val_ts');
      expect(EAVHelper.buildWhereClause(AttributeDataType.JSON)).toBe('val_json');
      expect(EAVHelper.buildWhereClause(AttributeDataType.REF)).toBe('val_ref_ci');
      expect(EAVHelper.buildWhereClause(AttributeDataType.INET)).toBe('val_inet');
      expect(EAVHelper.buildWhereClause(AttributeDataType.CIDR)).toBe('val_cidr');
    });

    it('should default to val_string for unknown types', () => {
      expect(EAVHelper.buildWhereClause('unknown' as AttributeDataType)).toBe('val_string');
    });
  });

  describe('groupAttributesByCI', () => {
    it('should group single-value attributes correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'hostname',
          data_type: 'string',
          val_string: 'server01',
          is_multi: false,
          units: null,
          description: 'Server hostname',
        },
        {
          ci_id: 1,
          attr_id: 2,
          attr_name: 'memory',
          data_type: 'int',
          val_number: 16,
          is_multi: false,
          units: 'GB',
          description: 'Memory size',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(2);
      expect(result[1][0]).toEqual({
        attr_id: 1,
        name: 'hostname',
        data_type: 'string',
        value: 'server01',
        is_multi: false,
        units: null,
        description: 'Server hostname',
      });
      expect(result[1][1]).toEqual({
        attr_id: 2,
        name: 'memory',
        data_type: 'int',
        value: 16,
        is_multi: false,
        units: 'GB',
        description: 'Memory size',
      });
    });

    it('should group multi-value attributes correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'ip_addresses',
          data_type: 'inet',
          val_inet: '192.168.1.1',
          is_multi: true,
          units: null,
          description: 'IP addresses',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'ip_addresses',
          data_type: 'inet',
          val_inet: '192.168.1.2',
          is_multi: true,
          units: null,
          description: 'IP addresses',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(1);
      expect(result[1][0]).toEqual({
        attr_id: 1,
        name: 'ip_addresses',
        data_type: 'inet',
        value: ['192.168.1.1', '192.168.1.2'],
        is_multi: true,
        units: null,
        description: 'IP addresses',
      });
    });

    it('should handle multiple CIs correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'hostname',
          data_type: 'string',
          val_string: 'server01',
          is_multi: false,
          units: null,
          description: 'Server hostname',
        },
        {
          ci_id: 2,
          attr_id: 1,
          attr_name: 'hostname',
          data_type: 'string',
          val_string: 'server02',
          is_multi: false,
          units: null,
          description: 'Server hostname',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(Object.keys(result)).toHaveLength(2);
      expect(result[1][0].value).toBe('server01');
      expect(result[2][0].value).toBe('server02');
    });

    it('should handle empty input', () => {
      const result = EAVHelper.groupAttributesByCI([]);
      expect(result).toEqual({});
    });
  });

  describe('validateValue', () => {
    it('should validate required attributes', () => {
      const attrDef = {
        name: 'hostname',
        data_type: AttributeDataType.STRING,
        is_required: true,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue(null, attrDef)).toEqual({
        valid: false,
        error: "L'attribut hostname est requis",
      });

      expect(EAVHelper.validateValue(undefined, attrDef)).toEqual({
        valid: false,
        error: "L'attribut hostname est requis",
      });

      expect(EAVHelper.validateValue('', attrDef)).toEqual({
        valid: false,
        error: "L'attribut hostname est requis",
      });

      expect(EAVHelper.validateValue('server01', attrDef)).toEqual({
        valid: true,
      });
    });

    it('should validate allowed values', () => {
      const attrDef = {
        name: 'status',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: ['active', 'inactive', 'maintenance'],
      };

      expect(EAVHelper.validateValue('active', attrDef)).toEqual({
        valid: true,
      });

      expect(EAVHelper.validateValue('invalid', attrDef)).toEqual({
        valid: false,
        error: "La valeur 'invalid' n'est pas autorisée pour status. Valeurs autorisées: active, inactive, maintenance",
      });
    });

    it('should handle single allowed value', () => {
      const attrDef = {
        name: 'type',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: 'server',
      };

      expect(EAVHelper.validateValue('server', attrDef)).toEqual({
        valid: true,
      });

      expect(EAVHelper.validateValue('desktop', attrDef)).toEqual({
        valid: false,
        error: "La valeur 'desktop' n'est pas autorisée pour type. Valeurs autorisées: server",
      });
    });

    it('should validate data types', () => {
      const attrDef = {
        name: 'memory',
        data_type: AttributeDataType.INT,
        is_required: false,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue('16', attrDef)).toEqual({
        valid: true,
      });

      expect(EAVHelper.validateValue(16, attrDef)).toEqual({
        valid: true,
      });
    });

    it('should pass validation for optional empty values', () => {
      const attrDef = {
        name: 'description',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue(null, attrDef)).toEqual({
        valid: true,
      });

      expect(EAVHelper.validateValue(undefined, attrDef)).toEqual({
        valid: true,
      });
    });
  });

  describe('edge cases and error handling', () => {
    it('should handle invalid JSON gracefully', () => {
      expect(() => {
        EAVHelper.convertValueByType('invalid json}', AttributeDataType.JSON);
      }).toThrow();
    });

    it('should handle invalid dates gracefully', () => {
      const result = EAVHelper.convertValueByType('invalid-date', AttributeDataType.DATE);
      expect(result).toBeInstanceOf(Date);
      expect(isNaN(result.getTime())).toBe(true);
    });

    it('should handle NaN values for numeric types', () => {
      const result1 = EAVHelper.convertValueByType('not-a-number', AttributeDataType.INT);
      expect(isNaN(result1)).toBe(true);

      const result2 = EAVHelper.convertValueByType('not-a-number', AttributeDataType.NUMERIC);
      expect(isNaN(result2)).toBe(true);
    });
  });
});
