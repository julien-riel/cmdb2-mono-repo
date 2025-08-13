/**
 * Point d'entrée pour tous les types IRE
 */

// Identity types
export * from './identity';

// Reconciliation types
export * from './reconciliation';

// Configuration types
export * from './config';

// Event types
export * from './events';

// Upsert types
export * from './upsert';

// Types communs IRE
export interface IREOperationContext {
  user?: string;
  request_id?: string;
  source: string;
  timestamp: Date;
  dry_run?: boolean;
  performance_tracking?: boolean;
}

export interface IREValidationError {
  field: string;
  message: string;
  code: string;
  value?: any;
}

export interface IREOperationResult {
  success: boolean;
  data?: any;
  errors?: IREValidationError[];
  warnings?: string[];
  processing_time_ms?: number;
  metadata?: Record<string, any>;
}

// Configuration des normaliseurs par défaut
export const DEFAULT_NORMALIZERS = {
  text: {
    type: 'text' as const,
    options: {
      case: 'lower' as const,
      trim: true,
      removeSpecialChars: false
    }
  },
  fqdn: {
    type: 'fqdn' as const,
    options: {
      case: 'lower' as const,
      trim: true
    }
  },
  uuid: {
    type: 'uuid' as const,
    options: {
      case: 'lower' as const,
      trim: true,
      format: 'canonical'
    }
  },
  mac: {
    type: 'mac' as const,
    options: {
      case: 'lower' as const,
      format: 'colon-separated'
    }
  },
  serial: {
    type: 'serial' as const,
    options: {
      case: 'upper' as const,
      trim: true,
      removeSpecialChars: true
    }
  },
  ip: {
    type: 'ip' as const,
    options: {
      format: 'canonical'
    }
  }
} as const;

// Constantes IRE
export const IRE_CONSTANTS = {
  MAX_IDENTIFIER_LENGTH: 500,
  MAX_NORMALIZED_LENGTH: 500,
  MAX_ATTRIBUTES_PER_RULE: 10,
  MAX_RULES_PER_CLASS: 50,
  MAX_POLICIES_PER_CLASS: 100,
  DEFAULT_TIMEOUT_MS: 5000,
  DEFAULT_BATCH_SIZE: 100,
  DEFAULT_CACHE_TTL_SECONDS: 300,
  DEFAULT_MAX_AMBIGUOUS_RESULTS: 10
} as const;