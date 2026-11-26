import { expect, test, type Page } from '@playwright/test';
import { openEditor, seedView } from './helpers';

test.use({ locale: 'it-IT' });

const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('event-map-editor:project')!).state.doc);

test('satellite basemap with optional labels', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Mappa di base' }).click();
  await page.getByRole('button', { name: 'Satellite' }).click();
  const labels = page.getByLabel('Nomi e punti di interesse sulla foto');
  await expect(labels).toBeChecked();
  await labels.uncheck();
  await page.waitForTimeout(700);
  expect(await saved(page)).toMatchObject({ basemap: 'satellite', satelliteLabels: false });
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('Esri');
});

test('hide and show single POIs in the visible area', async ({ page }) => {
  await seedView(page, [8.8745, 46.4005], 17);
  await openEditor(page);
  await page.getByRole('tab', { name: 'Mappa' }).click();
  // Turn on every POI category for a fuller list.
  for (const name of [
    'Ristoranti e bar',
    'Negozi',
    'Trasporti',
    'Servizi (WC, farmacie, bancomat)',
    'Parcheggi',
  ]) {
    await page.getByRole('checkbox', { name }).check();
  }
  const list = page.getByRole('list', { name: "Punti di interesse nell'area visibile" });
  await expect(list.getByRole('listitem').first()).toBeVisible({ timeout: 15_000 });

  const firstBox = list.getByRole('checkbox').first();
  await list.getByRole('listitem').first().click();
  await expect(firstBox).not.toBeChecked();
  await page.waitForTimeout(700);
  expect((await saved(page)).hiddenPois).toHaveLength(1);

  await page.getByRole('button', { name: 'Nascondi tutti' }).click();
  await page.waitForTimeout(700);
  expect((await saved(page)).hiddenPois.length).toBeGreaterThan(1);

  await page.getByRole('button', { name: 'Mostra tutti' }).click();
  await expect(firstBox).toBeChecked();
});
