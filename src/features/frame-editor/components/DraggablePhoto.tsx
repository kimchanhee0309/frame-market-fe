"use client";

import Image from "next/image";
import { useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import type { EditorPhoto } from "../types/photo";

interface DraggablePhotoProps {
  slotId: number;
  photo: EditorPhoto;
  onMove: (slotId: number, offsetX: number, offsetY: number) => void;
  onError?: (slotId: number) => void;
}

interface DragStart {
  pointerId: number;
  clientX: number;
  clientY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export default function DraggablePhoto({
  slotId,
  photo,
  onMove,
  onError,
}: DraggablePhotoProps) {
  const dragStartRef = useRef<DragStart | null>(null);
  const canMove = photo.scale > 1;

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!canMove || !event.isPrimary || event.button !== 0) {
      return;
    }

    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();

    if (bounds.width === 0 || bounds.height === 0) return;

    event.preventDefault();
    element.focus();
    element.setPointerCapture(event.pointerId);

    dragStartRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      offsetX: photo.offsetX,
      offsetY: photo.offsetY,
      width: bounds.width,
      height: bounds.height,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = dragStartRef.current;

    if (!start || start.pointerId !== event.pointerId) return;

    const deltaX = (event.clientX - start.clientX) / start.width;
    const deltaY = (event.clientY - start.clientY) / start.height;

    onMove(slotId, start.offsetX + deltaX, start.offsetY + deltaY);
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current?.pointerId !== event.pointerId) {
      return;
    }

    dragStartRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!canMove) return;

    const step = event.shiftKey ? 0.1 : 0.02;

    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };

    const direction = directions[event.key];

    if (!direction) return;

    event.preventDefault();

    onMove(slotId, photo.offsetX + direction[0], photo.offsetY + direction[1]);
  }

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
      onLostPointerCapture={() => {
        dragStartRef.current = null;
      }}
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
