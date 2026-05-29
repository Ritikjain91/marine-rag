import { createClient, RedisClientType } from 'redis';
import { env } from '../config/env';
import { CacheProvider } from '../models/types';

class RedisCache implements CacheProvider {
  private client: RedisClientType;

  constructor() {
    this.client = createClient({ url: env.REDIS_URL });
    this.client.on('error', (err) => console.error('Redis error', err));
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setEx(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }
}

class MemoryCache implements CacheProvider {
  private store = new Map<string, { value: string; expiry: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiry = ttlSeconds ? Date.now() + ttlSeconds * 1000 : Number.MAX_SAFE_INTEGER;
    this.store.set(key, { value, expiry });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

export async function createCache(): Promise<CacheProvider> {
  if (env.REDIS_URL) {
    const redis = new RedisCache();
    await redis.connect();
    console.log('Using Redis cache');
    return redis;
  }
  console.log('Using in-memory cache');
  return new MemoryCache();
}