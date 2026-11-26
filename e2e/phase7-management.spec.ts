import { expect, test, type Page } from '@playwright/test';
import { openEditor, savedElements } from './helpers';

test.use({ locale: 'it-IT' });

async function rect(
  page: Page,
  at: (dx: number, dy: number) => readonly [number, number],
  x: number,
  y: number,
) {
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Rettangolo/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(x, y));
  await page.mouse.move(...at(x + 120, y + 90), { steps: 4 });
  await page.mouse.click(...at(x + 120, y + 90));
  await page.waitForTimeout(300);
}

test('layers panel: order, rename, visibility, lock; undo/redo buttons', async ({ page }) => {
  const { at } = await openEditor(page);
  await rect(page, at, -200, -100);
  await rect(page, at, 50, 0);

  await page.getByRole('tab', { name: 'Elementi' }).click();
  const list = page.getByRole('list', { name: /Elementi della mappa/ });
  // Topmost first.
  await expect(list.getByRole('listitem')).toHaveText([/^Zona ·/, /^Zona ·/]);

  // Rename with double-click.
  await list
    .getByRole('listitem')
    .nth(1)
    .getByText(/^Zona ·/)
    .dblclick();
  await page.keyboard.type('Ingresso');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('listitem')).toHaveText([/^Zona ·/, /Ingresso/]);

  // Bring "Ingresso" to the top.
  await page.getByRole('button', { name: 'Porta sopra: Ingresso' }).click();
  await expect(list.getByRole('listitem')).toHaveText([/Ingresso/, /^Zona ·/]);
  let els = await savedElements(page);
  expect(els.map((e) => e.name)).toEqual([undefined, 'Ingresso']);

  // Hide and lock.
  await page.getByRole('button', { name: /^Nascondi: Zona ·/ }).click();
  await page.getByRole('button', { name: 'Blocca: Ingresso', exact: true }).click();
  els = await savedElements(page);
  expect(els[0].visible).toBe(false);
  expect(els[1].locked).toBe(true);

  // Undo/redo from the toolbar.
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Annulla' }).click();
  els = await savedElements(page);
  expect(els[1].locked).toBe(false);
  await page.getByRole('button', { name: 'Ripeti' }).click();
  els = await savedElements(page);
  expect(els[1].locked).toBe(true);
});
