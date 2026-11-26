import { expect, test } from '@playwright/test';
import { openEditor, savedElements } from './helpers';

test.use({ locale: 'it-IT' });

test('draw, style, edit and undo zones', async ({ page }) => {
  const { at } = await openEditor(page);

  // Polygon via keyboard shortcut.
  await page.keyboard.press('z');
  for (const [dx, dy] of [
    [-200, -150],
    [100, -180],
    [150, 50],
    [-120, 120],
  ] as const) {
    await page.mouse.click(...at(dx, dy));
    await page.waitForTimeout(100);
  }
  await page.mouse.click(...at(-200, -150));
  await expect(page.getByLabel('Nome', { exact: true })).toBeVisible();
  await page.getByLabel('Nome', { exact: true }).fill('Piazza evento');
  await page.getByLabel('Tratteggiato').check();

  // Rectangle via the tool menu.
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Rettangolo/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(200, -250));
  await page.mouse.move(...at(320, -100), { steps: 5 });
  await page.mouse.click(...at(320, -100));
  await page.waitForTimeout(300);

  let els = await savedElements(page);
  expect(els.map((e) => [e.type, e.origin, e.name])).toEqual([
    ['zone', 'polygon', 'Piazza evento'],
    ['zone', 'rectangle', undefined],
  ]);
  expect((els[0].style as { strokeDash: boolean }).strokeDash).toBe(true);

  // Select the polygon and drag a vertex.
  await page.mouse.click(...at(400, 250));
  await page.mouse.click(...at(-50, -20));
  await page.waitForTimeout(500);
  await page.mouse.move(...at(150, 50));
  await page.mouse.down();
  await page.mouse.move(...at(250, 120), { steps: 8 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  els = await savedElements(page);
  const before = JSON.stringify(els[0].geometry);

  // Undo the vertex move, then delete the rectangle with the keyboard.
  await page.waitForTimeout(500);
  await page.keyboard.press('ControlOrMeta+z');
  els = await savedElements(page);
  expect(JSON.stringify(els[0].geometry)).not.toBe(before);

  await page.mouse.click(...at(260, -170));
  await page.keyboard.press('Delete');
  els = await savedElements(page);
  expect(els).toHaveLength(1);
});
