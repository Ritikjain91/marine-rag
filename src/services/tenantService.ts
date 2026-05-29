import { pool } from '../models/database';
import { Tenant, CreateTenantSchema } from '../models/types';
import { v4 as uuidv4 } from 'uuid';
import bcryptjs from 'bcryptjs';

export async function createTenant(data: unknown): Promise<{ tenant: Tenant; apiKey: string }> {
  const parsed = CreateTenantSchema.parse(data);
  const id = uuidv4();
  const apiKey = `mk_${uuidv4().replace(/-/g, '')}`;
  const apiKeyHash = await bcryptjs.hash(apiKey, 10);

  const { rows } = await pool.query(
    `INSERT INTO tenants (id, name, api_key_hash, created_at) VALUES ($1, $2, $3, NOW()) RETURNING *`,
    [id, parsed.name, apiKeyHash]
  );

  return {
    tenant: mapTenant(rows[0]),
    apiKey,
  };
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  const { rows } = await pool.query(`SELECT * FROM tenants WHERE id = $1`, [id]);
  if (rows.length === 0) return null;
  return mapTenant(rows[0]);
}

export async function validateTenantApiKey(tenantId: string, apiKey: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT api_key_hash FROM tenants WHERE id = $1`, [tenantId]);
  if (rows.length === 0) return false;
  if (!rows[0].api_key_hash) return false;
  return bcryptjs.compare(apiKey, rows[0].api_key_hash);
}

function mapTenant(row: any): Tenant {
  return {
    id: row.id,
    name: row.name,
    apiKey: undefined, // Never return hash
    createdAt: row.created_at,
  };
}