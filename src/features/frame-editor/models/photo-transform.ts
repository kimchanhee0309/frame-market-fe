import { MAX_SCALE, MIN_SCALE } from "./photo";

export function clampPhotoScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export function clampPhotoOffset(offset: number, scale: number): number {
  const limit = Math.max(0, (scale - 1) / 2);

  return Math.min(limit, Math.max(-limit, offset));
}
