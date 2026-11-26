import { expect, test } from '@playwright/test';
import { openEditor, savedElements, seedView } from './helpers';

test.use({ locale: 'it-IT' });

const C: [number, number] = [9.1911, 45.4642];
const square = (cx: number, cy: number, d: number) => ({
  type: 'Polygon',
  coordinates: [
    [
      [cx - d, cy - d],
      [cx + d, cy - d],
      [cx + d, cy + d],
      [cx - d, cy + d],
      [cx - d, cy - d],
    ],
  ],
});

test('click on the map picks an OSM area among several candidates', async ({ page }) => {
  await page.route('**/api/overpass?**', async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.fulfill({
      json: {
        candidates: [
          {
            osmType: 'way',
            osmId: 1,
            name: 'Edicola',
            kind: 'building=kiosk',
            areaM2: 40,
            tags: { building: 'kiosk' },
            geometry: square(C[0], C[1], 0.0001),
          },
          {
            osmType: 'way',
            osmId: 463529462,
            name: 'Piazza del Duomo',
            kind: 'place=square',
            areaM2: 17000,
            tags: { place: 'square', name: 'Piazza del Duomo' },
            geometry: square(C[0], C[1], 0.0012),
          },
        ],
      },
    });
  });
  await seedView(page, C, 17);
  const { at } = await openEditor(page);

  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Clic su piazza/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(0, 0));

  await expect(page.getByRole('status', { name: 'Cerco le aree in questo punto…' })).toBeVisible();
  const menu = page.getByRole('menu', { name: "Scegli l'area da evidenziare" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem')).toHaveCount(2);
  await menu.getByRole('menuitem', { name: /Piazza del Duomo/ }).hover();
  await menu.getByRole('menuitem', { name: /Piazza del Duomo/ }).click();

  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Piazza del Duomo');
  const els = await savedElements(page);
  expect(els).toHaveLength(1);
  expect(els[0]).toMatchObject({
    type: 'zone',
    origin: 'osm',
    osmRef: { type: 'way', id: 463529462 },
  });
});

test('shows a clear message when the OSM service fails', async ({ page }) => {
  await page.route('**/api/overpass?**', (route) =>
    route.fulfill({ status: 504, json: { error: { code: 'upstream_timeout', message: 'x' } } }),
  );
  await seedView(page, C, 17);
  const { at } = await openEditor(page);
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Clic su piazza/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(0, 0));
  await expect(page.getByText('Il servizio OpenStreetMap non risponde')).toBeVisible({
    timeout: 15_000,
  });
});
