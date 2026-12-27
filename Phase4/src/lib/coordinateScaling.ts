import type { CoordinateMode } from '../types/lesson.ts';

export interface RenderedImageViewport {
  offsetX: number;
  offsetY: number;
  renderedWidth: number;
  renderedHeight: number;
}

export interface ScaledPoint {
  renderedX: number;
  renderedY: number;
  normalizedX: number;
  normalizedY: number;
}

export interface ScaledBoundingBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  areaNormalized: number;
}

/**
 * Computes the letterboxed rendered image rectangle inside a container while
 * preserving the original source image aspect ratio.
 */
export function computeContainedImageViewport(
  containerWidth: number,
  containerHeight: number,
  sourceWidth: number | null,
  sourceHeight: number | null
): RenderedImageViewport {
  const safeCW = Math.max(1, containerWidth);
  const safeCH = Math.max(1, containerHeight);
  const aspect =
    sourceWidth && sourceHeight && sourceWidth > 0 && sourceHeight > 0
      ? sourceWidth / sourceHeight
      : 4 / 3;

  const containerAspect = safeCW / safeCH;
  let renderedWidth: number;
  let renderedHeight: number;

  if (containerAspect > aspect) {
    renderedHeight = safeCH;
    renderedWidth = safeCH * aspect;
  } else {
    renderedWidth = safeCW;
    renderedHeight = safeCW / aspect;
  }

  return {
    offsetX: (safeCW - renderedWidth) / 2,
    offsetY: (safeCH - renderedHeight) / 2,
    renderedWidth,
    renderedHeight,
  };
}

export function toNormalizedCoordinate(
  value: number,
  mode: CoordinateMode,
  sourceSpan: number | null
): number {
  if (mode === 'normalized') {
    return Math.min(1, Math.max(0, value));
  }
  if (!sourceSpan || sourceSpan <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, value / sourceSpan));
}

/**
 * Top-left origin (0, 0), +x right, +y down responsive point scaling:
 *   rendered_x = image_offset_x + normalised_x * rendered_image_width
 *   rendered_y = image_offset_y + normalised_y * rendered_image_height
 *
 * Resizing only scales rendered screen positions and NEVER mutates mathematical coordinates.
 */
export function scaleImagePoint(
  x: number | null,
  y: number | null,
  mode: CoordinateMode,
  sourceWidth: number | null,
  sourceHeight: number | null,
  viewport: RenderedImageViewport
): ScaledPoint | null {
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  const normalizedX = toNormalizedCoordinate(x, mode, sourceWidth);
  const normalizedY = toNormalizedCoordinate(y, mode, sourceHeight);

  return {
    normalizedX,
    normalizedY,
    renderedX: viewport.offsetX + normalizedX * viewport.renderedWidth,
    renderedY: viewport.offsetY + normalizedY * viewport.renderedHeight,
  };
}

export function scaleBoundingBox(
  id: string,
  bbox: [number, number, number, number] | null,
  mode: CoordinateMode,
  sourceWidth: number | null,
  sourceHeight: number | null,
  viewport: RenderedImageViewport
): ScaledBoundingBox | null {
  if (!bbox || bbox.length !== 4 || bbox.some((v) => !Number.isFinite(v))) {
    return null;
  }
  const [x1, y1, x2, y2] = bbox;
  const nx1 = toNormalizedCoordinate(x1, mode, sourceWidth);
  const ny1 = toNormalizedCoordinate(y1, mode, sourceHeight);
  const nx2 = toNormalizedCoordinate(x2, mode, sourceWidth);
  const ny2 = toNormalizedCoordinate(y2, mode, sourceHeight);

  const normW = Math.max(0, nx2 - nx1);
  const normH = Math.max(0, ny2 - ny1);
  if (normW <= 0 || normH <= 0) {
    return null;
  }

  return {
    id,
    left: viewport.offsetX + nx1 * viewport.renderedWidth,
    top: viewport.offsetY + ny1 * viewport.renderedHeight,
    width: normW * viewport.renderedWidth,
    height: normH * viewport.renderedHeight,
    areaNormalized: normW * normH,
  };
}

/**
 * Focus Mode P1 nested-box rule (NEW-09):
 * Smaller nested bounding boxes (such as relay_neuron inside spinal_cord, or
 * aorta inside pulmonary_vein) must be rendered AFTER (above) larger boxes
 * so they remain visually distinct and tappable.
 */
export function sortBoxesLargestToSmallest<T extends { areaNormalized: number }>(
  boxes: readonly T[]
): T[] {
  return [...boxes].sort((a, b) => b.areaNormalized - a.areaNormalized);
}
