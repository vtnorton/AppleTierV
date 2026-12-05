import type { CatalogIndex } from '../tierlist/catalogIndex';
import type { MediaType } from '../tierlist/catalogItem';
import type { Tier } from '../tierlist/tier';
import type { StoryText } from './storyCanvas';
import { renderStoryCanvas } from './storyCanvas';
import { renderFramedTierlistCanvas } from './tierlistCanvas';

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to encode canvas as PNG'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
};

const downloadCanvas = async (canvas: HTMLCanvasElement, filename: string): Promise<void> => {
  const blob = await canvasToBlob(canvas);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const downloadTierlistImage = async (
  type: MediaType,
  tiers: Tier[],
  catalogIndex: CatalogIndex,
  catalogTotal: number,
): Promise<void> => {
  const canvas = await renderFramedTierlistCanvas(tiers, catalogIndex, catalogTotal);
  await downloadCanvas(canvas, `apple-tv-${type}-tierlist.png`);
};

export const downloadStoryImage = async (
  type: MediaType,
  tiers: Tier[],
  catalogIndex: CatalogIndex,
  catalogTotal: number,
  story: StoryText,
): Promise<void> => {
  const canvas = await renderStoryCanvas(tiers, catalogIndex, catalogTotal, story);
  await downloadCanvas(canvas, `apple-tv-${type}-story.png`);
};
