import { expect, type Page } from '@playwright/test';

export async function openEditor(page: Page) {
  await page.goto('/it');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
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
