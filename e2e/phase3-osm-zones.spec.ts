import { expect, test, type Page } from '@playwright/test';
import { openEditor, savedElements, seedView } from './helpers';

test.use({ locale: 'it-IT' });

type MapHandle = {
  queryRenderedFeatures: () => Array<{ sourceLayer?: string; geometry: GeoJSON.Geometry }>;
  project: (p: number[]) => { x: number; y: number };
};

/** Screen point at the centroid of a building drawn on the map. */
async function buildingPoint(page: Page) {
  await page.waitForFunction(() => !!(window as { __evMap?: unknown }).__evMap);
  return page.evaluate(() => {
    const m = (window as unknown as { __evMap: MapHandle }).__evMap;
    const inside = (pt: number[], ring: number[][]) => {
      let ok = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi)
          ok = !ok;
      }
      return ok;
    };
    for (const f of m.queryRenderedFeatures()) {
      if (f.sourceLayer !== 'building') continue;
      const ring = (
        f.geometry.type === 'Polygon'
          ? f.geometry.coordinates[0]
          : (f.geometry as GeoJSON.MultiPolygon).coordinates[0][0]
      ) as number[][];
      const c = [
        ring.reduce((s, p) => s + p[0], 0) / ring.length,
        ring.reduce((s, p) => s + p[1], 0) / ring.length,
      ];
      const px = m.project(c);
      // Inside the building and well inside the viewport.
      if (inside(c, ring) && px.x > 100 && px.y > 100 && px.x < 900 && px.y < 600) return px;
    }
    return null;
  });
}

test('clicking a building highlights it as a zone, without external services', async ({ page }) => {
  const api: string[] = [];
  page.on('request', (r) => r.url().includes('/api/') && api.push(r.url()));
  await seedView(page, [8.8745, 46.4005], 17.5);
  await openEditor(page);
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Evidenzia edificio o area/ }).click();
  await page.waitForTimeout(500);

  const p = await buildingPoint(page);
  expect(p).not.toBeNull();
  const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
  await page.mouse.move(box.x + p!.x, box.y + p!.y);
  await page.mouse.click(box.x + p!.x, box.y + p!.y);

  await page.getByLabel('Nome', { exact: true }).fill('Sala civica');
  const els = await savedElements(page);
  expect(els).toHaveLength(1);
  expect(els[0]).toMatchObject({ type: 'zone', origin: 'osm', name: 'Sala civica' });
  expect(api).toEqual([]);
});
