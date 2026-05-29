import OpenAI from 'openai';
import { env } from '../config/env';

const client = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
  baseURL: env.OPENAI_BASE_URL,
});

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await client.embeddings.create({
    model: env.EMBEDDING_MODEL,
    input: text.slice(0, 8000), // safety limit
    encoding_format: 'float',
  });
  return response.data[0].embedding;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const response = await client.embeddings.create({
    model: env.EMBEDDING_MODEL,
    input: texts.map(t => t.slice(0, 8000)),
    encoding_format: 'float',
  });
  return response.data.map(d => d.embedding);
}