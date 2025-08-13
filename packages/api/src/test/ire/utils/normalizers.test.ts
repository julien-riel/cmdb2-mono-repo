/**
 * Tests pour les normalizers IRE
 */

import {
  normalizeText,
  normalizeFQDN,
  normalizeUUID,
  normalizeMAC,
  normalizeSerial,
  normalizeIP,
  applyNormalizer,
  applyNormalizers
} from '../../../ire/utils/normalizers';
import { NormalizerConfig } from '../../../ire/types/identity';

describe('IRE Normalizers', () => {
  
  describe('normalizeText', () => {
    it('should trim whitespace by default', () => {
      expect(normalizeText('  hello world  ')).toBe('hello world');
    });

    it('should preserve case by default', () => {
      expect(normalizeText('Hello World')).toBe('Hello World');
    });

    it('should convert to lowercase when specified', () => {
      expect(normalizeText('Hello World', { case: 'lower' })).toBe('hello world');
    });

    it('should convert to uppercase when specified', () => {
      expect(normalizeText('Hello World', { case: 'upper' })).toBe('HELLO WORLD');
    });

    it('should preserve case when specified', () => {
      expect(normalizeText('Hello World', { case: 'preserve' })).toBe('Hello World');
    });

    it('should remove special characters when specified', () => {
      expect(normalizeText('Hello, World!', { removeSpecialChars: true })).toBe('Hello World');
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeText('')).toBe('');
      expect(normalizeText(null as any)).toBe('');
      expect(normalizeText(undefined as any)).toBe('');
      expect(normalizeText(123 as any)).toBe('');
    });

    it('should combine multiple options', () => {
      expect(normalizeText('  Hello, World!  ', { 
        case: 'lower', 
        removeSpecialChars: true 
      })).toBe('hello world');
    });
  });

  describe('normalizeFQDN', () => {
    it('should normalize a simple FQDN', () => {
      expect(normalizeFQDN('Example.Com')).toBe('example.com');
    });

    it('should remove trailing dot', () => {
      expect(normalizeFQDN('example.com.')).toBe('example.com');
    });

    it('should handle complex FQDNs', () => {
      expect(normalizeFQDN('Mail.EXAMPLE.COM.')).toBe('mail.example.com');
    });

    it('should validate FQDN format', () => {
      expect(() => normalizeFQDN('invalid..domain')).toThrow('Invalid FQDN format');
      expect(() => normalizeFQDN('-invalid.domain')).toThrow('Invalid FQDN format');
      expect(() => normalizeFQDN('invalid-.domain')).toThrow('Invalid FQDN format');
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeFQDN('')).toBe('');
      expect(normalizeFQDN(null as any)).toBe('');
    });

    it('should handle single labels', () => {
      expect(normalizeFQDN('localhost')).toBe('localhost');
    });
  });

  describe('normalizeUUID', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';
    const validUUIDNoHyphens = '550e8400e29b41d4a716446655440000';

    it('should normalize UUID with hyphens', () => {
      expect(normalizeUUID(validUUID)).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should normalize UUID without hyphens', () => {
      expect(normalizeUUID(validUUIDNoHyphens)).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should handle different cases', () => {
      expect(normalizeUUID(validUUID.toUpperCase())).toBe(validUUID);
    });

    it('should convert to uppercase when specified', () => {
      expect(normalizeUUID(validUUID, { case: 'upper' }))
        .toBe('550E8400-E29B-41D4-A716-446655440000');
    });

    it('should preserve case when specified', () => {
      const mixedCase = '550E8400-e29b-41d4-A716-446655440000';
      expect(normalizeUUID(mixedCase, { case: 'preserve' })).toBe(mixedCase);
    });

    it('should validate UUID format', () => {
      expect(() => normalizeUUID('invalid-uuid')).toThrow('Invalid UUID format');
      expect(() => normalizeUUID('550e8400-e29b-41d4-a716')).toThrow('Invalid UUID format');
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeUUID('')).toBe('');
      expect(normalizeUUID(null as any)).toBe('');
    });

    it('should handle whitespace', () => {
      expect(normalizeUUID(`  ${validUUID}  `)).toBe(validUUID);
    });
  });

  describe('normalizeMAC', () => {
    const macVariations = [
      '00:1B:44:11:3A:B7',
      '00-1B-44-11-3A-B7',
      '001B44113AB7',
      '001B.4411.3AB7',
      '00 1B 44 11 3A B7'
    ];

    it('should normalize different MAC formats to colon-separated', () => {
      macVariations.forEach(mac => {
        expect(normalizeMAC(mac)).toBe('00:1b:44:11:3a:b7');
      });
    });

    it('should convert to uppercase when specified', () => {
      expect(normalizeMAC('00:1b:44:11:3a:b7', { case: 'upper' }))
        .toBe('00:1B:44:11:3A:B7');
    });

    it('should support different output formats', () => {
      const mac = '00:1B:44:11:3A:B7';
      
      expect(normalizeMAC(mac, { format: 'colon-separated' }))
        .toBe('00:1b:44:11:3a:b7');
      
      expect(normalizeMAC(mac, { format: 'dash-separated' }))
        .toBe('00-1b-44-11-3a-b7');
      
      expect(normalizeMAC(mac, { format: 'no-separator' }))
        .toBe('001b44113ab7');
      
      expect(normalizeMAC(mac, { format: 'dot-separated' }))
        .toBe('001b.4411.3ab7');
    });

    it('should validate MAC format', () => {
      expect(() => normalizeMAC('invalid-mac')).toThrow('Invalid MAC address format');
      expect(() => normalizeMAC('00:1B:44:11:3A')).toThrow('Invalid MAC address format');
      expect(() => normalizeMAC('GG:1B:44:11:3A:B7')).toThrow('Invalid MAC address format');
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeMAC('')).toBe('');
      expect(normalizeMAC(null as any)).toBe('');
    });
  });

  describe('normalizeSerial', () => {
    it('should normalize serial numbers', () => {
      expect(normalizeSerial('abc123')).toBe('ABC123');
    });

    it('should remove special characters by default', () => {
      expect(normalizeSerial('ABC-123_DEF')).toBe('ABC123DEF');
    });

    it('should preserve special characters when specified', () => {
      expect(normalizeSerial('ABC-123_DEF', { removeSpecialChars: false }))
        .toBe('ABC-123_DEF');
    });

    it('should convert to lowercase when specified', () => {
      expect(normalizeSerial('ABC123', { case: 'lower' })).toBe('abc123');
    });

    it('should preserve case when specified', () => {
      expect(normalizeSerial('AbC123', { case: 'preserve' })).toBe('AbC123');
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeSerial('')).toBe('');
      expect(normalizeSerial(null as any)).toBe('');
    });

    it('should handle whitespace', () => {
      expect(normalizeSerial('  ABC123  ')).toBe('ABC123');
    });
  });

  describe('normalizeIP', () => {
    describe('IPv4', () => {
      it('should normalize valid IPv4 addresses', () => {
        expect(normalizeIP('192.168.1.1')).toBe('192.168.1.1');
        expect(normalizeIP('192.168.001.001')).toBe('192.168.1.1');
        expect(normalizeIP('010.010.010.010')).toBe('10.10.10.10');
      });

      it('should validate IPv4 format', () => {
        expect(() => normalizeIP('192.168.1')).toThrow('Invalid IPv4 format');
        expect(() => normalizeIP('192.168.1.256')).toThrow('Invalid IPv4 octet');
        expect(() => normalizeIP('192.168.1.-1')).toThrow('Invalid IPv4 octet');
      });
    });

    describe('IPv6', () => {
      it('should normalize IPv6 addresses', () => {
        expect(normalizeIP('2001:0db8:85a3:0000:0000:8a2e:0370:7334'))
          .toBe('2001:db8:85a3:0:0:8a2e:370:7334');
      });

      it('should expand double colons', () => {
        expect(normalizeIP('2001:db8::8a2e:370:7334'))
          .toBe('2001:db8:0:0:0:8a2e:370:7334');
        
        expect(normalizeIP('::1')).toBe('0:0:0:0:0:0:0:1');
      });

      it('should validate IPv6 format', () => {
        expect(() => normalizeIP('2001:0db8::85a3::7334'))
          .toThrow('Invalid IPv6 format');
      });
    });

    it('should handle empty or invalid input', () => {
      expect(normalizeIP('')).toBe('');
      expect(normalizeIP(null as any)).toBe('');
    });
  });

  describe('applyNormalizer', () => {
    it('should apply text normalizer', () => {
      const config: NormalizerConfig = {
        type: 'text',
        options: { case: 'lower', trim: true }
      };
      
      expect(applyNormalizer('  HELLO  ', config)).toBe('hello');
    });

    it('should apply FQDN normalizer', () => {
      const config: NormalizerConfig = { type: 'fqdn' };
      
      expect(applyNormalizer('Example.Com.', config)).toBe('example.com');
    });

    it('should throw error for unknown normalizer type', () => {
      const config = { type: 'unknown' } as any;
      
      expect(() => applyNormalizer('test', config))
        .toThrow('Unknown normalizer type: unknown');
    });

    it('should provide context in error messages', () => {
      const config: NormalizerConfig = { type: 'uuid' };
      
      expect(() => applyNormalizer('invalid-uuid', config))
        .toThrow('Normalization failed for type uuid');
    });
  });

  describe('applyNormalizers', () => {
    it('should apply multiple normalizers', () => {
      const data = {
        hostname: '  EXAMPLE.COM.  ',
        serial: 'abc-123',
        mac: '00:1B:44:11:3A:B7'
      };
      
      const config = {
        hostname: { type: 'fqdn' as const },
        serial: { type: 'serial' as const },
        mac: { type: 'mac' as const }
      };

      const result = applyNormalizers(data, config);
      
      expect(result).toEqual({
        hostname: 'example.com',
        serial: 'ABC123',
        mac: '00:1b:44:11:3a:b7'
      });
    });

    it('should skip undefined and null values', () => {
      const data = {
        hostname: 'example.com',
        serial: null,
        mac: undefined
      };
      
      const config = {
        hostname: { type: 'fqdn' as const },
        serial: { type: 'serial' as const },
        mac: { type: 'mac' as const }
      };

      const result = applyNormalizers(data, config);
      
      expect(result).toEqual({
        hostname: 'example.com'
      });
    });

    it('should provide context in error messages', () => {
      const data = { uuid: 'invalid-uuid' };
      const config = { uuid: { type: 'uuid' as const } };
      
      expect(() => applyNormalizers(data, config))
        .toThrow("Failed to normalize attribute 'uuid'");
    });

    it('should handle empty configuration', () => {
      const data = { test: 'value' };
      const config = {};
      
      const result = applyNormalizers(data, config);
      
      expect(result).toEqual({});
    });
  });
});

// Tests de performance
describe('IRE Normalizers Performance', () => {
  it('should normalize text quickly', () => {
    const start = Date.now();
    
    for (let i = 0; i < 1000; i++) {
      normalizeText(`  Test String ${i}  `, { case: 'lower', removeSpecialChars: true });
    }
    
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(100); // Moins de 100ms pour 1000 opérations
  });

  it('should normalize FQDNs quickly', () => {
    const start = Date.now();
    
    for (let i = 0; i < 1000; i++) {
      normalizeFQDN(`HOST${i}.EXAMPLE.COM.`);
    }
    
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(100);
  });

  it('should normalize UUIDs quickly', () => {
    const start = Date.now();
    const uuid = '550e8400e29b41d4a716446655440000';
    
    for (let i = 0; i < 1000; i++) {
      normalizeUUID(uuid);
    }
    
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(100);
  });
});