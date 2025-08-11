import { EAVHelper } from '../../../utils/eav';
import { AttributeDataType } from '../../../types/ci';

describe('EAV Simple Tests', () => {
  describe('Basic Functionality', () => {
    it('should convert and prepare values correctly', () => {
      // Test string
      const stringValue = EAVHelper.prepareValueForInsert('test', AttributeDataType.STRING);
      expect(stringValue).toEqual({ val_string: 'test' });

      // Test integer
      const intValue = EAVHelper.prepareValueForInsert(123, AttributeDataType.INT);
      expect(intValue).toEqual({ val_number: 123 });

      // Test boolean
      const boolValue = EAVHelper.prepareValueForInsert(true, AttributeDataType.BOOL);
      expect(boolValue).toEqual({ val_bool: true });
    });

    it('should extract values correctly', () => {
      // Test string extraction
      const stringRecord = { val_string: 'extracted' };
      expect(EAVHelper.extractValueFromRecord(stringRecord, AttributeDataType.STRING)).toBe('extracted');

      // Test number extraction
      const numberRecord = { val_number: 456 };
      expect(EAVHelper.extractValueFromRecord(numberRecord, AttributeDataType.INT)).toBe(456);

      // Test boolean extraction
      const boolRecord = { val_bool: false };
      expect(EAVHelper.extractValueFromRecord(boolRecord, AttributeDataType.BOOL)).toBe(false);
    });

    it('should build correct where clauses', () => {
      expect(EAVHelper.buildWhereClause(AttributeDataType.STRING)).toBe('val_string');
      expect(EAVHelper.buildWhereClause(AttributeDataType.INT)).toBe('val_number');
      expect(EAVHelper.buildWhereClause(AttributeDataType.BOOL)).toBe('val_bool');
      expect(EAVHelper.buildWhereClause(AttributeDataType.JSON)).toBe('val_json');
    });

    it('should validate simple cases correctly', () => {
      const stringAttr = {
        name: 'test_attr',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue('valid', stringAttr)).toEqual({ valid: true });
      expect(EAVHelper.validateValue(null, stringAttr)).toEqual({ valid: true });
    });

    it('should handle required validation', () => {
      const requiredAttr = {
        name: 'required_attr',
        data_type: AttributeDataType.STRING,
        is_required: true,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue('value', requiredAttr)).toEqual({ valid: true });
      expect(EAVHelper.validateValue(null, requiredAttr)).toEqual({
        valid: false,
        error: "L'attribut required_attr est requis",
      });
    });

    it('should group attributes correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'hostname',
          data_type: 'string',
          val_string: 'server01',
          is_multi: false,
          units: null,
          description: 'Hostname',
        },
        {
          ci_id: 1,
          attr_id: 2,
          attr_name: 'memory',
          data_type: 'int',
          val_number: 16,
          is_multi: false,
          units: 'GB',
          description: 'Memory',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(2);
      expect(result[1][0].name).toBe('hostname');
      expect(result[1][0].value).toBe('server01');
      expect(result[1][1].name).toBe('memory');
      expect(result[1][1].value).toBe(16);
    });
  });

  describe('Data Type Conversions', () => {
    it('should handle all data types', () => {
      const testCases = [
        { type: AttributeDataType.STRING, input: 'test', expected: 'test' },
        { type: AttributeDataType.INT, input: '123', expected: 123 },
        { type: AttributeDataType.NUMERIC, input: '123.45', expected: 123.45 },
        { type: AttributeDataType.BOOL, input: 'true', expected: true },
        { type: AttributeDataType.INET, input: '192.168.1.1', expected: '192.168.1.1' },
        { type: AttributeDataType.CIDR, input: '192.168.1.0/24', expected: '192.168.1.0/24' },
      ];

      testCases.forEach(testCase => {
        const converted = EAVHelper.convertValueByType(testCase.input, testCase.type);
        expect(converted).toEqual(testCase.expected);
      });
    });

    it('should handle null values consistently', () => {
      const allTypes = [
        AttributeDataType.STRING,
        AttributeDataType.INT,
        AttributeDataType.NUMERIC,
        AttributeDataType.BOOL,
        AttributeDataType.DATE,
        AttributeDataType.JSON,
        AttributeDataType.REF,
        AttributeDataType.INET,
        AttributeDataType.CIDR,
      ];

      allTypes.forEach(type => {
        expect(EAVHelper.convertValueByType(null, type)).toBeNull();
        expect(EAVHelper.convertValueByType(undefined, type)).toBeNull();
      });
    });

    it('should handle JSON data correctly', () => {
      const jsonObject = { key: 'value', number: 123 };
      const jsonString = '{"key":"value","number":123}';

      // Object to JSON preparation
      const prepared1 = EAVHelper.prepareValueForInsert(jsonObject, AttributeDataType.JSON);
      expect(prepared1.val_json).toBe(JSON.stringify(jsonObject));

      // String JSON preparation
      const prepared2 = EAVHelper.prepareValueForInsert(jsonString, AttributeDataType.JSON);
      expect(prepared2.val_json).toBe(jsonString);

      // Extraction
      const record = { val_json: jsonObject };
      expect(EAVHelper.extractValueFromRecord(record, AttributeDataType.JSON)).toEqual(jsonObject);
    });

    it('should handle date conversion correctly', () => {
      const dateString = '2023-01-01T00:00:00Z';
      const converted = EAVHelper.convertValueByType(dateString, AttributeDataType.DATE);
      expect(converted).toBeInstanceOf(Date);
      expect(converted.getUTCFullYear()).toBe(2023);
    });
  });

  describe('Multi-Value Attributes', () => {
    it('should create multi-value arrays correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'tag1',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'tag2',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(1);
      expect(result[1][0].is_multi).toBe(true);
      expect(result[1][0].value).toEqual(['tag1', 'tag2']);
    });

    it('should handle mixed single and multi-value attributes', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'hostname',
          data_type: 'string',
          val_string: 'server01',
          is_multi: false,
          units: null,
          description: 'Hostname',
        },
        {
          ci_id: 1,
          attr_id: 2,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'production',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 1,
          attr_id: 2,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'web',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(2);

      const hostname = result[1].find(attr => attr.name === 'hostname');
      const tags = result[1].find(attr => attr.name === 'tags');

      expect(hostname?.is_multi).toBe(false);
      expect(hostname?.value).toBe('server01');

      expect(tags?.is_multi).toBe(true);
      expect(tags?.value).toEqual(['production', 'web']);
    });
  });

  describe('Validation with Allowed Values', () => {
    it('should validate string allowed values', () => {
      const attr = {
        name: 'status',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: ['active', 'inactive'],
      };

      expect(EAVHelper.validateValue('active', attr)).toEqual({ valid: true });
      expect(EAVHelper.validateValue('invalid', attr)).toEqual({
        valid: false,
        error: "La valeur 'invalid' n'est pas autorisée pour status. Valeurs autorisées: active, inactive",
      });
    });

    it('should handle single allowed value', () => {
      const attr = {
        name: 'type',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: 'server',
      };

      expect(EAVHelper.validateValue('server', attr)).toEqual({ valid: true });
      expect(EAVHelper.validateValue('client', attr)).toEqual({
        valid: false,
        error: "La valeur 'client' n'est pas autorisée pour type. Valeurs autorisées: server",
      });
    });
  });

  describe('Performance and Edge Cases', () => {
    it('should handle large attribute groups efficiently', () => {
      const manyAttributes = Array.from({ length: 100 }, (_, i) => ({
        ci_id: 1,
        attr_id: i + 1,
        attr_name: `attr_${i}`,
        data_type: 'string',
        val_string: `value_${i}`,
        is_multi: false,
        units: null,
        description: `Attribute ${i}`,
      }));

      const startTime = Date.now();
      const result = EAVHelper.groupAttributesByCI(manyAttributes);
      const endTime = Date.now();

      expect(result[1]).toHaveLength(100);
      expect(endTime - startTime).toBeLessThan(50); // Should be very fast
    });

    it('should handle empty data gracefully', () => {
      expect(EAVHelper.groupAttributesByCI([])).toEqual({});

      const emptyAttr = {
        name: 'empty',
        data_type: AttributeDataType.STRING,
        is_required: false,
        allowed_values: null,
      };

      expect(EAVHelper.validateValue('', emptyAttr)).toEqual({ valid: true });
    });

    it('should handle special characters in values', () => {
      const specialValues = [
        'value with spaces',
        'value-with-dashes',
        'value_with_underscores',
        'value.with.dots',
        'value"with"quotes',
        "value'with'apostrophes",
        'value\nwith\nnewlines',
        'value\twith\ttabs',
      ];

      specialValues.forEach(value => {
        const prepared = EAVHelper.prepareValueForInsert(value, AttributeDataType.STRING);
        expect(prepared.val_string).toBe(value);

        const record = { val_string: value };
        const extracted = EAVHelper.extractValueFromRecord(record, AttributeDataType.STRING);
        expect(extracted).toBe(value);
      });
    });
  });
});
