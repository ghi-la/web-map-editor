import { expect, test } from '@playwright/test';

test.use({ locale: 'it-IT' });

test('search flies to a place; view and POI toggles survive reload', async ({ page }) => {
  await page.route('**/api/geocode?**', (route) =>
    route.fulfill({
      json: {
        results: [
          {
            id: 'W1',
            name: 'Piazza del Duomo',
            label: 'Piazza del Duomo, Milano',
            center: [9.1919, 45.4641],
          },
        ],
      },
    }),
  );
  await page.goto('/it');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();

  await page.getByPlaceholder('Cerca un luogo…').fill('duomo milano');
  await page.getByRole('option', { name: 'Piazza del Duomo, Milano' }).click();

  await page.getByRole('tab', { name: 'Mappa' }).click();
  await page.getByRole('checkbox', { name: 'Ristoranti e bar' }).check();
  await page.getByRole('button', { name: 'Mappa di base' }).click();
  await page.getByRole('button', { name: 'Chiara' }).click();

  // Wait for the flyTo + debounced autosave.
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('event-map-editor:project');
          return raw ? (JSON.parse(raw).state.view.center as number[]) : null;
        }),
      { timeout: 10_000 },
    )
    .toEqual([expect.closeTo(9.1919, 2), expect.closeTo(45.4641, 2)]);

  await page.reload();
  await page.getByRole('tab', { name: 'Mappa' }).click();
  await expect(page.getByRole('checkbox', { name: 'Ristoranti e bar' })).toBeChecked();
  await page.getByRole('button', { name: 'Mappa di base' }).click();
  await expect(page.getByRole('button', { name: 'Chiara' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
