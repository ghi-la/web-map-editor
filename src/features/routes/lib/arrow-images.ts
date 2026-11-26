import type { Map as MlMap } from 'maplibre-gl';

export const ARROW_IMAGE = 'ev-arrow';
export const ARROW_HEAD_IMAGE = 'ev-arrow-head';
const PIXEL_RATIO = 2;

/**
 * Draw a white shape with a soft edge: MapLibre treats the alpha channel of SDF icons as a
 * distance field, so a slight blur gives smooth edges at every size. Colored via icon-color.
 */
function draw(size: number, path: (ctx: CanvasRenderingContext2D, s: number) => void): ImageData {
  const s = size * PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = `blur(${PIXEL_RATIO * 0.6}px)`;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  path(ctx, s);
  return ctx.getImageData(0, 0, s, s);
}

/** Chevron pointing east: symbol-placement "line" aligns the icon x axis with the line. */
function chevron(): ImageData {
  return draw(24, (ctx, s) => {
    ctx.lineWidth = s * 0.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s * 0.28, s * 0.14);
    ctx.lineTo(s * 0.72, s * 0.5);
    ctx.lineTo(s * 0.28, s * 0.86);
    ctx.stroke();
  });
}

/** Filled triangle pointing north, rotated by the end bearing. */
function head(): ImageData {
  return draw(32, (ctx, s) => {
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.08);
    ctx.lineTo(s * 0.9, s * 0.88);
    ctx.lineTo(s * 0.5, s * 0.7);
    ctx.lineTo(s * 0.1, s * 0.88);
    ctx.closePath();
    ctx.fill();
  });
}

const factories: Record<string, () => ImageData> = {
  [ARROW_IMAGE]: chevron,
  [ARROW_HEAD_IMAGE]: head,
};

/** Add our images on demand (also after a basemap switch, which drops runtime images). */
export function registerArrowImages(map: MlMap): () => void {
  const add = (id: string) => {
    if (factories[id] && !map.hasImage(id)) {
      map.addImage(id, factories[id](), { sdf: true, pixelRatio: PIXEL_RATIO });
    }
  };
  // Eagerly on every style load: symbols laid out before an image exists are not
  // re-laid out until their tiles reload. styleimagemissing stays as a safety net.
  const addAll = () => {
    try {
      Object.keys(factories).forEach(add);
    } catch {
      /* style not ready yet: style.load/idle will retry */
    }
  };
  const onMissing = (e: { id: string }) => add(e.id);
  addAll();
  map.once('idle', addAll);
  map.on('style.load', addAll);
  map.on('styleimagemissing', onMissing);
  return () => {
    map.off('style.load', addAll);
    map.off('idle', addAll);
    map.off('styleimagemissing', onMissing);
  };
}
