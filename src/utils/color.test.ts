import { describe, expect, it } from 'vitest';
import { contrastText, isLightColor, luminance } from './color';

describe('color', () => {
  it('computes luminance', () => {
    expect(luminance('#000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1);
  });
  it('classifies light colors', () => {
    expect(isLightColor('#fff59d')).toBe(true);
    expect(isLightColor('#d32f2f')).toBe(false);
    expect(contrastText('#1976d2')).toBe('#ffffff');
  });
});
