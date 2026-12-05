export type Rgb = {
  r: number;
  g: number;
  b: number;
};

type ColorBucket = {
  count: number;
  sum: Rgb;
};

const MIN_SATURATION = 0.45;
const MIN_BRIGHTNESS = 0.3;

const readPixel = (pixels: Uint8ClampedArray, offset: number): Rgb => {
  return { r: pixels[offset] ?? 0, g: pixels[offset + 1] ?? 0, b: pixels[offset + 2] ?? 0 };
};

const bucketKey = (color: Rgb): number => {
  return ((color.r >> 5) << 6) | ((color.g >> 5) << 3) | (color.b >> 5);
};

const saturationOf = (color: Rgb): number => {
  const max = Math.max(color.r, color.g, color.b);
  const min = Math.min(color.r, color.g, color.b);
  if (max === 0) {
    return 0;
  }
  return (max - min) / max;
};

const brightnessOf = (color: Rgb): number => {
  return Math.max(color.r, color.g, color.b) / 255;
};

const averageOf = (bucket: ColorBucket): Rgb => {
  return {
    r: Math.round(bucket.sum.r / bucket.count),
    g: Math.round(bucket.sum.g / bucket.count),
    b: Math.round(bucket.sum.b / bucket.count),
  };
};

const groupIntoBuckets = (pixels: Uint8ClampedArray): ColorBucket[] => {
  const buckets = new Map<number, ColorBucket>();
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const color = readPixel(pixels, offset);
    const key = bucketKey(color);
    const bucket = buckets.get(key) ?? { count: 0, sum: { r: 0, g: 0, b: 0 } };
    bucket.count += 1;
    bucket.sum.r += color.r;
    bucket.sum.g += color.g;
    bucket.sum.b += color.b;
    buckets.set(key, bucket);
  }
  return [...buckets.values()];
};

export const pickStrongColor = (pixels: Uint8ClampedArray): Rgb | undefined => {
  let strongest: Rgb | undefined;
  let strongestScore = 0;

  for (const bucket of groupIntoBuckets(pixels)) {
    const color = averageOf(bucket);
    const saturation = saturationOf(color);
    if (saturation < MIN_SATURATION || brightnessOf(color) < MIN_BRIGHTNESS) {
      continue;
    }
    const score = bucket.count * saturation * saturation;
    if (score > strongestScore) {
      strongest = color;
      strongestScore = score;
    }
  }
  return strongest;
};

export const readableTextOn = (color: Rgb): Rgb => {
  const luminance = (0.299 * color.r + 0.587 * color.g + 0.114 * color.b) / 255;
  return luminance > 0.6 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
};

export const toCssColor = (color: Rgb): string => {
  return `rgb(${color.r}, ${color.g}, ${color.b})`;
};
