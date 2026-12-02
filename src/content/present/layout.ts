export interface Canvas {
  width: number;
  height: number;
}

export interface Fit {
  scale: number;
  left: number;
  top: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const HASH_PATTERN = /^#\d+$/;
const POSITION_TOLERANCE_PX = 2;

export const fitCanvas = (viewWidth: number, viewHeight: number, canvas: Canvas): Fit => {
  const scale = Math.min(viewWidth / canvas.width, viewHeight / canvas.height);
  return { scale, left: (viewWidth - canvas.width * scale) / 2, top: (viewHeight - canvas.height * scale) / 2 };
};

export const slideIndexFromHash = (hash: string, total: number): number => {
  if (!HASH_PATTERN.test(hash)) return 0;
  const number = Number(hash.slice(1));
  return number >= 1 && number <= total ? number - 1 : 0;
};

export const isMisplaced = (box: Box, fit: Fit, canvas: Canvas) =>
  Math.abs(box.left - fit.left) >= POSITION_TOLERANCE_PX ||
  Math.abs(box.top - fit.top) >= POSITION_TOLERANCE_PX ||
  Math.abs(box.width - canvas.width * fit.scale) >= POSITION_TOLERANCE_PX ||
  Math.abs(box.height - canvas.height * fit.scale) >= POSITION_TOLERANCE_PX;
