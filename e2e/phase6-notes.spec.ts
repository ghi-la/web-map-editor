import { expect, test } from '@playwright/test';
import { openEditor, savedElements } from './helpers';

test.use({ locale: 'it-IT' });

test('attach a note to a zone, write it, move it, unlink it', async ({ page }) => {
  const { at } = await openEditor(page);

  await page.keyboard.press('z');
  for (const [dx, dy] of [
    [-250, -50],
    [-50, -80],
    [0, 120],
    [-220, 150],
  ] as const) {
    await page.mouse.click(...at(dx, dy));
    await page.waitForTimeout(100);
  }
  await page.mouse.click(...at(-250, -50));
  await page.getByLabel('Nome', { exact: true }).fill('Area concerti');

  await page.getByRole('button', { name: 'Post-it (N)' }).click();
  await page.mouse.click(...at(-120, 30));
  await page.keyboard.type('Palco principale');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Concerti dalle 21:00');
  await page.keyboard.press('Escape');

  const card = page.locator('[data-note-id]');
  await expect(card).toContainText('Palco principale');
  await expect(card).toContainText('Concerti dalle 21:00');
  await expect(page.getByText('Collegato a: Area concerti')).toBeVisible();

  let els = await savedElements(page);
  const zoneId = els[0].id;
  expect(els[1]).toMatchObject({
    type: 'note',
    title: 'Palco principale',
    target: { elementId: zoneId },
  });
  const before = els[1].position as number[];

  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 200, box.y + 140, { steps: 8 });
  await page.mouse.up();
  els = await savedElements(page);
  expect(els[1].position).not.toEqual(before);

  await page.getByRole('button', { name: 'Scollega' }).click();
  els = await savedElements(page);
  expect(els[1].target).toBeUndefined();
});
