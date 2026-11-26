import type { Map as MlMap } from 'maplibre-gl';
import type { Note } from '@/stores/project';

export type LegendItem = {
  kind: 'zone' | 'route';
  label: string;
  detail?: string;
  stroke: string;
  fill?: string;
  fillOpacity?: number;
  dash?: boolean;
};

export type NoteRender = { note: Note; scale: number };

const waitFor = (map: MlMap, event: 'idle' | 'render') =>
  new Promise<void>((resolve) => map.once(event, () => resolve()));

/**
 * Render the map at `pixelRatio` and copy the WebGL canvas. The copy happens inside the
 * `render` event, while the drawing buffer is still valid (no preserveDrawingBuffer needed).
 */
export async function captureMapCanvas(map: MlMap, pixelRatio: number): Promise<HTMLCanvasElement> {
  const previous = map.getPixelRatio();
  try {
    if (pixelRatio !== previous) {
      map.setPixelRatio(pixelRatio);
      await waitFor(map, 'idle');
    } else if (!map.loaded()) {
      await waitFor(map, 'idle');
    }
    const captured = waitFor(map, 'render').then(() => {
      const src = map.getCanvas();
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      out.getContext('2d')!.drawImage(src, 0, 0);
      return out;
    });
    map.triggerRepaint();
    return await captured;
  } finally {
    if (map.getPixelRatio() !== previous) map.setPixelRatio(previous);
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draw a note card centered on (cx, cy), mirroring the on-screen card. Sizes in CSS px × k. */
export function drawNote(
  ctx: CanvasRenderingContext2D,
  note: Note,
  cx: number,
  cy: number,
  k: number,
  font: string,
  emptyTitle: string,
) {
  const w = note.style.width * k;
  const padX = 12 * k;
  const padY = 8 * k;
  const inner = w - padX * 2;
  const titleSize = 14 * k;
  const bodySize = 13 * k;
  const lh = 1.35;

  const title = note.title || (note.body ? '' : emptyTitle);
  ctx.font = `700 ${titleSize}px ${font}`;
  const titleLines = title ? wrap(ctx, title, inner) : [];
  ctx.font = `400 ${bodySize}px ${font}`;
  const bodyLines = note.body ? wrap(ctx, note.body, inner) : [];
  const h = padY * 2 + titleLines.length * titleSize * lh + bodyLines.length * bodySize * lh;
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 6 * k;
  ctx.shadowOffsetY = 2 * k;
  ctx.fillStyle = note.style.background;
  roundRect(ctx, x, y, w, h, 4 * k);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = note.style.textColor;
  ctx.textBaseline = 'top';
  let ty = y + padY;
  ctx.font = `700 ${titleSize}px ${font}`;
  for (const l of titleLines) {
    ctx.fillText(l, x + padX, ty + (titleSize * (lh - 1)) / 2);
    ty += titleSize * lh;
  }
  ctx.font = `400 ${bodySize}px ${font}`;
  for (const l of bodyLines) {
    ctx.fillText(l, x + padX, ty + (bodySize * (lh - 1)) / 2);
    ty += bodySize * lh;
  }
}

export function drawLegend(
  ctx: CanvasRenderingContext2D,
  items: LegendItem[],
  heading: string,
  x: number,
  bottom: number,
  k: number,
  font: string,
) {
  if (!items.length) return;
  const pad = 10 * k;
  const row = 22 * k;
  const sw = 22 * k;
  ctx.font = `600 ${13 * k}px ${font}`;
  const headW = ctx.measureText(heading).width;
  ctx.font = `400 ${12 * k}px ${font}`;
  const textW = Math.max(
    headW,
    ...items.map(
      (i) => sw + 8 * k + ctx.measureText(i.detail ? `${i.label} (${i.detail})` : i.label).width,
    ),
  );
  const w = Math.min(textW + pad * 2, ctx.canvas.width * 0.45);
  const h = pad * 2 + 20 * k + items.length * row;
  const y = bottom - h;

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.2)';
  ctx.shadowBlur = 4 * k;
  roundRect(ctx, x, y, w, h, 6 * k);
  ctx.fill();
  ctx.restore();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#212121';
  ctx.font = `600 ${13 * k}px ${font}`;
  ctx.fillText(heading, x + pad, y + pad + 8 * k);
  ctx.font = `400 ${12 * k}px ${font}`;
  items.forEach((item, i) => {
    const cy = y + pad + 20 * k + i * row + row / 2;
    const sx = x + pad;
    ctx.save();
    if (item.kind === 'zone') {
      ctx.globalAlpha = Math.max(0.25, item.fillOpacity ?? 0.3);
      ctx.fillStyle = item.fill ?? item.stroke;
      ctx.fillRect(sx, cy - 7 * k, sw, 14 * k);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = 2 * k;
      if (item.dash) ctx.setLineDash([4 * k, 3 * k]);
      ctx.strokeRect(sx, cy - 7 * k, sw, 14 * k);
    } else {
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = 4 * k;
      ctx.lineCap = 'round';
      if (item.dash) ctx.setLineDash([6 * k, 4 * k]);
      ctx.beginPath();
      ctx.moveTo(sx, cy);
      ctx.lineTo(sx + sw, cy);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#212121';
    const text = item.detail ? `${item.label} (${item.detail})` : item.label;
    ctx.fillText(text, sx + sw + 8 * k, cy, w - pad * 2 - sw - 8 * k);
  });
}

export function drawAttribution(
  ctx: CanvasRenderingContext2D,
  text: string,
  k: number,
  font: string,
) {
  ctx.font = `400 ${10 * k}px ${font}`;
  const w = ctx.measureText(text).width + 10 * k;
  const h = 16 * k;
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(width - w, height - h, w, h);
  ctx.fillStyle = '#333';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width - w + 5 * k, height - h / 2);
}

/** Header band above the map: title and subtitle. Returns its height. */
export function headerHeight(subtitle: string | undefined, k: number) {
  return (subtitle ? 64 : 44) * k;
}

export function drawHeader(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string | undefined,
  k: number,
  font: string,
) {
  const h = headerHeight(subtitle, k);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ctx.canvas.width, h);
  ctx.fillStyle = '#212121';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${20 * k}px ${font}`;
  ctx.fillText(title, 16 * k, 12 * k, ctx.canvas.width - 32 * k);
  if (subtitle) {
    ctx.fillStyle = '#616161';
    ctx.font = `400 ${13 * k}px ${font}`;
    ctx.fillText(subtitle, 16 * k, 40 * k, ctx.canvas.width - 32 * k);
  }
  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, h - 1 * k, ctx.canvas.width, 1 * k);
}
