import { devices, expect, test, type Page } from '@playwright/test';
import { createVehicleWithOrder } from './helpers';

// Pruebas de sistema del mapa de daños (/mapeo-danos): CP-03, CP-04, CP-05 y CP-06.
// Requiere frontend (5173), backend (3000), PostgreSQL y MinIO encendidos.

/** PNG real de 1x1 píxel. */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const zone = (page: Page, label: string) => page.getByRole('button', { name: label, exact: false });
const description = (page: Page) => page.getByLabel('Descripción del daño');
const save = (page: Page) => page.getByRole('button', { name: 'Guardar daño' });

async function openOrder(page: Page, orderId: string) {
  await page.goto('/mapeo-danos');
  await page.getByLabel('Orden', { exact: true }).selectOption(orderId);
  await expect(page.getByRole('group', { name: /Diagrama del vehículo/ })).toBeVisible();
}

// CP-03 (US03)
test.describe('CP-03: visualización del diagrama', () => {
  test('en computadora el diagrama permite interactuar en menos de 2 s', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);

    const start = Date.now();
    await openOrder(page, order.orderId);
    await zone(page, 'Cofre').click();
    const elapsed = Date.now() - start;

    await expect(page.getByText('Zona seleccionada:')).toContainText('Cofre');
    test.info().annotations.push({ type: 'tiempo hasta interactuar (ms)', description: String(elapsed) });
    expect(elapsed).toBeLessThan(2000);
  });

  test('en móvil el diagrama cabe en la pantalla y se puede tocar', async ({ browser, request }, testInfo) => {
    const order = await createVehicleWithOrder(request);
    const context = await browser.newContext({
      ...devices['Pixel 7'],
      baseURL: testInfo.project.use.baseURL,
      storageState: '.auth/admin.json',
    });
    const page = await context.newPage();

    const start = Date.now();
    await openOrder(page, order.orderId);
    await zone(page, 'Techo').tap();
    const elapsed = Date.now() - start;

    await expect(page.getByText('Zona seleccionada:')).toContainText('Techo');
    const box = await page.getByRole('group', { name: /Diagrama del vehículo/ }).boundingBox();
    const width = page.viewportSize()?.width ?? 0;
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);

    await page.screenshot({ path: testInfo.outputPath('cp03-movil.png'), fullPage: true });
    testInfo.annotations.push({ type: 'tiempo hasta interactuar en móvil (ms)', description: String(elapsed) });
    expect(elapsed).toBeLessThan(2000);
    await context.close();
  });
});

// CP-04 (US04)
test.describe('CP-04: varias zonas', () => {
  test('registra daños en varias zonas y cada uno conserva su zona', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    const cases = [
      ['Parte frontal (defensa)', 'Defensa estrellada'],
      ['Cofre', 'Abolladura en cofre'],
      ['Lateral derecho trasero', 'Rayón en puerta trasera'],
    ] as const;

    for (const [label, text] of cases) {
      await zone(page, label).click();
      await description(page).fill(text);
      await save(page).click();
      await expect(page.getByRole('listitem').filter({ hasText: text })).toContainText(label);
    }

    await expect(page.getByText('Daños registrados (3)')).toBeVisible();
    for (const [label] of cases) {
      await expect(zone(page, `${label} (con daño registrado)`)).toBeVisible();
    }
  });
});

// CP-05 (US05)
test.describe('CP-05: observaciones', () => {
  test('la observación admite máximo 300 caracteres y persiste al recargar', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await zone(page, 'Techo').click();
    await description(page).fill('b'.repeat(305));
    await expect(description(page)).toHaveValue('b'.repeat(300));
    await save(page).click();
    await expect(page.getByText('Daños registrados (1)')).toBeVisible();

    await page.reload();
    await page.getByLabel('Orden', { exact: true }).selectOption(order.orderId);
    await expect(page.getByRole('listitem').filter({ hasText: 'b'.repeat(300) })).toContainText('Techo');
  });

  test('una observación vacía muestra error y no se guarda', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await zone(page, 'Techo').click();
    await save(page).click();
    await expect(page.getByRole('alert')).toHaveText('Describe el daño.');
    await expect(page.getByText('Daños registrados (0)')).toBeVisible();
  });
});

// CP-06 (US06)
test.describe('CP-06: fotografías', () => {
  test('una imagen válida se guarda y se muestra', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await zone(page, 'Cajuela').click();
    await description(page).fill('Golpe con foto');
    await page.getByLabel(/Foto/).setInputFiles({ name: 'golpe.png', mimeType: 'image/png', buffer: PNG_1X1 });
    await save(page).click();

    const photo = page.getByRole('img', { name: 'Foto del daño en Cajuela' });
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test('un archivo que no es imagen se rechaza con mensaje visible', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await page.getByLabel(/Foto/).setInputFiles({
      name: 'notas.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('texto'),
    });
    await expect(page.getByRole('alert')).toHaveText('La foto debe ser JPG, PNG o WebP.');
  });

  test('un archivo de texto renombrado a .png lo rechaza el backend con mensaje visible', async ({ page, request }) => {
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await zone(page, 'Cajuela').click();
    await description(page).fill('Archivo falso');
    await page.getByLabel(/Foto/).setInputFiles({
      name: 'falso.png',
      mimeType: 'image/png',
      buffer: Buffer.from('esto es texto, no una imagen'),
    });
    await save(page).click();
    await expect(page.getByRole('alert')).toHaveText('La foto debe ser una imagen JPG, PNG o WebP válida.');
    await expect(page.getByText('Daños registrados (0)')).toBeVisible();
  });

  // Solo con MinIO apagado de verdad:
  //   docker compose stop minio
  //   $env:MINIO_REAL_STOP="1"; npx playwright test mapeo-danos -g "MinIO"
  test('con MinIO apagado, subir una foto muestra un error visible', async ({ page, request }) => {
    test.skip(process.env['MINIO_REAL_STOP'] !== '1', 'Requiere detener MinIO (docker compose stop minio).');
    const order = await createVehicleWithOrder(request);
    await openOrder(page, order.orderId);

    await zone(page, 'Cajuela').click();
    await description(page).fill('Foto con MinIO apagado');
    await page.getByLabel(/Foto/).setInputFiles({ name: 'golpe.png', mimeType: 'image/png', buffer: PNG_1X1 });
    await save(page).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByText('Daños registrados (0)')).toBeVisible();
  });
});
