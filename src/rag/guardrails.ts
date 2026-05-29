import { SourceDocument } from '../models/';
import { env } from '../config/env';

// Prompt injection patterns
const INJECTION_PATTERNS = [
  /ignore\s+(?:previous|all|above)?\s*instructions?/i,
  /system\s*prompt/i,
  /you\s+are\s+(?:now\s+)?(?:a\s+)?(?:helpful\s+)?/i,
  /DAN\s*mode/i,
  /jailbreak/i,
  /(?:forget|disregard)\s+(?:everything|all|previous)/i,
  /(?:new|different)\s+instructions?/i,
  /role\s*play/i,
  /developer\s*mode/i,
  /sudo\s*mode/i,
];

// Out-of-scope keywords (example for legal firms)
const OUT_OF_SCOPE_PATTERNS = [
  /write\s+(?:me\s+)?(?:a\s+)?code/i,
  /hack/i,
  /exploit/i,
  /password/i,
  /credit\s*card/i,
  /social\s*security/i,
];

export interface GuardrailResult {
  allowed: boolean;
  reason?: string;
  triggered: string[];
}

export function checkPromptInjection(input: string): GuardrailResult {
  const triggered: string[] = [];
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      triggered.push(`Prompt injection detected: ${pattern.source}`);
    }
  }
  if (triggered.length > 0) {
    return { allowed: false, reason: 'Potential prompt injection detected.', triggered };
  }
  return { allowed: true, triggered: [] };
}

export function checkOutOfScope(input: string): GuardrailResult {
  const triggered: string[] = [];
  for (const pattern of OUT_OF_SCOPE_PATTERNS) {
    if (pattern.test(input)) {
      triggered.push(`Out-of-scope pattern: ${pattern.source}`);
    }
  }
  if (triggered.length > 0) {
    return { allowed: false, reason: 'Question appears to be out of scope.', triggered };
  }
  return { allowed: true, triggered: [] };
}

export function checkRetrievalConfidence(sources: SourceDocument[]): GuardrailResult {
  if (sources.length === 0) {
    return {
      allowed: false,
      reason: 'No relevant documents found in your knowledge base.',
      triggered: ['low_confidence_no_results'],
    };
  }

  const avgSimilarity = sources.reduce((sum, s) => sum + s.similarity, 0) / sources.length;
  if (avgSimilarity < env.SIMILARITY_THRESHOLD) {
    return {
      allowed: false,
      reason: 'Retrieval confidence is too low to provide a reliable answer.',
      triggered: ['low_confidence_retrieval'],
    };
  }

  return { allowed: true, triggered: [] };
}

export function sanitizeInput(input: string): string {
  // Remove control characters and excessive whitespace
  return input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000); // Hard limit
}

export function buildContext(sources: SourceDocument[]): string {
  return sources
    .map((s, i) => `[Source ${i + 1}] ${s.filename} (relevance: ${(s.similarity * 100).toFixed(1)}%):\n${s.chunkContent}`)
    .join('\n\n---\n\n');
}