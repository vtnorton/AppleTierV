import { describe, expect, test } from 'bun:test';
import type { Rgb } from './posterColor';
import { pickStrongColor, readableTextOn } from './posterColor';

const posterOf = (patches: { color: Rgb; pixels: number }[]): Uint8ClampedArray => {
  const values: number[] = [];
  for (const patch of patches) {
    for (let pixel = 0; pixel < patch.pixels; pixel += 1) {
      values.push(patch.color.r, patch.color.g, patch.color.b, 255);
    }
  }
  return new Uint8ClampedArray(values);
};

describe('pickStrongColor', () => {
  test('finds the strong color among dull background pixels', () => {
    const poster = posterOf([
      { color: { r: 60, g: 60, b: 60 }, pixels: 80 },
      { color: { r: 220, g: 30, b: 30 }, pixels: 20 },
    ]);
    expect(pickStrongColor(poster)).toEqual({ r: 220, g: 30, b: 30 });
  });

  test('prefers the strong color that covers more of the poster over a rarer, purer one', () => {
    const poster = posterOf([
      { color: { r: 40, g: 90, b: 200 }, pixels: 30 },
      { color: { r: 255, g: 0, b: 0 }, pixels: 5 },
    ]);
    expect(pickStrongColor(poster)).toEqual({ r: 40, g: 90, b: 200 });
  });

  test('scores saturation squared, so a smaller pure patch beats a bigger muted one', () => {
    const poster = posterOf([
      { color: { r: 200, g: 120, b: 80 }, pixels: 10 },
      { color: { r: 255, g: 0, b: 0 }, pixels: 5 },
    ]);
    expect(pickStrongColor(poster)).toEqual({ r: 255, g: 0, b: 0 });
  });

  test('skips bright but washed-out colors', () => {
    const poster = posterOf([{ color: { r: 200, g: 170, b: 150 }, pixels: 100 }]);
    expect(pickStrongColor(poster)).toBeUndefined();
  });

  test('returns the average of the pixels that share a color group', () => {
    const poster = posterOf([
      { color: { r: 192, g: 32, b: 32 }, pixels: 1 },
      { color: { r: 200, g: 40, b: 40 }, pixels: 1 },
    ]);
    expect(pickStrongColor(poster)).toEqual({ r: 196, g: 36, b: 36 });
  });

  test('finds nothing in a poster made only of dark and grey pixels', () => {
    const poster = posterOf([
      { color: { r: 10, g: 10, b: 30 }, pixels: 50 },
      { color: { r: 128, g: 128, b: 128 }, pixels: 50 },
    ]);
    expect(pickStrongColor(poster)).toBeUndefined();
  });
});

describe('readableTextOn', () => {
  test('writes black on a light color and white on a dark one', () => {
    expect(readableTextOn({ r: 240, g: 220, b: 0 })).toEqual({ r: 0, g: 0, b: 0 });
    expect(readableTextOn({ r: 40, g: 80, b: 110 })).toEqual({ r: 255, g: 255, b: 255 });
    expect(readableTextOn({ r: 0, g: 200, b: 0 })).toEqual({ r: 255, g: 255, b: 255 });
  });
});
