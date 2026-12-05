import { describe, expect, test } from 'bun:test';
import type { Tier } from '../tierlist/tier';
import { BAR_H, CARD_W, LABEL_W, MIN_COLS, ROW_H } from './layoutConstants';
import type { TierlistLayout } from './tierlistLayout';
import {
  SHARE_RATIO,
  cardCell,
  frameAtShareRatio,
  freeSlotsFromBottom,
  planLayoutToFit,
  planTierlistLayout,
} from './tierlistLayout';

const tierWith = (id: string, itemCount: number): Tier => {
  const itemIds = Array.from({ length: itemCount }, (_, index) => index + 1);
  return { id, name: id, color: '#000000', itemIds };
};

const sevenTiers = (crowdedTierSize: number): Tier[] => {
  const others = ['b', 'c', 'd', 'e', 'f', 'g'].map((id) => tierWith(id, 4));
  return [tierWith('a', crowdedTierSize), ...others];
};

describe('planTierlistLayout', () => {
  test('keeps the minimum columns when the list is already wider than the target', () => {
    const layout = planTierlistLayout(['a', 'b', 'c', 'd'].map((id) => tierWith(id, 4)), SHARE_RATIO);
    expect(layout.columns).toBe(MIN_COLS);
    expect(layout.width).toBe(LABEL_W + MIN_COLS * CARD_W);
    expect(layout.height).toBe(4 * ROW_H + BAR_H);
  });

  test('adds an empty column when that lands closer to 3:4 than the minimum', () => {
    const layout = planTierlistLayout(sevenTiers(4), SHARE_RATIO);
    expect(layout.columns).toBe(MIN_COLS + 1);
    expect(layout.bands.map((band) => band.height)).toEqual(Array(7).fill(ROW_H));
  });

  test('keeps the narrower layout when it is the closer one', () => {
    expect(planTierlistLayout(sevenTiers(4), 0.8).columns).toBe(7);
  });

  test('gives an empty tier a full line', () => {
    const layout = planTierlistLayout([tierWith('a', 0), tierWith('b', 3)], SHARE_RATIO);
    expect(layout.bands.map((band) => band.height)).toEqual([ROW_H, ROW_H]);
    expect(layout.barTop).toBe(2 * ROW_H);
  });

  test('widens instead of wrapping when one extra column stays closer to 3:4', () => {
    const layout = planTierlistLayout(sevenTiers(MIN_COLS + 1), SHARE_RATIO);
    expect(layout.columns).toBe(MIN_COLS + 1);
    expect(layout.bands[0]?.height).toBe(ROW_H);
  });

  test('wraps a crowded tier into more lines and stacks the tiers below it', () => {
    const layout = planTierlistLayout(sevenTiers(20), SHARE_RATIO);
    expect(layout.columns).toBe(9);
    expect(layout.bands.map((band) => band.top)).toEqual([0, 3, 4, 5, 6, 7, 8].map((lines) => lines * ROW_H));
    expect(layout.barTop).toBe(9 * ROW_H);
  });
});

describe('planLayoutToFit', () => {
  test('fills the width with empty columns while the posters keep their largest size', () => {
    expect(planLayoutToFit(sevenTiers(4), 1048, 1236).columns).toBe(7);
  });

  test('wraps a crowded tier when wrapping keeps the posters larger', () => {
    const layout = planLayoutToFit([tierWith('a', 30)], 1000, 1000);
    expect(layout.columns).toBe(MIN_COLS);
    expect(layout.bands[0]?.height).toBe(5 * ROW_H);
  });
});

describe('freeSlotsFromBottom', () => {
  test('grows each slot upward, narrowed by the fullest tier it covers', () => {
    const layout = planTierlistLayout([tierWith('a', 4), tierWith('b', 2), tierWith('c', 0)], SHARE_RATIO);
    expect(freeSlotsFromBottom(layout)).toEqual([
      { x: LABEL_W, top: 2 * ROW_H, width: 6 * CARD_W, height: ROW_H },
      { x: LABEL_W + 2 * CARD_W, top: ROW_H, width: 4 * CARD_W, height: 2 * ROW_H },
      { x: LABEL_W + 4 * CARD_W, top: 0, width: 2 * CARD_W, height: 3 * ROW_H },
    ]);
  });

  test('keeps a slot narrowed by a fuller tier below it', () => {
    const layout = planTierlistLayout([tierWith('a', 1), tierWith('b', 4)], SHARE_RATIO);
    const slots = freeSlotsFromBottom(layout);
    expect(slots[1]).toEqual({ x: LABEL_W + 4 * CARD_W, top: 0, width: 2 * CARD_W, height: 2 * ROW_H });
  });

  test('counts a wrapped tier as full', () => {
    const layout: TierlistLayout = {
      columns: 6,
      width: LABEL_W + 6 * CARD_W,
      height: 3 * ROW_H + BAR_H,
      bands: [
        { tier: tierWith('a', 8), top: 0, height: 2 * ROW_H },
        { tier: tierWith('b', 1), top: 2 * ROW_H, height: ROW_H },
      ],
      barTop: 3 * ROW_H,
    };
    const slots = freeSlotsFromBottom(layout);
    expect(slots[0]?.width).toBe(5 * CARD_W);
    expect(slots[1]?.width).toBe(0);
  });
});

describe('cardCell', () => {
  test('fills a line left to right before starting the next one', () => {
    expect(cardCell(0, 9)).toEqual({ column: 0, line: 0 });
    expect(cardCell(8, 9)).toEqual({ column: 8, line: 0 });
    expect(cardCell(9, 9)).toEqual({ column: 0, line: 1 });
    expect(cardCell(19, 9)).toEqual({ column: 1, line: 2 });
  });
});

describe('frameAtShareRatio', () => {
  test('keeps a list that is already 3:4 as it is', () => {
    expect(frameAtShareRatio(1500, 2000)).toEqual({ width: 1500, height: 2000, offsetX: 0, offsetY: 0 });
  });

  test('pads the sides of a list taller than 3:4', () => {
    expect(frameAtShareRatio(1780, 2600)).toEqual({ width: 1950, height: 2600, offsetX: 85, offsetY: 0 });
  });

  test('pads top and bottom of a list wider than 3:4', () => {
    expect(frameAtShareRatio(2020, 2600)).toEqual({ width: 2022, height: 2696, offsetX: 1, offsetY: 48 });
  });

  test('rounds up to the next exact 3:4 frame that still contains the list', () => {
    expect(frameAtShareRatio(1001, 1332)).toEqual({ width: 1002, height: 1336, offsetX: 0, offsetY: 2 });
  });
});
