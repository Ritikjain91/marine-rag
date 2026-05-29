import { pool } from '../models/database';
import { SourceDocument } from '../models/types';
import { env } from '../config/env';

export interface RetrievalOptions {
  tenantId: string;
  queryEmbedding: number[];
  topK?: number;
  similarityThreshold?: number;
  hybrid?: boolean;
  queryText?: string;
}

export async function retrieveChunks(options: RetrievalOptions): Promise<SourceDocument[]> {
  const {
    tenantId,
    queryEmbedding,
    topK = env.MAX_RETRIEVAL_RESULTS,
    similarityThreshold = env.SIMILARITY_THRESHOLD,
    hybrid = true,
    queryText,
  } = options;

  const vectorStr = `[${queryEmbedding.join(',')}]`;
  let results: SourceDocument[] = [];

  if (hybrid && queryText) {
    const hybridQuery = `
      WITH vector_scores AS (
        SELECT 
          c.id,
          c.document_id,
          c.content,
          1 - (c.embedding <=> $1::vector) as vector_score
        FROM chunks c
        WHERE c.tenant_id = $2
      ),
      text_scores AS (
        SELECT 
          c.id,
          ts_rank(to_tsvector('english', c.content), plainto_tsquery('english', $3)) as text_score
        FROM chunks c
        WHERE c.tenant_id = $2
          AND to_tsvector('english', c.content) @@ plainto_tsquery('english', $3)
      )
      SELECT 
        vs.id,
        vs.document_id,
        d.filename,
        vs.content as chunk_content,
        vs.vector_score,
        COALESCE(ts.text_score, 0) as text_score,
        (vs.vector_score * 0.7 + COALESCE(ts.text_score, 0) * 0.3) as combined_score
      FROM vector_scores vs
      LEFT JOIN text_scores ts ON vs.id = ts.id
      JOIN documents d ON vs.document_id = d.id
      WHERE vs.vector_score > $4
      ORDER BY combined_score DESC
      LIMIT $5
    `;

    const { rows } = await pool.query(hybridQuery, [
      vectorStr,
      tenantId,
      queryText,
      similarityThreshold,
      topK,
    ]);

    results = rows.map(r => ({
      documentId: r.document_id,
      filename: r.filename,
      chunkContent: r.chunk_content,
      similarity: parseFloat(r.combined_score),
    }));
  } else {
    const vectorQuery = `
      SELECT 
        c.id,
        c.document_id,
        d.filename,
        c.content as chunk_content,
        1 - (c.embedding <=> $1::vector) as similarity
      FROM chunks c
      JOIN documents d ON c.document_id = d.id
      WHERE c.tenant_id = $2
        AND 1 - (c.embedding <=> $1::vector) > $3
      ORDER BY c.embedding <=> $1::vector
      LIMIT $4
    `;

    const { rows } = await pool.query(vectorQuery, [
      vectorStr,
      tenantId,
      similarityThreshold,
      topK,
    ]);

    results = rows.map(r => ({
      documentId: r.document_id,
      filename: r.filename,
      chunkContent: r.chunk_content,
      similarity: parseFloat(r.similarity),
    }));
  }

  return results;
}