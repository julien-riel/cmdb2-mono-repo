// Type definitions for jwks-client
declare module 'jwks-client' {
  export interface JwksClientOptions {
    jwksUri: string;
    cache?: boolean;
    cacheMaxAge?: number;
    rateLimit?: boolean;
    jwksRequestsPerMinute?: number;
    jwksRequestsPerSecond?: number;
    timeout?: number;
    strictSsl?: boolean;
  }

  export interface SigningKey {
    getPublicKey(): string;
    getPublicKey(callback: (err: Error | null, key: string) => void): void;
  }

  export interface JwksClient {
    getSigningKey(kid: string): Promise<SigningKey>;
    getSigningKey(kid: string, callback: (err: Error | null, key: SigningKey) => void): void;
  }

  export default function jwksClient(options: JwksClientOptions): JwksClient;
}
