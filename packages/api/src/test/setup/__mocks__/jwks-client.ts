/**
 * Mock pour jwks-client dans les tests
 * Simule le comportement du client JWKS sans faire de requêtes réseau
 */

export default function jwksClient() {
  return {
    getSigningKey: jest.fn().mockImplementation((kid: string) => {
      // Simulation d'une clé publique pour les tests
      const mockPublicKey = `-----BEGIN CERTIFICATE-----
MIICmzCCAYMCBgF4hr7KlzANBgkqhkiG9w0BAQsFADBOMRswGQYDVQQDDBJ0ZXN0
LWtleWNsb2FrLXJlYWxtMQ8wDQYDVQQKDAZLZXljbG9hazEOMAwGA1UECwwFcmVh
bG0xDjAMBgNVBAcMBXJlYWxtMB4XDTI0MDcyOTEwMDAwMFoXDTI0MDcyOTEwMDAw
MFowTjEbMBkGA1UEAwwSdGVzdC1rZXljbG9hay1yZWFsbTEPMA0GA1UECgwGS2V5
Y2xvYWsxDjAMBgNVBAsMBXJlYWxtMQ4wDAYDVQQHDAVyZWFsbTCCASIwDQYJKoZI
hvcNAQEBBQADggEPADCCAQoCggEBAMockN7PfKZcjPNUgd0YBfRjWZZK3Z8Z7o
TEST_CERTIFICATE_DATA_FOR_JWKS_MOCK
-----END CERTIFICATE-----`;

      return Promise.resolve({
        kid,
        getPublicKey: () => mockPublicKey,
        publicKey: mockPublicKey,
        rsaPublicKey: mockPublicKey,
      });
    }),
  };
}
