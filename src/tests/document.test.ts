import request from 'supertest';
import { createApp } from '../app';
import { pool } from '../models/database';
import { generateToken } from '../middleware/auth';
import express from 'express';
import fs from 'fs';
import path from 'path';

describe('Document API', () => {
  let app: express.Application;
  let tenantId: string;
  let token: string;

  beforeAll(async () => {
    const { app: a } = await createApp();
    app = a;

    // Create tenant
    const tenantRes = await request(app).post('/tenant').send({ name: 'Test Tenant' });
    tenantId = tenantRes.body.tenant.id;

    // Generate token (mock user in tenant)
    token = generateToken('user-1', tenantId, 'admin');
  });

  afterAll(async () => {
    await pool.end();
  });

  test('POST /tenant/:id/documents rejects non-PDF', async () => {
    const res = await request(app)
      .post(`/tenant/${tenantId}/documents`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('fake text'), 'test.txt');

    expect(res.status).toBe(400);
  });

  test('GET /tenant/:id/documents lists empty initially', async () => {
    const res = await request(app)
      .get(`/tenant/${tenantId}/documents`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
  });
});