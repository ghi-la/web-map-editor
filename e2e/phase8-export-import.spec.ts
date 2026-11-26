import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openEditor, savedElements } from './helpers';

test.use({ locale: 'it-IT', acceptDownloads: true });

test('save JSON, start over, reopen it and get the same map', async ({ page }) => {
  const { at } = await openEditor(page);
  await page.getByLabel('Nome del progetto').fill('Festa di quartiere');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Zona (Z)' }).click();
  await page.getByRole('menuitem', { name: /Rettangolo/ }).click();
  await page.waitForTimeout(400);
  await page.mouse.click(...at(-100, -100));
  await page.mouse.move(...at(50, 0), { steps: 4 });
  await page.mouse.click(...at(50, 0));
  await page.getByLabel('Nome', { exact: true }).fill('Area palco');
  const before = await savedElements(page);

  // Save as JSON.
  await page.getByRole('button', { name: 'File' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /Salva come JSON/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('festa-di-quartiere.eventmap.json');
  const json = await readFile((await file.path())!, 'utf8');

  // New project.
  await page.getByRole('button', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: /Nuovo progetto/ }).click();
  await page.getByRole('button', { name: 'Crea nuovo' }).click();
  expect(await savedElements(page)).toEqual([]);

  // Reopen.
  await page.getByTestId('project-file-input').setInputFiles({
    name: 'festa.eventmap.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  });
  await expect(page.getByText('«Festa di quartiere» con 1 elemento.')).toBeVisible();
  await page.getByRole('button', { name: 'Apri', exact: true }).click();
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Festa di quartiere');
  expect(await savedElements(page)).toEqual(before);
});

test('invalid files show a readable error', async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('project-file-input').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, name: 'x' })),
  });
  await expect(page.getByRole('dialog', { name: 'Impossibile aprire il file' })).toBeVisible();
  await expect(page.getByText('Il contenuto del progetto non è valido:')).toBeVisible();
  await expect(page.getByText(/^id: /)).toBeVisible();
});

test('export image and PDF', async ({ page }) => {
  await openEditor(page);
  for (const [item, ext] of [
    [/Esporta immagine/, 'png'],
    [/Esporta PDF/, 'pdf'],
  ] as const) {
    await page.getByRole('button', { name: 'File' }).click();
    await page.getByRole('menuitem', { name: item }).click();
    const download = page.waitForEvent('download', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Esporta', exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`mappa.${ext}`);
    const buf = await readFile((await file.path())!);
    expect(buf.subarray(0, 4).toString('latin1')).toBe(ext === 'png' ? '\x89PNG' : '%PDF');
  }
});
