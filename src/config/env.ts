import dotenv from 'dotenv';
dotenv.config();

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
}

function getEnvFloat(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseFloat(value) : defaultValue;
}

export const env = {
  PORT: getEnvNumber('PORT', 3000),
  NODE_ENV: getEnv('NODE_ENV', 'development'),
  DATABASE_URL: getEnv('DATABASE_URL'),
  OPENAI_API_KEY: getEnv('OPENAI_API_KEY'),
  OPENAI_BASE_URL: getEnv('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
  EMBEDDING_MODEL: getEnv('EMBEDDING_MODEL', 'text-embedding-3-small'),
  LLM_MODEL: getEnv('LLM_MODEL', 'gpt-4o-mini'),
  JWT_SECRET: getEnv('JWT_SECRET'),
  JWT_EXPIRES_IN: getEnv('JWT_EXPIRES_IN', '24h'),
  REDIS_URL: process.env.REDIS_URL,
  CHUNK_SIZE: getEnvNumber('CHUNK_SIZE', 1000),
  CHUNK_OVERLAP: getEnvNumber('CHUNK_OVERLAP', 200),
  SIMILARITY_THRESHOLD: getEnvFloat('SIMILARITY_THRESHOLD', 0.75),
  MAX_RETRIEVAL_RESULTS: getEnvNumber('MAX_RETRIEVAL_RESULTS', 5),
};