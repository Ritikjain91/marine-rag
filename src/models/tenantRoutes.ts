import { z } from 'zod';

export const TenantSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  apiKey: z.string().optional(),
  createdAt: z.date(),
});

export const DocumentSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  filename: z.string(),
  content: z.string(),
  metadata: z.record(z.any()).default({}),
  createdAt: z.date(),
});

export const ChunkSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  documentId: z.string().uuid(),
  content: z.string(),
  embedding: z.array(z.number()).optional(),
  metadata: z.record(z.any()).default({}),
  createdAt: z.date(),
});

export const QueryRequestSchema = z.object({
  question: z.string().min(1).max(4000),
  stream: z.boolean().optional().default(false),
  topK: z.number().min(1).max(20).optional().default(5),
});

export const CreateTenantSchema = z.object({
  name: z.string().min(1).max(255),
});

export type Tenant = z.infer<<typeof TenantSchema>;
export type Document = z.infer<<typeof DocumentSchema>;
export type Chunk = z.infer<<typeof ChunkSchema>;
export type QueryRequest = z.infer<<typeof QueryRequestSchema>;

export interface QueryResponse {
  answer: string;
  sources: SourceDocument[];
  confidence: number;
  guardrailsTriggered: string[];
}

export interface SourceDocument {
  documentId: string;
  filename: string;
  chunkContent: string;
  similarity: number;
}

export interface UserContext {
  userId: string;
  tenantId: string;
  role: 'admin' | 'user';
}

export interface CacheProvider {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
}