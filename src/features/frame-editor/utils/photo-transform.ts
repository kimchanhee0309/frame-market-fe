export function clampPhotoOffset(offset: number, scale: number): number {
  const limit = Math.max(0, (scale - 1) / 2);

  return Math.min(limit, Math.max(-limit, offset));
}
