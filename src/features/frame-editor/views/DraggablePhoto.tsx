"use client";

import Image from "next/image";

import { useDraggablePhotoController } from "../controllers/useDraggablePhotoController";
import type { EditorPhoto } from "../models/photo";

interface DraggablePhotoProps {
  slotId: number;
  photo: EditorPhoto;
  onMove: (slotId: number, offsetX: number, offsetY: number) => void;
  onError?: (slotId: number) => void;
}

export default function DraggablePhoto({
  slotId,
  photo,
  onMove,
  onError,
}: DraggablePhotoProps) {
  const {
    canMove,
    handlePointerDown,
    handlePointerMove,
    handlePointerEnd,
    handleLostPointerCapture,
    handleKeyDown,
  } = useDraggablePhotoController({
    slotId,
    photo,
    onMove,
  });

  return (
    <div
      role="group"
      aria-label={`사진 ${slotId} 위치 조절. 확대 후 드래그하거나 방향키로 이동할 수 있습니다.`}
      tabIndex={0}
      className={`absolute inset-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 ${
        canMove ? "cursor-grab active:cursor-grabbing" : "cursor-default"
      }`}
      style={{
        touchAction: canMove ? "none" : "auto",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handleLostPointerCapture}
      onKeyDown={handleKeyDown}
    >
      <Image
        src={photo.src}
        alt={`${slotId}번째 사진`}
        fill
        unoptimized
        draggable={false}
        sizes="256px"
        className="pointer-events-none object-cover"
        style={{
          transform: `
            translate(${photo.offsetX * 100}%, ${photo.offsetY * 100}%)
            scale(${photo.scale})
          `,
          transformOrigin: "center",
        }}
        onError={() => onError?.(slotId)}
      />
    </div>
  );
}
