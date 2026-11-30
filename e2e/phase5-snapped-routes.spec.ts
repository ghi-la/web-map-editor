import { expect, test, type Page } from '@playwright/test';
import { openEditor, savedElements, seedView } from './helpers';

test.use({ locale: 'it-IT' });

type Leg = { coordinates: number[][] };
type SavedRoute = { waypoints: number[][]; legs: Leg[]; failedLegs?: number[]; profile: string };

/** Fake routing: nearest = identity, route = 3-point leg with a small detour. */
async function mockRouting(page: Page, opts: { failing?: () => boolean } = {}) {
  await page.route('**/api/route/default/*/nearest?**', (route) => {
    const coord = new URL(route.request().url()).searchParams.get('coord')!.split(',').map(Number);
    return route.fulfill({ json: { location: coord } });
  });
  await page.route(/\/api\/route\/default\/\w+\?coords=/, (route) => {
    if (opts.failing?.())
      return route.fulfill({
        status: 502,
        json: { error: { code: 'upstream_error', message: 'x' } },
      });
    const [a, b] = new URL(route.request().url()).searchParams
      .get('coords')!
      .split(';')
      .map((p) => p.split(',').map(Number));
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.0003];
    return route.fulfill({
      json: {
        legs: [{ type: 'LineString', coordinates: [a, mid, b] }],
        distance: 100,
        duration: 60,
      },
    });
  });
}

async function drawRoute(page: Page, at: (dx: number, dy: number) => readonly [number, number]) {
  await page.keyboard.press('r');
  for (const [dx, dy] of [
    [-250, 120],
    [0, -80],
    [250, 60],
  ] as const) {
    await page.mouse.click(...at(dx, dy));
    await page.waitForTimeout(500);
  }
  await page.keyboard.press('Escape');
}

test('draw a street-following route, change profile, remove a stop and undo', async ({ page }) => {
  await mockRouting(page);
  await seedView(page, [9.1885, 45.465], 16);
  const { at } = await openEditor(page);
  await drawRoute(page, at);

  await expect(page.getByText('3 tappe')).toBeVisible();
  let [r] = (await savedElements(page)) as unknown as SavedRoute[];
  expect(r.waypoints).toHaveLength(3);
  expect(r.legs.map((l) => l.coordinates.length)).toEqual([3, 3]);

  // Change profile: every leg is routed again with the new profile.
  const requests: string[] = [];
  page.on(
    'request',
    (req) => req.url().includes('/api/route/default/bike?') && requests.push(req.url()),
  );
  await page.getByRole('button', { name: 'In bici' }).click();
  await expect.poll(() => requests.length).toBe(2);

  // Remove the middle stop from the list: the two legs merge into one.
  await page.getByRole('button', { name: 'Elimina tappa 2' }).click();
  await expect(page.getByText('2 tappe')).toBeVisible();
  [r] = (await savedElements(page)) as unknown as SavedRoute[];
  expect(r.legs).toHaveLength(1);
  expect(r.legs[0].coordinates).toHaveLength(3);
  expect(r.profile).toBe('bike');

  // Undo brings the stop back.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByText('3 tappe')).toBeVisible();
});

test('failed legs are drawn straight with a retry action', async ({ page }) => {
  let failing = true;
  await mockRouting(page, { failing: () => failing });
  await seedView(page, [9.1885, 45.465], 16);
  const { at } = await openEditor(page);
  await drawRoute(page, at);

  await expect(page.getByText(/2 tratte non sono state calcolate/)).toBeVisible({
    timeout: 15_000,
  });
  let [r] = (await savedElements(page)) as unknown as SavedRoute[];
  expect(r.failedLegs).toEqual([0, 1]);

  failing = false;
  await page.getByRole('button', { name: 'Riprova' }).click();
  await expect(page.getByText(/non sono state calcolate/)).toBeHidden();
  [r] = (await savedElements(page)) as unknown as SavedRoute[];
  expect(r.failedLegs).toBeUndefined();
  expect(r.legs.map((l) => l.coordinates.length)).toEqual([3, 3]);
});

test('reorder stops from the list and give them a custom name', async ({ page }) => {
  await mockRouting(page);
  await seedView(page, [9.1885, 45.465], 16);
  const { at } = await openEditor(page);
  await drawRoute(page, at);
  await expect(page.getByText('3 tappe')).toBeVisible();
  const [before] = (await savedElements(page)) as unknown as SavedRoute[];

  // Arrow down on the first handle: the start becomes the second stop.
  const list = page.getByRole('list', { name: 'Tappe del percorso' });
  await list
    .getByRole('button', { name: /^Sposta tappa/ })
    .first()
    .press('ArrowDown');
  await expect
    .poll(async () => ((await savedElements(page)) as unknown as SavedRoute[])[0].waypoints)
    .toEqual([before.waypoints[1], before.waypoints[0], before.waypoints[2]]);
  // Reordered legs are routed again.
  await expect
    .poll(async () =>
      ((await savedElements(page)) as unknown as SavedRoute[])[0].legs.map(
        (l) => l.coordinates.length,
      ),
    )
    .toEqual([3, 3]);

  // Free-text name for the second stop.
  await list
    .getByRole('button', { name: /^Rinomina tappa/ })
    .nth(1)
    .click();
  await page.getByRole('combobox', { name: 'Nome della tappa' }).fill('Piazza del Duomo');
  await page.keyboard.press('Enter');
  await expect(list.getByText('Piazza del Duomo')).toBeVisible();
  const [r] = (await savedElements(page)) as unknown as (SavedRoute & {
    waypointNames: (string | null)[];
  })[];
  expect(r.waypointNames).toEqual([null, 'Piazza del Duomo', null]);
});

test('add stops to a finished route', async ({ page }) => {
  await mockRouting(page);
  await seedView(page, [9.1885, 45.465], 16);
  const { at } = await openEditor(page);
  await drawRoute(page, at);
  await expect(page.getByText('3 tappe')).toBeVisible();

  await page.getByRole('button', { name: 'Aggiungi tappe' }).click();
  await expect(page.getByRole('button', { name: 'Fine' })).toBeVisible();
  for (const [dx, dy] of [
    [200, -120],
    [120, -200],
  ] as const) {
    await page.mouse.click(...at(dx, dy));
    await page.waitForTimeout(500);
  }
  await expect(page.getByText('5 tappe')).toBeVisible();
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.getByRole('button', { name: 'Aggiungi tappe' })).toBeVisible();

  const [r] = (await savedElements(page)) as unknown as SavedRoute[];
  expect(r.waypoints).toHaveLength(5);
  await expect
    .poll(async () =>
      ((await savedElements(page)) as unknown as SavedRoute[])[0].legs.map(
        (l) => l.coordinates.length,
      ),
    )
    .toEqual([3, 3, 3, 3]);
  // Only one route: the clicks extended it instead of drawing a new one.
  expect(await savedElements(page)).toHaveLength(1);
});
