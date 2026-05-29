import { pool } from '../models/database';
import { QueryRequest, QueryResponse, UserContext } from '../models/types';
import { generateEmbedding } from '../rag/embeddings';
import { retrieveChunks } from '../rag/retriever';
import { generateAnswer, generateAnswerStream } from '../rag/llm';
import {
  checkPromptInjection,
  checkOutOfScope,
  checkRetrievalConfidence,
  buildContext,
  sanitizeInput,
} from '../rag/guardrails';
import { getTenantById } from './tenantService';
import { CacheProvider } from '../models/types';

export async function processQuery(
  tenantId: string,
  request: QueryRequest,
  userContext: UserContext,
  cache?: CacheProvider
): Promise<QueryResponse> {
  // 1. Sanitize input
  const question = sanitizeInput(request.question);

  // 2. Guardrails: Prompt Injection
  const injectionCheck = checkPromptInjection(question);
  if (!injectionCheck.allowed) {
    return {
      answer: 'I cannot process this request due to a security policy violation.',
      sources: [],
      confidence: 0,
      guardrailsTriggered: injectionCheck.triggered,
    };
  }

  // 3. Guardrails: Out-of-scope
  const scopeCheck = checkOutOfScope(question);
  if (!scopeCheck.allowed) {
    return {
      answer: 'This question appears to be outside the scope of your knowledge base.',
      sources: [],
      confidence: 0,
      guardrailsTriggered: scopeCheck.triggered,
    };
  }

  // 4. Check cache
  const cacheKey = `query:${tenantId}:${Buffer.from(question).toString('base64')}`;
  if (cache) {
    const cached = await cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  // 5. Generate embedding
  const queryEmbedding = await generateEmbedding(question);

  // 6. Retrieve with strict tenant isolation
  const sources = (await retrieveChunks({
    tenantId,
    queryEmbedding,
    topK: request.topK,
    hybrid: true,
    queryText: question,
  })) as unknown as any[];

  // 7. Guardrails: Retrieval confidence
  const confidenceCheck = checkRetrievalConfidence(sources);
  if (!confidenceCheck.allowed) {
    return {
      answer: confidenceCheck.reason || 'I could not find relevant information in your documents.',
      sources: sources.slice(0, 3),
      confidence: sources.length > 0 ? sources[0].similarity : 0,
      guardrailsTriggered: confidenceCheck.triggered,
    };
  }

  // 8. Build context
  const context = buildContext(sources);
  const tenant = await getTenantById(tenantId);

  // 9. Generate answer
  const answer = await generateAnswer({
    question,
    context,
    sources,
    tenantName: tenant?.name,
  });

  const response: QueryResponse = {
    answer,
    sources,
    confidence: sources.reduce((s, src) => s + src.similarity, 0) / sources.length,
    guardrailsTriggered: [],
  };

  // 10. Cache result (5 min TTL)
  if (cache) {
    await cache.set(cacheKey, JSON.stringify(response), 300);
  }

  return response;
}

export async function processQueryStream(
  tenantId: string,
  request: QueryRequest,
  userContext: UserContext,
  onChunk: (chunk: string) => void
): Promise<QueryResponse> {
  const question = sanitizeInput(request.question);

  const injectionCheck = checkPromptInjection(question);
  if (!injectionCheck.allowed) {
    onChunk('I cannot process this request due to a security policy violation.');
    return {
      answer: 'I cannot process this request due to a security policy violation.',
      sources: [],
      confidence: 0,
      guardrailsTriggered: injectionCheck.triggered,
    };
  }

  const scopeCheck = checkOutOfScope(question);
  if (!scopeCheck.allowed) {
    onChunk('This question appears to be outside the scope of your knowledge base.');
    return {
      answer: 'This question appears to be outside the scope of your knowledge base.',
      sources: [],
      confidence: 0,
      guardrailsTriggered: scopeCheck.triggered,
    };
  }

  const queryEmbedding = await generateEmbedding(question);

  const sources = (await retrieveChunks({
    tenantId,
    queryEmbedding,
    topK: request.topK,
    hybrid: true,
    queryText: question,
  })) as unknown as any[];

  const confidenceCheck = checkRetrievalConfidence(sources);
  if (!confidenceCheck.allowed) {
    const msg = confidenceCheck.reason || 'I could not find relevant information.';
    onChunk(msg);
    return {
      answer: msg,
      sources: sources.slice(0, 3),
      confidence: sources.length > 0 ? sources[0].similarity : 0,
      guardrailsTriggered: confidenceCheck.triggered,
    };
  }

  const context = buildContext(sources);
  const tenant = await getTenantById(tenantId);

  let fullAnswer = '';
  await generateAnswerStream(
    {
      question,
      context,
      sources,
      tenantName: tenant?.name,
    },
    (chunk) => {
      fullAnswer += chunk;
      onChunk(chunk);
    }
  );

  return {
    answer: fullAnswer,
    sources,
    confidence: sources.reduce((s, src) => s + src.similarity, 0) / sources.length,
    guardrailsTriggered: [],
  };
}