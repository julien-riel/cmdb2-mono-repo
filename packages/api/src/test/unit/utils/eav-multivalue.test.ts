import { EAVHelper } from '../../../utils/eav';

describe('EAV Multi-Value Attributes Tests', () => {
  describe('groupAttributesByCI - Multi-Value Handling', () => {
    it('should create array for first multi-value attribute', () => {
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
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(1);
      expect(result[1][0].value).toEqual(['192.168.1.1']);
      expect(result[1][0].is_multi).toBe(true);
    });

    it('should append values to existing multi-value attribute', () => {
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
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'ip_addresses',
          data_type: 'inet',
          val_inet: '10.0.0.1',
          is_multi: true,
          units: null,
          description: 'IP addresses',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(1);
      expect(result[1][0].value).toEqual(['192.168.1.1', '192.168.1.2', '10.0.0.1']);
      expect(result[1][0].is_multi).toBe(true);
    });

    it('should handle conversion from single value to array when second value added', () => {
      // Simuler le cas où un attribut existant a une valeur unique et on ajoute une deuxième
      const existingAttribute = {
        attr_id: 1,
        name: 'tags',
        data_type: 'string',
        value: 'production',
        is_multi: true,
        units: null,
        description: 'Tags',
      };

      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'web-server',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
      ];

      // Simuler l'état où l'attribut existe déjà
      const grouped: Record<number, any[]> = { 1: [existingAttribute] };

      // Traiter les nouvelles lignes
      rows.forEach(row => {
        const existingAttr = grouped[row.ci_id].find((attr: any) => attr.attr_id === row.attr_id);
        const value = EAVHelper.extractValueFromRecord(row, row.data_type);

        if (existingAttr && row.is_multi) {
          if (Array.isArray(existingAttr.value)) {
            existingAttr.value.push(value);
          } else {
            existingAttr.value = [existingAttr.value, value];
          }
        }
      });

      expect(grouped[1][0].value).toEqual(['production', 'web-server']);
    });

    it('should handle different data types in multi-value attributes', () => {
      const scenarios = [
        {
          name: 'string multi-values',
          dataType: 'string',
          values: ['value1', 'value2', 'value3'],
          column: 'val_string',
        },
        {
          name: 'integer multi-values',
          dataType: 'int',
          values: [100, 200, 300],
          column: 'val_number',
        },
        {
          name: 'boolean multi-values',
          dataType: 'bool',
          values: [true, false, true],
          column: 'val_bool',
        },
        {
          name: 'inet multi-values',
          dataType: 'inet',
          values: ['192.168.1.1', '10.0.0.1', '172.16.0.1'],
          column: 'val_inet',
        },
      ];

      scenarios.forEach(scenario => {
        const rows = scenario.values.map(value => ({
          ci_id: 1,
          attr_id: 1,
          attr_name: scenario.name,
          data_type: scenario.dataType,
          [scenario.column]: value,
          is_multi: true,
          units: null,
          description: scenario.name,
        }));

        const result = EAVHelper.groupAttributesByCI(rows);

        expect(result[1]).toHaveLength(1);
        expect(result[1][0].value).toEqual(scenario.values);
        expect(result[1][0].is_multi).toBe(true);
      });
    });

    it('should handle mixed single and multi-value attributes for same CI', () => {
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
          attr_name: 'ip_addresses',
          data_type: 'inet',
          val_inet: '192.168.1.1',
          is_multi: true,
          units: null,
          description: 'IP addresses',
        },
        {
          ci_id: 1,
          attr_id: 2,
          attr_name: 'ip_addresses',
          data_type: 'inet',
          val_inet: '192.168.1.2',
          is_multi: true,
          units: null,
          description: 'IP addresses',
        },
        {
          ci_id: 1,
          attr_id: 3,
          attr_name: 'memory_gb',
          data_type: 'int',
          val_number: 16,
          is_multi: false,
          units: 'GB',
          description: 'Memory',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(3);

      const hostname = result[1].find(attr => attr.name === 'hostname');
      const ipAddresses = result[1].find(attr => attr.name === 'ip_addresses');
      const memory = result[1].find(attr => attr.name === 'memory_gb');

      expect(hostname?.value).toBe('server01');
      expect(hostname?.is_multi).toBe(false);

      expect(ipAddresses?.value).toEqual(['192.168.1.1', '192.168.1.2']);
      expect(ipAddresses?.is_multi).toBe(true);

      expect(memory?.value).toBe(16);
      expect(memory?.is_multi).toBe(false);
    });

    it('should handle large number of values in multi-value attribute', () => {
      const manyValues = Array.from({ length: 100 }, (_, i) => `tag-${i}`);
      const rows = manyValues.map(value => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'tags',
        data_type: 'string',
        val_string: value,
        is_multi: true,
        units: null,
        description: 'Tags',
      }));

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1]).toHaveLength(1);
      expect(result[1][0].value).toHaveLength(100);
      expect(result[1][0].value).toEqual(manyValues);
    });

    it('should preserve order of multi-value items', () => {
      const orderedValues = ['first', 'second', 'third', 'fourth', 'fifth'];
      const rows = orderedValues.map(value => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'ordered_list',
        data_type: 'string',
        val_string: value,
        is_multi: true,
        units: null,
        description: 'Ordered list',
      }));

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(orderedValues);
    });

    it('should handle empty multi-value attributes', () => {
      const rows: any[] = [];
      const result = EAVHelper.groupAttributesByCI(rows);
      expect(result).toEqual({});
    });

    it('should handle null values in multi-value attributes', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'optional_tags',
          data_type: 'string',
          val_string: 'tag1',
          is_multi: true,
          units: null,
          description: 'Optional tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'optional_tags',
          data_type: 'string',
          val_string: null,
          is_multi: true,
          units: null,
          description: 'Optional tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'optional_tags',
          data_type: 'string',
          val_string: 'tag3',
          is_multi: true,
          units: null,
          description: 'Optional tags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(['tag1', null, 'tag3']);
    });
  });

  describe('Multi-Value Attribute Data Conversion', () => {
    it('should convert multi-value numeric attributes correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'port_numbers',
          data_type: 'int',
          val_number: 80,
          is_multi: true,
          units: null,
          description: 'Port numbers',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'port_numbers',
          data_type: 'int',
          val_number: 443,
          is_multi: true,
          units: null,
          description: 'Port numbers',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'port_numbers',
          data_type: 'int',
          val_number: 8080,
          is_multi: true,
          units: null,
          description: 'Port numbers',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual([80, 443, 8080]);
      result[1][0].value.forEach((value: any) => {
        expect(typeof value).toBe('number');
      });
    });

    it('should convert multi-value boolean attributes correctly', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'feature_flags',
          data_type: 'bool',
          val_bool: true,
          is_multi: true,
          units: null,
          description: 'Feature flags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'feature_flags',
          data_type: 'bool',
          val_bool: false,
          is_multi: true,
          units: null,
          description: 'Feature flags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'feature_flags',
          data_type: 'bool',
          val_bool: true,
          is_multi: true,
          units: null,
          description: 'Feature flags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual([true, false, true]);
      result[1][0].value.forEach((value: any) => {
        expect(typeof value).toBe('boolean');
      });
    });

    it('should convert multi-value date attributes correctly', () => {
      const dates = [new Date('2023-01-01'), new Date('2023-06-15'), new Date('2023-12-31')];

      const rows = dates.map(date => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'important_dates',
        data_type: 'date',
        val_date: date,
        is_multi: true,
        units: null,
        description: 'Important dates',
      }));

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(dates);
      result[1][0].value.forEach((value: any) => {
        expect(value).toBeInstanceOf(Date);
      });
    });

    it('should handle multi-value JSON attributes', () => {
      const jsonValues = [
        { type: 'config', value: 'production' },
        { type: 'feature', value: 'enabled' },
        { type: 'debug', value: 'disabled' },
      ];

      const rows = jsonValues.map(json => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'configurations',
        data_type: 'json',
        val_json: json,
        is_multi: true,
        units: null,
        description: 'Configurations',
      }));

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(jsonValues);
    });
  });

  describe('Multi-Value Attribute Edge Cases', () => {
    it('should handle duplicate values in multi-value attributes', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'production',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'web',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'production', // Duplicate
          is_multi: true,
          units: null,
          description: 'Tags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      // Les doublons sont conservés tels quels
      expect(result[1][0].value).toEqual(['production', 'web', 'production']);
    });

    it('should handle mixed CI IDs with multi-value attributes', () => {
      const rows = [
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'server1-tag1',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 1,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'server1-tag2',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 2,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'server2-tag1',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
        {
          ci_id: 2,
          attr_id: 1,
          attr_name: 'tags',
          data_type: 'string',
          val_string: 'server2-tag2',
          is_multi: true,
          units: null,
          description: 'Tags',
        },
      ];

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(['server1-tag1', 'server1-tag2']);
      expect(result[2][0].value).toEqual(['server2-tag1', 'server2-tag2']);
    });

    it('should handle very long multi-value arrays', () => {
      const longArray = Array.from({ length: 1000 }, (_, i) => `item-${i}`);
      const rows = longArray.map(item => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'large_list',
        data_type: 'string',
        val_string: item,
        is_multi: true,
        units: null,
        description: 'Large list',
      }));

      const startTime = Date.now();
      const result = EAVHelper.groupAttributesByCI(rows);
      const endTime = Date.now();

      expect(result[1][0].value).toHaveLength(1000);
      expect(result[1][0].value[0]).toBe('item-0');
      expect(result[1][0].value[999]).toBe('item-999');

      // Vérifier que le traitement est rapide (moins de 100ms)
      expect(endTime - startTime).toBeLessThan(100);
    });

    it('should handle multi-value attributes with special characters', () => {
      const specialValues = [
        'value with spaces',
        'value-with-dashes',
        'value_with_underscores',
        'value.with.dots',
        'value/with/slashes',
        'value\\with\\backslashes',
        'value"with"quotes',
        "value'with'apostrophes",
        'value\nwith\nnewlines',
        'value\twith\ttabs',
        'value with unicode: éñüñ 🚀',
      ];

      const rows = specialValues.map(value => ({
        ci_id: 1,
        attr_id: 1,
        attr_name: 'special_values',
        data_type: 'string',
        val_string: value,
        is_multi: true,
        units: null,
        description: 'Special values',
      }));

      const result = EAVHelper.groupAttributesByCI(rows);

      expect(result[1][0].value).toEqual(specialValues);
    });
  });
});
