export interface PhotoSlot {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FrameDefinition {
  width: number;
  height: number;
  backgroundColor: string;
  slots: PhotoSlot[];
}

export const DEFAULT_FRAME: FrameDefinition = {
  width: 1200,
  height: 3600,
  backgroundColor: "#ffffff",
  slots: [
    { id: 1, x: 100, y: 100, width: 1000, height: 700 },
    { id: 2, x: 100, y: 900, width: 1000, height: 700 },
    { id: 3, x: 100, y: 1700, width: 1000, height: 700 },
    { id: 4, x: 100, y: 2500, width: 1000, height: 700 },
  ],
};
