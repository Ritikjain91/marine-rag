import { pool } from '../models/database';
import { Document, Chunk } from '../models/types';
import { v4 as uuidv4 } from 'uuid';
import pdfParse from 'pdf-parse';
import { chunkText } from '../rag/chunker';
import { generateEmbeddings } from '../rag/embeddings';

export async function uploadDocument(
  tenantId: string,
  fileBuffer: Buffer,
  filename: string
): Promise<{ document: Document; chunks: number }> {
  // Extract text
  let content: string;
  try {
    const pdfData = await pdfParse(fileBuffer);
    content = pdfData.text;
  } catch (err) {
    throw new Error('Failed to parse PDF. Ensure the file is a valid PDF document.');
  }

  if (content.trim().length < 10) {
    throw new Error('PDF contains insufficient text content.');
  }

  // Insert document
  const docId = uuidv4();
  const { rows: docRows } = await pool.query(
    `INSERT INTO documents (id, tenant_id, filename, content, metadata, created_at) 
     VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
    [docId, tenantId, filename, content, { size: fileBuffer.length, pages: content.length / 3000 }]
  );

  // Chunk and embed
  const chunks = chunkText(content, docId);
  const chunkTexts = chunks.map(c => c.content);
  const embeddings = await generateEmbeddings(chunkTexts);

  // Insert chunks with tenant isolation
  let insertedCount = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunkId = uuidv4();
    const embeddingStr = `[${embeddings[i].join(',')}]`;
    await pool.query(
      `INSERT INTO chunks (id, tenant_id, document_id, content, embedding, metadata, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [chunkId, tenantId, docId, chunks[i].content, embeddingStr, chunks[i].metadata]
    );
    insertedCount++;
  }

  return {
    document: mapDocument(docRows[0]),
    chunks: insertedCount,
  };
}

export async function listDocuments(tenantId: string): Promise<Document[]> {
  const { rows } = await pool.query(
    `SELECT * FROM documents WHERE tenant_id = $1 ORDER BY created_at DESC`,
    [tenantId]
  );
  return rows.map(mapDocument);
}

export async function deleteDocument(tenantId: string, documentId: string): Promise<boolean> {
  // Tenant isolation enforced: only delete if tenant matches
  const { rowCount } = await pool.query(
    `DELETE FROM documents WHERE id = $1 AND tenant_id = $2`,
    [documentId, tenantId]
  );
  return (rowCount ?? 0) > 0;
}

export async function getDocument(tenantId: string, documentId: string): Promise<Document | null> {
  const { rows } = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND tenant_id = $2`,
    [documentId, tenantId]
  );
  if (rows.length === 0) return null;
  return mapDocument(rows[0]);
}

function mapDocument(row: any): Document {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    filename: row.filename,
    content: row.content,
    metadata: row.metadata,
    createdAt: row.created_at,
  };
}