import { expect, test } from '@playwright/test';
import { openEditor, savedElements } from './helpers';

test.use({ locale: 'it-IT' });

test('draw a polyline route, style it and reverse it', async ({ page }) => {
  const { at } = await openEditor(page);
  await page.getByRole('button', { name: 'Percorso (R)' }).click();
  await page.getByRole('menuitem', { name: /Polilinea/ }).click();
  await page.waitForTimeout(400);
  for (const [dx, dy] of [
    [-250, 100],
    [-100, -50],
    [80, 20],
    [220, -120],
  ] as const) {
    await page.mouse.click(...at(dx, dy));
    await page.waitForTimeout(120);
  }
  await page.mouse.click(...at(220, -120)); // click the last point again to finish
  await expect(page.getByText('Lunghezza:')).toBeVisible();

  let els = await savedElements(page);
  expect(els).toHaveLength(1);
  expect(els[0]).toMatchObject({ type: 'route', mode: 'polyline' });
  const coords = (els[0].geometry as { coordinates: number[][] }).coordinates;
  expect(coords).toHaveLength(4);

  await page.getByRole('button', { name: 'Inverti direzione' }).click();
  await page.getByLabel('Tratteggiata').check();
  els = await savedElements(page);
  const reversed = (els[0].geometry as { coordinates: number[][] }).coordinates;
  expect(reversed[0]).toEqual(coords[3]);
  expect((els[0].style as { dash: boolean }).dash).toBe(true);
});
