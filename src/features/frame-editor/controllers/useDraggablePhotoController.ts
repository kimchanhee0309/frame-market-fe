"use client";

import { useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import type { EditorPhoto } from "../models/photo";
import { MIN_SCALE } from "../models/photo";

interface ControllerOptions {
  slotId: number;
  photo: EditorPhoto;
  onMove: (slotId: number, offsetX: number, offsetY: number) => void;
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

export function useDraggablePhotoController({
  slotId,
  photo,
  onMove,
}: ControllerOptions) {
  const dragStartRef = useRef<DragStart | null>(null);
  const canMove = photo.scale > MIN_SCALE;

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

  function handleLostPointerCapture() {
    dragStartRef.current = null;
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

  return {
    canMove,
    handlePointerDown,
    handlePointerMove,
    handlePointerEnd,
    handleLostPointerCapture,
    handleKeyDown,
  };
}
