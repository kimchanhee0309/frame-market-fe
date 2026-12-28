export interface EditorPhoto {
  src: string;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export type EditorPhotos = Partial<Record<number, EditorPhoto>>;

export const MIN_SCALE = 1;
export const MAX_SCALE = 3;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validatePhotoFile(file: {
  type: string;
  size: number;
}): string | null {
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    return "JPG, PNG, WebP 사진만 선택할 수 있습니다.";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "사진은 한 장당 10MB 이하로 선택해주세요.";
  }

  return null;
}
