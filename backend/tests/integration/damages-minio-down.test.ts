// CP-06 y CP-19 con MinIO caído: la foto falla con un error controlado y el resto del sistema sigue atendiendo.
//
// Por defecto se simula la caída apuntando el backend a un puerto cerrado, para que la prueba
// corra sola (también en CI). Para probar con MinIO apagado de verdad:
//   docker compose stop minio
//   $env:MINIO_REAL_STOP="1"; npx vitest run tests/integration/damages-minio-down.test.ts
//   docker compose start minio

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

if (process.env['MINIO_REAL_STOP'] !== '1') process.env['MINIO_PORT'] = '1';

// Se importan después de cambiar el puerto, porque el cliente de MinIO se crea al importar.
const { pool } = await import('../../src/config/db.js');
const { createVehicleWithOrder, loginAsAdmin } = await import('./helpers.js');
type Agent = Awaited<ReturnType<typeof loginAsAdmin>>;

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let admin: Agent;
let orderId: string;
let vehicleId: string;
const damagesUrl = () => `/api/work-orders/${orderId}/damages`;

beforeAll(async () => {
  admin = await loginAsAdmin();
  ({ orderId, vehicleId } = await createVehicleWithOrder(admin));
});

afterAll(async () => {
  try {
    await pool.query('DELETE FROM damage_reports WHERE work_order_id = $1', [orderId]);
    await pool.query('DELETE FROM work_orders WHERE id = $1', [orderId]);
    await pool.query('DELETE FROM vehicles WHERE id = $1', [vehicleId]);
  } finally {
    await pool.end();
  }
});

describe('MinIO no disponible', () => {
  it('CP-06: subir una foto responde 500 con mensaje genérico y no guarda el daño', async () => {
    const res = await admin
      .post(damagesUrl())
      .field('zone', 'COFRE')
      .field('description', 'Foto con MinIO caído')
      .attach('photo', PNG_1X1, { filename: 'golpe.png', contentType: 'image/png' });
    expect(res.status).toBe(500);
    // No se filtran detalles internos (host, puerto, credenciales) al cliente.
    expect(res.body).toEqual({ message: 'Error interno del servidor.' });

    const list = await admin.get(damagesUrl());
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(0);
  }, 30_000);

  it('CP-19: un daño sin foto se registra aunque MinIO esté caído', async () => {
    const res = await admin.post(damagesUrl()).field('zone', 'TECHO').field('description', 'Sin foto');
    expect(res.status).toBe(201);
  });

  it('CP-19: mientras falla la foto, las consultas de órdenes y vehículos siguen respondiendo', async () => {
    const [upload, orders, vehicles] = await Promise.all([
      admin
        .post(damagesUrl())
        .field('zone', 'PARABRISAS')
        .field('description', 'Simultánea con MinIO caído')
        .attach('photo', PNG_1X1, { filename: 'simultanea.png', contentType: 'image/png' }),
      admin.get('/api/work-orders'),
      admin.get('/api/vehicles'),
    ]);
    expect(upload.status).toBe(500);
    expect(orders.status).toBe(200);
    expect(vehicles.status).toBe(200);
  }, 30_000);
});
