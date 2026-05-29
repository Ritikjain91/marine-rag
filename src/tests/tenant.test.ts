import request from 'supertest';
import { createApp } from '../app';
import { pool } from '../models/database';
import express from 'express';

describe('Tenant API', () => {
  let app: express.Application;

  beforeAll(async () => {
    const { app: a } = await createApp();
    app = a;
  });

  afterAll(async () => {
    await pool.end();
  });

  test('POST /tenant creates tenant', async () => {
    const res = await request(app).post('/tenant').send({ name: 'Acme Legal' });
    expect(res.status).toBe(201);
    expect(res.body.tenant).toHaveProperty('id');
    expect(res.body).toHaveProperty('apiKey');
  });

  test('POST /tenant fails without name', async () => {
    const res = await request(app).post('/tenant').send({});
    expect(res.status).toBe(400);
  });
});