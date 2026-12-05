import { catalogPosterUrl } from '../tierlist/catalogItem';
import type { CatalogIndex } from '../tierlist/catalogIndex';
import { findCatalogItem } from '../tierlist/catalogIndex';
import { countWatched } from '../tierlist/progress';
import type { Tier } from '../tierlist/tier';
import { createDrawingSurface, loadImage, wrapTextLines } from './canvasUtils';
import { BAR_H, CARD_W, COLORS, LABEL_W, ROW_H } from './layoutConstants';
import type { TierBand, TierlistLayout } from './tierlistLayout';
import { SHARE_RATIO, cardCell, frameAtShareRatio, planTierlistLayout } from './tierlistLayout';

const drawTierLabel = (context: CanvasRenderingContext2D, band: TierBand): void => {
  context.font = 'bold 42px Arial, Helvetica, sans-serif';
  context.fillStyle = COLORS.labelText;
  context.textBaseline = 'alphabetic';

  const lines = wrapTextLines(context, band.tier.name.toUpperCase(), LABEL_W - 36);
  const lineHeight = 48;
  const startY = band.top + (band.height - lineHeight * lines.length) / 2 + lineHeight * 0.75;

  lines.forEach((line, index) => {
    const width = context.measureText(line).width;
    context.fillText(line, (LABEL_W - width) / 2, startY + index * lineHeight);
  });
};

const drawPosterCover = (context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number): void => {
  const scale = Math.max(CARD_W / image.width, ROW_H / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  context.drawImage(
    image,
    x + (CARD_W - drawWidth) / 2,
    y + (ROW_H - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
};

const drawTierBand = async (
  context: CanvasRenderingContext2D,
  band: TierBand,
  columns: number,
  width: number,
  catalogIndex: CatalogIndex,
): Promise<void> => {
  context.fillStyle = band.tier.color;
  context.fillRect(0, band.top, LABEL_W, band.height);
  context.fillStyle = COLORS.cardsBackground;
  context.fillRect(LABEL_W, band.top, width - LABEL_W, band.height);
  drawTierLabel(context, band);

  for (const [index, itemId] of band.tier.itemIds.entries()) {
    const cell = cardCell(index, columns);
    const x = LABEL_W + cell.column * CARD_W;
    const y = band.top + cell.line * ROW_H;
    context.fillStyle = COLORS.cardBackground;
    context.fillRect(x, y, CARD_W, ROW_H);

    const item = findCatalogItem(catalogIndex, itemId);
    if (!item) {
      continue;
    }
    const image = await loadImage(catalogPosterUrl(item));
    drawPosterCover(context, image, x, y);
  }
};

const drawProgressBar = (context: CanvasRenderingContext2D, watched: number, total: number, y: number, width: number): void => {
  const ratio = total > 0 ? watched / total : 0;
  const label = `${watched} / ${total}  (${(ratio * 100).toFixed(2)}%)`;

  context.fillStyle = COLORS.barBackground;
  context.fillRect(0, y, width, BAR_H);

  context.fillStyle = COLORS.barFill;
  context.fillRect(0, y, width * ratio, BAR_H);

  context.font = 'bold 32px Arial, Helvetica, sans-serif';
  context.fillStyle = COLORS.barText;
  const textWidth = context.measureText(label).width;
  context.fillText(label, (width - textWidth) / 2, y + BAR_H / 2 + 11);
};

export const renderTierlistCanvas = async (
  tiers: Tier[],
  catalogIndex: CatalogIndex,
  catalogTotal: number,
  layout: TierlistLayout,
): Promise<HTMLCanvasElement> => {
  const { canvas, context } = createDrawingSurface(layout.width, layout.height);

  context.fillStyle = COLORS.background;
  context.fillRect(0, 0, layout.width, layout.height);

  for (const band of layout.bands) {
    await drawTierBand(context, band, layout.columns, layout.width, catalogIndex);
  }

  drawProgressBar(context, countWatched(tiers), catalogTotal, layout.barTop, layout.width);
  return canvas;
};

export const renderFramedTierlistCanvas = async (
  tiers: Tier[],
  catalogIndex: CatalogIndex,
  catalogTotal: number,
): Promise<HTMLCanvasElement> => {
  const layout = planTierlistLayout(tiers, SHARE_RATIO);
  const list = await renderTierlistCanvas(tiers, catalogIndex, catalogTotal, layout);
  const frame = frameAtShareRatio(list.width, list.height);
  const { canvas, context } = createDrawingSurface(frame.width, frame.height);

  context.fillStyle = COLORS.background;
  context.fillRect(0, 0, frame.width, frame.height);
  context.drawImage(list, frame.offsetX, frame.offsetY);
  return canvas;
};
