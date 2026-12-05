import type { CatalogIndex } from '../tierlist/catalogIndex';
import { findCatalogItem, normalizeTitle } from '../tierlist/catalogIndex';
import type { CatalogItem } from '../tierlist/catalogItem';
import { catalogPosterUrl } from '../tierlist/catalogItem';
import type { Tier } from '../tierlist/tier';
import { createDrawingSurface, loadImage, wrapTextLines } from './canvasUtils';
import { CARD_W, COLORS, LABEL_W, ROW_H } from './layoutConstants';
import type { Rgb } from './posterColor';
import { pickStrongColor, readableTextOn, toCssColor } from './posterColor';
import { renderTierlistCanvas } from './tierlistCanvas';
import type { ListSlot, TierlistLayout } from './tierlistLayout';
import { cardCell, freeSlotsFromBottom, planLayoutToFit } from './tierlistLayout';

export type StoryText = {
  intro: string;
  title: string;
  opinion: string;
};

type TextSize = {
  fontSize: number;
  lineHeight: number;
};

type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type ListPlacement = {
  x: number;
  y: number;
  scale: number;
};

type PlacedText = {
  lines: string[];
  box: Box;
};

const STORY = { width: 1080, height: 1920, textTop: 220, textBottom: 1720, textMargin: 64, listMargin: 16, gap: 20, listGap: 40 };
const INTRO_SIZE: TextSize = { fontSize: 38, lineHeight: 46 };
const TITLE_SIZE: TextSize = { fontSize: 80, lineHeight: 92 };
const OPINION_SIZE: TextSize = { fontSize: 40, lineHeight: 50 };
const TITLE_BOX = { paddingX: 36, paddingY: 18, radius: 22 };
const OPINION_BOX = { padding: 22, inset: 12, radius: 18, minWidth: 360, background: 'rgba(13, 17, 23, 0.88)' };
const FEATURED = { growRatio: 0.12, border: 8, shadow: 'rgba(0, 0, 0, 0.75)', shadowBlur: 32 };
const POSTER_SAMPLE = { width: 48, height: 72 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const WHITE: Rgb = { r: 255, g: 255, b: 255 };

const setFont = (context: CanvasRenderingContext2D, size: TextSize): void => {
  context.font = `bold ${size.fontSize}px Arial, Helvetica, sans-serif`;
  context.textBaseline = 'alphabetic';
};

const wrapForStory = (context: CanvasRenderingContext2D, text: string, size: TextSize, maxWidth: number): string[] => {
  setFont(context, size);
  return wrapTextLines(context, text, maxWidth);
};

const widestLine = (context: CanvasRenderingContext2D, lines: string[], size: TextSize): number => {
  setFont(context, size);
  return Math.max(...lines.map((line) => context.measureText(line).width));
};

const drawLinesCentered = (
  context: CanvasRenderingContext2D,
  lines: string[],
  size: TextSize,
  color: string,
  centerX: number,
  top: number,
): void => {
  setFont(context, size);
  context.fillStyle = color;
  const capHeight = context.measureText('H').actualBoundingBoxAscent;
  lines.forEach((line, index) => {
    const lineCenter = top + size.lineHeight * (index + 0.5);
    const width = context.measureText(line).width;
    context.fillText(line, centerX - width / 2, lineCenter + capHeight / 2);
  });
};

const fillRoundedBox = (context: CanvasRenderingContext2D, box: Box, radius: number, color: string): void => {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(box.x, box.y, box.width, box.height, radius);
  context.fill();
};

const findFeaturedItem = (tiers: Tier[], catalogIndex: CatalogIndex, title: string): CatalogItem | undefined => {
  const wanted = normalizeTitle(title);
  for (const tier of tiers) {
    for (const itemId of tier.itemIds) {
      const item = findCatalogItem(catalogIndex, itemId);
      if (item && normalizeTitle(item.name) === wanted) {
        return item;
      }
    }
  }
  return undefined;
};

const strongColorOf = (poster: HTMLImageElement): Rgb | undefined => {
  const { context } = createDrawingSurface(POSTER_SAMPLE.width, POSTER_SAMPLE.height);
  context.drawImage(poster, 0, 0, POSTER_SAMPLE.width, POSTER_SAMPLE.height);
  const pixels = context.getImageData(0, 0, POSTER_SAMPLE.width, POSTER_SAMPLE.height).data;
  return pickStrongColor(pixels);
};

const placeList = (layout: TierlistLayout, area: Box): ListPlacement => {
  const scale = Math.min(area.width / layout.width, area.height / layout.height);
  return {
    x: area.x + (area.width - layout.width * scale) / 2,
    y: area.y + (area.height - layout.height * scale) / 2,
    scale,
  };
};

const toStoryBox = (placement: ListPlacement, slot: ListSlot): Box => {
  return {
    x: placement.x + slot.x * placement.scale,
    y: placement.y + slot.top * placement.scale,
    width: slot.width * placement.scale,
    height: slot.height * placement.scale,
  };
};

const featuredCardBox = (layout: TierlistLayout, placement: ListPlacement, itemId: number): Box | undefined => {
  for (const band of layout.bands) {
    const index = band.tier.itemIds.indexOf(itemId);
    if (index === -1) {
      continue;
    }
    const cell = cardCell(index, layout.columns);
    const slot = { x: LABEL_W + cell.column * CARD_W, top: band.top + cell.line * ROW_H, width: CARD_W, height: ROW_H };
    return toStoryBox(placement, slot);
  }
  return undefined;
};

const fitOpinionIn = (context: CanvasRenderingContext2D, opinion: string, area: Box): PlacedText | undefined => {
  if (area.width < OPINION_BOX.minWidth) {
    return undefined;
  }
  const lines = wrapForStory(context, opinion, OPINION_SIZE, area.width - OPINION_BOX.inset * 2 - OPINION_BOX.padding * 2);
  const width = widestLine(context, lines, OPINION_SIZE) + OPINION_BOX.padding * 2;
  const height = lines.length * OPINION_SIZE.lineHeight + OPINION_BOX.padding * 2;
  if (height > area.height - OPINION_BOX.inset * 2) {
    return undefined;
  }
  const box = { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
  return { lines, box };
};

const placeOpinion = (
  context: CanvasRenderingContext2D,
  opinion: string,
  layout: TierlistLayout,
  placement: ListPlacement,
): PlacedText => {
  for (const slot of freeSlotsFromBottom(layout)) {
    const placed = fitOpinionIn(context, opinion, toStoryBox(placement, slot));
    if (placed) {
      return placed;
    }
  }
  const cards = toStoryBox(placement, { x: LABEL_W, top: 0, width: layout.width - LABEL_W, height: layout.barTop });
  const lines = wrapForStory(context, opinion, OPINION_SIZE, cards.width - OPINION_BOX.inset * 2 - OPINION_BOX.padding * 2);
  const width = widestLine(context, lines, OPINION_SIZE) + OPINION_BOX.padding * 2;
  const height = lines.length * OPINION_SIZE.lineHeight + OPINION_BOX.padding * 2;
  const box = { x: cards.x + (cards.width - width) / 2, y: cards.y + cards.height - height - OPINION_BOX.inset, width, height };
  return { lines, box };
};

const drawFeaturedPoster = (context: CanvasRenderingContext2D, poster: HTMLImageElement, card: Box, border: Rgb): void => {
  const grow = card.width * FEATURED.growRatio;
  const box = { x: card.x - grow, y: card.y - grow * 1.5, width: card.width + grow * 2, height: card.height + grow * 3 };

  context.save();
  context.shadowColor = FEATURED.shadow;
  context.shadowBlur = FEATURED.shadowBlur;
  context.drawImage(poster, box.x, box.y, box.width, box.height);
  context.restore();

  context.strokeStyle = toCssColor(border);
  context.lineWidth = FEATURED.border;
  context.strokeRect(box.x, box.y, box.width, box.height);
};

const drawTitle = (context: CanvasRenderingContext2D, title: string, accent: Rgb, top: number): number => {
  const lines = wrapForStory(context, title, TITLE_SIZE, STORY.width - STORY.textMargin * 2 - TITLE_BOX.paddingX * 2);
  const width = widestLine(context, lines, TITLE_SIZE) + TITLE_BOX.paddingX * 2;
  const height = lines.length * TITLE_SIZE.lineHeight + TITLE_BOX.paddingY * 2;

  fillRoundedBox(context, { x: (STORY.width - width) / 2, y: top, width, height }, TITLE_BOX.radius, toCssColor(accent));
  drawLinesCentered(context, lines, TITLE_SIZE, toCssColor(readableTextOn(accent)), STORY.width / 2, top + TITLE_BOX.paddingY);
  return top + height;
};

export const renderStoryCanvas = async (
  tiers: Tier[],
  catalogIndex: CatalogIndex,
  catalogTotal: number,
  story: StoryText,
): Promise<HTMLCanvasElement> => {
  const featured = findFeaturedItem(tiers, catalogIndex, story.title);
  const poster = featured ? await loadImage(catalogPosterUrl(featured)) : undefined;
  const accent = (poster && strongColorOf(poster)) ?? BLACK;
  const { canvas, context } = createDrawingSurface(STORY.width, STORY.height);

  context.fillStyle = COLORS.background;
  context.fillRect(0, 0, STORY.width, STORY.height);

  const introLines = wrapForStory(context, story.intro, INTRO_SIZE, STORY.width - STORY.textMargin * 2);
  drawLinesCentered(context, introLines, INTRO_SIZE, COLORS.storyText, STORY.width / 2, STORY.textTop);
  const introBottom = STORY.textTop + introLines.length * INTRO_SIZE.lineHeight;
  const titleBottom = drawTitle(context, story.title, accent, introBottom + STORY.gap);

  const listArea = {
    x: STORY.listMargin,
    y: titleBottom + STORY.listGap,
    width: STORY.width - STORY.listMargin * 2,
    height: STORY.textBottom - titleBottom - STORY.listGap,
  };
  const layout = planLayoutToFit(tiers, listArea.width, listArea.height);
  const list = await renderTierlistCanvas(tiers, catalogIndex, catalogTotal, layout);
  const placement = placeList(layout, listArea);
  context.imageSmoothingQuality = 'high';
  context.drawImage(list, placement.x, placement.y, layout.width * placement.scale, layout.height * placement.scale);

  const featuredCard = featured ? featuredCardBox(layout, placement, featured.id) : undefined;
  if (poster && featuredCard) {
    drawFeaturedPoster(context, poster, featuredCard, accent === BLACK ? WHITE : accent);
  }

  const opinion = placeOpinion(context, `“${story.opinion}”`, layout, placement);
  fillRoundedBox(context, opinion.box, OPINION_BOX.radius, OPINION_BOX.background);
  drawLinesCentered(
    context,
    opinion.lines,
    OPINION_SIZE,
    COLORS.storyText,
    opinion.box.x + opinion.box.width / 2,
    opinion.box.y + OPINION_BOX.padding,
  );
  return canvas;
};
