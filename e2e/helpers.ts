import { expect, type Page } from '@playwright/test';

/** Start with an empty project centered on the given view (before the app boots). */
export async function seedView(page: Page, center: [number, number], zoom: number) {
  await page.addInitScript(
    ({ center, zoom }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const now = new Date().toISOString();
      localStorage.setItem(
        'event-map-editor:project',
        JSON.stringify({
          version: 1,
          state: {
            unexported: false,
            view: { center, zoom, bearing: 0, pitch: 0 },
            doc: {
              schemaVersion: 1,
              id: 'p',
              name: 'E2E',
              createdAt: now,
              updatedAt: now,
              basemap: 'liberty',
              dimBasemap: false,
              poi: {},
              elements: [],
            },
          },
        }),
      );
    },
    { center, zoom },
  );
}

export async function openEditor(page: Page) {
  await page.goto('/it');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
  // Let the style and our layers load.
  await page.waitForFunction(() => document.querySelector('.maplibregl-canvas') !== null);
  await page.waitForTimeout(1500);
  const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
  return {
    /** Absolute page coordinates relative to the map center. */
    at: (dx: number, dy: number) =>
      [box.x + box.width / 2 + dx, box.y + box.height / 2 + dy] as const,
  };
}

export async function savedElements(page: Page) {
  // Autosave is debounced.
  await page.waitForTimeout(700);
  return page.evaluate(() => {
    const raw = localStorage.getItem('event-map-editor:project');
    return raw ? (JSON.parse(raw).state.doc.elements as Array<Record<string, unknown>>) : [];
  });
}
