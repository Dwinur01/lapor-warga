import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('Health & Error Handler', () => {
  const app = createApp();

  it('GET /api/v1/health mengembalikan success: true', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('laporwarga-server');
    expect(typeof res.body.data.timestamp).toBe('string');
  });

  it('mengembalikan 404 dengan format error baku untuk rute tidak dikenal', async () => {
    const res = await request(app).get('/api/v1/tidak-ada');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint GET /api/v1/tidak-ada tidak ditemukan',
      },
    });
  });
});
