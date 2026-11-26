import { expect, test } from '@playwright/test';
import { openEditor, savedElements, seedView } from './helpers';

test.use({ locale: 'it-IT' });

test('panel drawer follows the selection and can be closed', async ({ page }) => {
  const { at } = await openEditor(page);
  const panel = page.locator('#side-panel');
  const toggle = page.getByRole('button', { name: 'Pannello elementi e proprietà' });

  // Nothing selected: "Map" tab, "Properties" unavailable.
  await expect(page.getByRole('tab', { name: 'Mappa' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Proprietà' })).toBeDisabled();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // Drawing selects the new zone: the panel reopens on its properties.
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Rettangolo/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(-100, -60));
  await page.mouse.move(...at(20, 30), { steps: 4 });
  await page.mouse.click(...at(20, 30));
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('tab', { name: 'Proprietà' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // Name edits apply while typing.
  await panel.getByRole('textbox', { name: 'Nome', exact: true }).fill('Palco');
  expect((await savedElements(page))[0].name).toBe('Palco');

  // Deselecting goes back to "Map".
  await page.mouse.click(...at(200, 150));
  await expect(page.getByRole('tab', { name: 'Mappa' })).toHaveAttribute('aria-selected', 'true');
});

test('POI list can be searched and toggled with the keyboard', async ({ page }) => {
  await seedView(page, [8.8745, 46.4005], 17);
  await openEditor(page);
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
  const first = (await list.getByRole('listitem').first().innerText()).split('\n')[0];

  const search = page.getByRole('searchbox', { name: 'Cerca tra i punti' });
  await search.fill(first.slice(0, 4));
  await expect(list.getByRole('listitem').first()).toContainText(first);

  await search.press('ArrowDown');
  const row = list.getByRole('checkbox').first();
  await expect(row).toBeFocused();
  await expect(row).toBeChecked();
  await page.keyboard.press('Space');
  await expect(row).not.toBeChecked();
  await page.keyboard.press('Enter');
  await expect(row).toBeChecked();
});
