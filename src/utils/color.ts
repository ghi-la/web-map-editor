/** Relative luminance (WCAG) of a #rgb/#rrggbb color. */
export function luminance(hex: string): number {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isLightColor = (hex: string) => luminance(hex) > 0.45;

/** Text color with the best contrast on the given background. */
export const contrastText = (bg: string) => (isLightColor(bg) ? '#212121' : '#ffffff');
