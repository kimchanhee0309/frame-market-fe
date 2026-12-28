import { FRAME_LABEL } from "../models/frame";
import type { FrameDefinition, PhotoSlot } from "../models/frame";
import type { EditorPhoto, EditorPhotos } from "../models/photo";
import { clampPhotoOffset } from "../models/photo-transform";

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = src;

  try {
    await image.decode();
  } catch {
    throw new Error("사진을 불러오지 못했습니다. 사진을 다시 선택해주세요.");
  }

  if (image.naturalWidth === 0 || image.naturalHeight === 0) {
    throw new Error("사진의 크기를 확인할 수 없습니다.");
  }

  return image;
}

function drawPhoto(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  slot: PhotoSlot,
  photo: EditorPhoto,
) {
  const coverScale = Math.max(
    slot.width / image.naturalWidth,
    slot.height / image.naturalHeight,
  );

  const sourceWidth = slot.width / coverScale;
  const sourceHeight = slot.height / coverScale;

  const sourceX = (image.naturalWidth - sourceWidth) / 2;
  const sourceY = (image.naturalHeight - sourceHeight) / 2;

  const offsetX = clampPhotoOffset(photo.offsetX, photo.scale);
  const offsetY = clampPhotoOffset(photo.offsetY, photo.scale);

  const drawWidth = slot.width * photo.scale;
  const drawHeight = slot.height * photo.scale;

  const drawX = slot.x + (slot.width - drawWidth) / 2 + offsetX * slot.width;
  const drawY = slot.y + (slot.height - drawHeight) / 2 + offsetY * slot.height;

  context.save();

  try {
    context.beginPath();
    context.rect(slot.x, slot.y, slot.width, slot.height);
    context.clip();

    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      drawX,
      drawY,
      drawWidth,
      drawHeight,
    );
  } finally {
    context.restore();
  }
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("PNG 이미지 생성에 실패했습니다."));
        return;
      }

      resolve(blob);
    }, "image/png");
  });
}

export async function createFramePng(
  frame: FrameDefinition,
  photos: EditorPhotos,
): Promise<Blob> {
  const hasAllPhotos = frame.slots.every((slot) => Boolean(photos[slot.id]));

  if (!hasAllPhotos) {
    throw new Error("사진 네 장을 모두 선택해주세요.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;

  try {
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("이 브라우저에서 이미지 생성 기능을 사용할 수 없습니다.");
    }

    context.fillStyle = frame.backgroundColor;
    context.fillRect(0, 0, frame.width, frame.height);

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    for (const slot of frame.slots) {
      const photo = photos[slot.id];

      if (!photo) {
        throw new Error("사진 정보가 없습니다.");
      }

      const image = await loadImage(photo.src);
      drawPhoto(context, image, slot, photo);
    }

    context.fillStyle = FRAME_LABEL.color;
    context.font =
      `${FRAME_LABEL.fontWeight} ${FRAME_LABEL.fontSize}px` +
      FRAME_LABEL.fontFamily;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";

    context.fillText(FRAME_LABEL.text, FRAME_LABEL.x, FRAME_LABEL.y);

    return await canvasToPng(canvas);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
