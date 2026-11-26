import type { Map as MlMap } from 'maplibre-gl';
import { attributionFor } from '@/config/basemaps';
import type { Project } from '@/stores/project';
import {
  captureMapCanvas,
  drawAttribution,
  drawHeader,
  drawLegend,
  drawNote,
  headerHeight,
} from './compose';
import { legendItems, noteScaleAt, type Labels } from './export-data';

export type ImageFormat = 'png' | 'jpeg' | 'webp';

export type RenderOptions = {
  pixelRatio: number;
  includeTitle: boolean;
  includeLegend: boolean;
  /** Notes are drawn on the map image (PDF lists them as text too). */
  includeNotes: boolean;
  title: string;
  subtitle?: string;
  legendHeading: string;
  emptyNoteTitle: string;
  labels: Labels;
  locale: string;
};

/** Map + notes + legend + attribution (+ optional title band) on one canvas. */
export async function renderMapImage(
  map: MlMap,
  project: Project,
  o: RenderOptions,
): Promise<HTMLCanvasElement> {
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
  await document.fonts?.ready;
  const shot = await captureMapCanvas(map, o.pixelRatio);
  const k = shot.width / map.getCanvas().clientWidth;
  const top = o.includeTitle ? headerHeight(o.subtitle, k) : 0;

  const out = document.createElement('canvas');
  out.width = shot.width;
  out.height = shot.height + top;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  if (o.includeTitle) drawHeader(ctx, o.title, o.subtitle, k, font);
  ctx.drawImage(shot, 0, top);

  ctx.save();
  ctx.translate(0, top);
  if (o.includeNotes) {
    const zoom = map.getZoom();
    for (const note of project.elements.filter((e) => e.type === 'note' && e.visible)) {
      if (note.type !== 'note') continue;
      const p = map.project(note.position);
      drawNote(ctx, note, p.x * k, p.y * k, k * noteScaleAt(note, zoom), font, o.emptyNoteTitle);
    }
  }
  if (o.includeLegend) {
    drawLegend(
      ctx,
      legendItems(project, o.labels, o.locale),
      o.legendHeading,
      12 * k,
      shot.height - 28 * k,
      k,
      font,
    );
  }
  ctx.restore();
  drawAttribution(ctx, attributionFor(project.basemap), k, font);
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image encoding failed'))),
      `image/${format}`,
      format === 'png' ? undefined : 0.92,
    ),
  );
}
