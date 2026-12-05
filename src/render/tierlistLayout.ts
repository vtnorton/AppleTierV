import type { Tier } from '../tierlist/tier';
import { BAR_H, CARD_W, LABEL_W, MIN_COLS, ROW_H } from './layoutConstants';

export type TierBand = {
  tier: Tier;
  top: number;
  height: number;
};

export type TierlistLayout = {
  columns: number;
  width: number;
  height: number;
  bands: TierBand[];
  barTop: number;
};

export type CardCell = {
  column: number;
  line: number;
};

export type Frame = {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
};

export type ListSlot = {
  x: number;
  top: number;
  width: number;
  height: number;
};

const SHARE_ASPECT = { width: 3, height: 4 };
export const SHARE_RATIO = SHARE_ASPECT.width / SHARE_ASPECT.height;

const linesFor = (itemCount: number, columns: number): number => {
  return Math.max(1, Math.ceil(itemCount / columns));
};

const stackBands = (tiers: Tier[], columns: number): TierBand[] => {
  const bands: TierBand[] = [];
  let top = 0;
  for (const tier of tiers) {
    const height = linesFor(tier.itemIds.length, columns) * ROW_H;
    bands.push({ tier, top, height });
    top += height;
  }
  return bands;
};

const layoutWithColumns = (tiers: Tier[], columns: number): TierlistLayout => {
  const bands = stackBands(tiers, columns);
  const barTop = bands.reduce((sum, band) => sum + band.height, 0);
  return {
    columns,
    width: LABEL_W + CARD_W * columns,
    height: barTop + BAR_H,
    bands,
    barTop,
  };
};

const ratioOf = (layout: TierlistLayout): number => {
  return layout.width / layout.height;
};

const closerToRatio = (targetRatio: number, narrower: TierlistLayout, wider: TierlistLayout): TierlistLayout => {
  const narrowerDistance = targetRatio - ratioOf(narrower);
  const widerDistance = ratioOf(wider) - targetRatio;
  return widerDistance < narrowerDistance ? wider : narrower;
};

const usedColumns = (band: TierBand, columns: number): number => {
  if (band.height > ROW_H) {
    return columns;
  }
  return band.tier.itemIds.length;
};

export const cardCell = (index: number, columns: number): CardCell => {
  return { column: index % columns, line: Math.floor(index / columns) };
};

export const planTierlistLayout = (tiers: Tier[], targetRatio: number): TierlistLayout => {
  let narrower = layoutWithColumns(tiers, MIN_COLS);
  if (ratioOf(narrower) >= targetRatio) {
    return narrower;
  }
  for (let columns = MIN_COLS + 1; ; columns += 1) {
    const wider = layoutWithColumns(tiers, columns);
    if (ratioOf(wider) >= targetRatio) {
      return closerToRatio(targetRatio, narrower, wider);
    }
    narrower = wider;
  }
};

const scaleToFit = (layout: TierlistLayout, width: number, height: number): number => {
  return Math.min(width / layout.width, height / layout.height);
};

export const planLayoutToFit = (tiers: Tier[], width: number, height: number): TierlistLayout => {
  let best = layoutWithColumns(tiers, MIN_COLS);
  for (let columns = MIN_COLS + 1; ; columns += 1) {
    const candidate = layoutWithColumns(tiers, columns);
    if (scaleToFit(candidate, width, height) < scaleToFit(best, width, height)) {
      return best;
    }
    best = candidate;
  }
};

export const freeSlotsFromBottom =(layout: TierlistLayout): ListSlot[] => {
  const slots: ListSlot[] = [];
  let used = 0;
  for (const band of [...layout.bands].reverse()) {
    used = Math.max(used, usedColumns(band, layout.columns));
    const x = LABEL_W + used * CARD_W;
    slots.push({ x, top: band.top, width: layout.width - x, height: layout.barTop - band.top });
  }
  return slots;
};

export const frameAtShareRatio = (width: number, height: number): Frame => {
  const unit = Math.max(Math.ceil(width / SHARE_ASPECT.width), Math.ceil(height / SHARE_ASPECT.height));
  const frameWidth = unit * SHARE_ASPECT.width;
  const frameHeight = unit * SHARE_ASPECT.height;
  return {
    width: frameWidth,
    height: frameHeight,
    offsetX: Math.floor((frameWidth - width) / 2),
    offsetY: Math.floor((frameHeight - height) / 2),
  };
};
