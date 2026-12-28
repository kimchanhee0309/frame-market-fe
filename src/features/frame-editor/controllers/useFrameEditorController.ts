"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import type { EditorPhotos } from "../models/photo";
import { validatePhotoFile } from "../models/photo";
import { clampPhotoOffset, clampPhotoScale } from "../models/photo-transform";

import { DEFAULT_FRAME } from "../models/frame";
import { createFramePng } from "../utils/export-frame";

type PhotoSources = Partial<Record<number, string>>;

export function useFrameEditorController() {
  const [photos, setPhotos] = useState<EditorPhotos>({});
  const [error, setError] = useState("");

  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  const canExport = DEFAULT_FRAME.slots.every((slot) =>
    Boolean(photos[slot.id]),
  );

  const photoUrlsRef = useRef<PhotoSources>({});

  useEffect(() => {
    const photoUrls = photoUrlsRef.current;

    return () => {
      Object.values(photoUrls).forEach((url) => {
        if (url) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, []);

  function removePhoto(slotId: number) {
    const previousUrl = photoUrlsRef.current[slotId];

    delete photoUrlsRef.current[slotId];

    setPhotos((previous) => {
      const nextPhotos = { ...previous };
      delete nextPhotos[slotId];

      return nextPhotos;
    });

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
  }

  function handlePhotoRemove(slotId: number) {
    removePhoto(slotId);
    setError("");
  }

  function handlePhotoChange(
    event: ChangeEvent<HTMLInputElement>,
    slotId: number,
  ) {
    const file = event.currentTarget.files?.[0];

    event.currentTarget.value = "";

    if (!file) return;

    const validationError = validatePhotoFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");

    const previousUrl = photoUrlsRef.current[slotId];
    const nextUrl = URL.createObjectURL(file);

    photoUrlsRef.current[slotId] = nextUrl;

    setPhotos((previous) => ({
      ...previous,
      [slotId]: {
        src: nextUrl,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
      },
    }));

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
  }

  function handlePhotoError(slotId: number) {
    removePhoto(slotId);

    setError(`${slotId}번째 사진을 읽지 못했습니다. 다른 사진을 선택해주세요.`);
  }

  function handleScaleChange(slotId: number, scale: number) {
    setPhotos((previous) => {
      const photo = previous[slotId];

      if (!photo) return previous;

      const nextScale = clampPhotoScale(scale);

      return {
        ...previous,
        [slotId]: {
          ...photo,
          scale: nextScale,
          offsetX: clampPhotoOffset(photo.offsetX, nextScale),
          offsetY: clampPhotoOffset(photo.offsetY, nextScale),
        },
      };
    });
  }

  function resetPhotoTransform(slotId: number) {
    setPhotos((previous) => {
      const photo = previous[slotId];

      if (!photo) return previous;

      return {
        ...previous,
        [slotId]: {
          ...photo,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
        },
      };
    });
  }

  function handlePhotoMove(slotId: number, offsetX: number, offsetY: number) {
    setPhotos((previous) => {
      const photo = previous[slotId];

      if (!photo) return previous;

      return {
        ...previous,
        [slotId]: {
          ...photo,
          offsetX: clampPhotoOffset(offsetX, photo.scale),
          offsetY: clampPhotoOffset(offsetY, photo.scale),
        },
      };
    });
  }

  async function handleDownload() {
    if (isExporting || !canExport) return;

    setIsExporting(true);
    setError("");
    setExportMessage("");

    try {
      const blob = await createFramePng(DEFAULT_FRAME, photos);
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      try {
        link.href = downloadUrl;
        link.download = "frame-market.png";

        document.body.appendChild(link);
        link.click();

        setExportMessage("PNG 다운로드를 요청했습니다.");
      } finally {
        link.remove();

        window.setTimeout(() => {
          URL.revokeObjectURL(downloadUrl);
        }, 60_000);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "이미지를 저장하지 못했습니다. 다시 시도해주세요.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return {
    photos,
    error,
    isExporting,
    exportMessage,
    canExport,
    handlePhotoChange,
    handlePhotoRemove,
    handlePhotoError,
    handleScaleChange,
    resetPhotoTransform,
    handlePhotoMove,
    handleDownload,
  };
}
