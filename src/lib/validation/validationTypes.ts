export type ValidationStatus = 'VALID' | 'INVALID' | 'UNKNOWN' | 'NEEDS_REVIEW';

export interface ValidationIssue {
  code: string;
  message: string;
  field?: string;
}

export interface StatValidationResult {
  status: ValidationStatus;
  id: string;
  value: number;
  scaledValue: number | null;
  rolls: number | null;
  reason?: string;
}
