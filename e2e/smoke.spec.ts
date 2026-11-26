import { expect, test } from '@playwright/test';

test.use({ locale: 'it-IT' });

test('redirects to the Italian editor and switches language', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/it$/);
  await expect(page.getByRole('heading', { name: 'Event Map Editor' })).toBeVisible();
  await expect(page.getByPlaceholder('Cerca un luogo…')).toBeVisible();

  await page.getByRole('combobox', { name: 'Lingua' }).click();
  await page.getByRole('option', { name: 'EN' }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByPlaceholder('Search a place…')).toBeVisible();
});
