/**
 * Types pour le système d'identification IRE
 */

// Scopes d'unicité
export type IdentityScope = 'global' | 'environment' | 'site';

// Types de normalisateurs
export type NormalizerType = 'text' | 'fqdn' | 'uuid' | 'mac' | 'serial' | 'ip';

// Configuration d'un normalisateur
export interface NormalizerConfig {
  type: NormalizerType;
  options?: {
    case?: 'lower' | 'upper' | 'preserve';
    trim?: boolean;
    removeSpecialChars?: boolean;
    format?: string; // Format pattern pour certains types
  };
}

// Configuration des normalisateurs par attribut
export interface NormalizersConfig {
  [attributeName: string]: NormalizerConfig;
}

// Règle d'identification
export interface IREIdentityRule {
  rule_id: number;
  class_id: number;
  name: string;
  priority: number;
  is_active: boolean;
  attributes: string[];
  normalizers: NormalizersConfig;
  scope: IdentityScope;
  scope_value?: string;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

// Requête de création de règle d'identification
export interface IREIdentityRuleCreateRequest {
  class_id: number;
  name: string;
  priority?: number;
  is_active?: boolean;
  attributes: string[];
  normalizers?: NormalizersConfig;
  scope?: IdentityScope;
  scope_value?: string;
  description?: string;
}

// Requête de mise à jour de règle d'identification
export interface IREIdentityRuleUpdateRequest {
  name?: string;
  priority?: number;
  is_active?: boolean;
  attributes?: string[];
  normalizers?: NormalizersConfig;
  scope?: IdentityScope;
  scope_value?: string;
  description?: string;
}

// Identifiant de CI
export interface CIIdentifier {
  identifier_id: number;
  ci_id: number;
  rule_id: number;
  identifier_value: string;
  normalized_value: string;
  source_data: Record<string, any>;
  is_active: boolean;
  created_at: Date;
  deactivated_at?: Date;
}

// Requête de création d'identifiant
export interface CIIdentifierCreateRequest {
  ci_id: number;
  rule_id: number;
  identifier_value: string;
  normalized_value: string;
  source_data: Record<string, any>;
  is_active?: boolean;
}

// Résultat d'identification
export interface IdentificationResult {
  success: boolean;
  ci_id?: number;
  rule_applied?: IREIdentityRule;
  identifiers_found?: CIIdentifier[];
  ambiguous_matches?: CIIdentifier[];
  confidence_score?: number;
  suggestions?: string[];
  error?: string;
}

// Candidat d'identification
export interface IdentificationCandidate {
  ci_id: number;
  ci_name: string;
  rule_id: number;
  rule_name: string;
  identifier: CIIdentifier;
  confidence_score: number;
  match_details: {
    matched_attributes: string[];
    source_values: Record<string, any>;
    normalized_values: Record<string, any>;
  };
}

// Requête d'identification
export interface IdentifyRequest {
  class_id: number;
  attributes: Record<string, any>;
  scope?: IdentityScope;
  scope_value?: string;
  source?: string;
  strict_mode?: boolean; // Si true, échoue en cas d'ambiguïté
}

// Valeurs normalisées
export interface NormalizedValues {
  [attributeName: string]: string;
}

// Contexte d'identification
export interface IdentificationContext {
  source: string;
  user?: string;
  request_id?: string;
  timestamp: Date;
  class_id: number;
  scope: IdentityScope;
  scope_value?: string;
}