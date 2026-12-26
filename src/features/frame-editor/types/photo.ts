export interface EditorPhoto {
  src: string;
  scale: number;

  offsetX: number;
  offsetY: number;
}

export type EditorPhotos = Partial<Record<number, EditorPhoto>>;
