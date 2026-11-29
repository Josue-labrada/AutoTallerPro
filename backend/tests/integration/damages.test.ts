// Pruebas de integración del registro de daños y fotografías (/api/work-orders/:orderId/damages).
// CP-04: varias zonas, cada daño conserva su zona.
// CP-05: observaciones de máximo 300 caracteres que persisten.
// CP-06: imagen válida se guarda y se recupera; archivo inválido o demasiado grande se rechaza.
// CP-19: subir una foto mientras se consultan otras funciones; todas se atienden.
// Requiere PostgreSQL y MinIO encendidos (docker compose up -d).

import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../src/app/app.js';
import { pool } from '../../src/config/db.js';
import { deleteObject, ensureBucket } from '../../src/config/storage.js';
import { createVehicleWithOrder, loginAsAdmin, type Agent } from './helpers.js';

/** PNG real de 1x1 píxel. */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let admin: Agent;
let orderId: string;
let vehicleId: string;

const damagesUrl = (id: string) => `/api/work-orders/${id}/damages`;

beforeAll(async () => {
  await ensureBucket(3);
  admin = await loginAsAdmin();
  ({ orderId, vehicleId } = await createVehicleWithOrder(admin));
});

afterAll(async () => {
  try {
    const photos = await pool.query<{ photo_key: string }>(
      'SELECT photo_key FROM damage_reports WHERE work_order_id = $1 AND photo_key IS NOT NULL',
      [orderId],
    );
    for (const row of photos.rows) await deleteObject(row.photo_key).catch(() => undefined);
    await pool.query('DELETE FROM damage_reports WHERE work_order_id = $1', [orderId]);
    await pool.query('DELETE FROM work_orders WHERE id = $1', [orderId]);
    await pool.query('DELETE FROM vehicles WHERE id = $1', [vehicleId]);
  } finally {
    await pool.end();
  }
});

describe('acceso', () => {
  it('un invitado no puede ver ni registrar daños (401)', async () => {
    expect((await request(app).get(damagesUrl(orderId))).status).toBe(401);
    expect(
      (await request(app).post(damagesUrl(orderId)).field('zone', 'COFRE').field('description', 'x')).status,
    ).toBe(401);
  });

  it('una orden que no existe responde 404', async () => {
    const res = await admin.get(damagesUrl(randomUUID()));
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('La orden no existe.');
  });
});

describe('CP-04: varias zonas', () => {
  it('registra daños en varias zonas y cada uno conserva su zona', async () => {
    const zones = ['FRONTAL', 'COFRE', 'LATERAL_DER_TRASERO'] as const;
    for (const zone of zones) {
      const res = await admin.post(damagesUrl(orderId)).field('zone', zone).field('description', `Daño en ${zone}`);
      expect(res.status).toBe(201);
      expect(res.body.zone).toBe(zone);
      expect(res.body.photoUrl).toBeNull();
    }

    const list = await admin.get(damagesUrl(orderId));
    expect(list.status).toBe(200);
    for (const zone of zones) {
      const found = list.body.find((d: { zone: string }) => d.zone === zone);
      expect(found?.description).toBe(`Daño en ${zone}`);
    }
  });

  it('rechaza una zona que no existe (400)', async () => {
    const res = await admin.post(damagesUrl(orderId)).field('zone', 'MOTOR_INVENTADO').field('description', 'x');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Selecciona una zona válida del vehículo.');
  });
});

describe('CP-05: observaciones', () => {
  it('guarda una observación de exactamente 300 caracteres y persiste al volver a consultar', async () => {
    const text = 'a'.repeat(300);
    const created = await admin.post(damagesUrl(orderId)).field('zone', 'TECHO').field('description', text);
    expect(created.status).toBe(201);

    // "Recargar" = una consulta nueva al backend: el dato viene de PostgreSQL.
    const list = await admin.get(damagesUrl(orderId));
    const found = list.body.find((d: { id: string }) => d.id === created.body.id);
    expect(found?.description).toBe(text);
  });

  it('rechaza una observación de 301 caracteres (400)', async () => {
    const res = await admin.post(damagesUrl(orderId)).field('zone', 'TECHO').field('description', 'a'.repeat(301));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('La descripción admite máximo 300 caracteres.');
  });

  it('rechaza una observación vacía (400)', async () => {
    const res = await admin.post(damagesUrl(orderId)).field('zone', 'TECHO').field('description', '   ');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Describe el daño.');
  });
});

describe('CP-06: fotografías', () => {
  it('guarda una imagen válida y la recupera con los mismos bytes', async () => {
    const created = await admin
      .post(damagesUrl(orderId))
      .field('zone', 'CAJUELA')
      .field('description', 'Golpe con foto')
      .attach('photo', PNG_1X1, { filename: 'golpe.png', contentType: 'image/png' });
    expect(created.status).toBe(201);
    expect(created.body.photoUrl).toBe(`${damagesUrl(orderId)}/${created.body.id}/photo`);

    const photo = await admin.get(created.body.photoUrl).buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(photo.body as Buffer, PNG_1X1)).toBe(0);
  });

  it('rechaza un archivo de texto con extensión .png (400) y no guarda el daño', async () => {
    const before = (await admin.get(damagesUrl(orderId))).body.length;
    const res = await admin
      .post(damagesUrl(orderId))
      .field('zone', 'CAJUELA')
      .field('description', 'Archivo falso')
      .attach('photo', Buffer.from('esto es texto, no una imagen'), {
        filename: 'falso.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('La foto debe ser una imagen JPG, PNG o WebP válida.');
    expect((await admin.get(damagesUrl(orderId))).body.length).toBe(before);
  });

  it('rechaza un archivo de más de 5 MB (400)', async () => {
    const big = Buffer.concat([PNG_1X1, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await admin
      .post(damagesUrl(orderId))
      .field('zone', 'CAJUELA')
      .field('description', 'Foto enorme')
      .attach('photo', big, { filename: 'enorme.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('La foto no puede pesar más de 5 MB.');
  });

  it('una foto que no existe responde 404', async () => {
    const res = await admin.get(`${damagesUrl(orderId)}/${randomUUID()}/photo`);
    expect(res.status).toBe(404);
  });
});

describe('CP-19: operaciones simultáneas', () => {
  it('atiende la subida de una foto mientras se consultan órdenes, vehículos y daños', async () => {
    const [upload, orders, vehicles, damages] = await Promise.all([
      admin
        .post(damagesUrl(orderId))
        .field('zone', 'PARABRISAS')
        .field('description', 'Subida simultánea')
        .attach('photo', PNG_1X1, { filename: 'simultanea.png', contentType: 'image/png' }),
      admin.get('/api/work-orders'),
      admin.get('/api/vehicles'),
      admin.get(damagesUrl(orderId)),
    ]);
    expect(upload.status).toBe(201);
    expect(orders.status).toBe(200);
    expect(vehicles.status).toBe(200);
    expect(damages.status).toBe(200);
  });
});
