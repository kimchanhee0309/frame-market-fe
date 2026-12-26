"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import { DEFAULT_FRAME } from "../constants/frame";
import type { EditorPhotos } from "../types/photo";
import FramePreview from "./FramePreview";

import { clampPhotoOffset } from "../utils/photo-transform";
import { createFramePng } from "../utils/export-frame";

type PhotoSources = Partial<Record<number, string>>;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MIN_SCALE = 1;
const MAX_SCALE = 3;

export default function FrameEditor() {
  const [photos, setPhotos] = useState<EditorPhotos>({});
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  const canExport = DEFAULT_FRAME.slots.every((slot) =>
    Boolean(photos[slot.id]),
  );

  // 사진 주소의 생성·해제를 관리합니다.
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

  function handlePhotoChange(
    event: ChangeEvent<HTMLInputElement>,
    slotId: number,
  ) {
    const file = event.currentTarget.files?.[0];

    // 같은 파일을 다시 선택할 수 있도록 입력값을 비웁니다.
    event.currentTarget.value = "";

    if (!file) return;

    setError("");

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setError("JPG, PNG, WebP 사진만 선택할 수 있습니다.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("사진은 한 장당 10MB 이하로 선택해주세요.");
      return;
    }

    const previousUrl = photoUrlsRef.current[slotId];
    const nextUrl = URL.createObjectURL(file);

    photoUrlsRef.current[slotId] = nextUrl;

    // 사진 교체 시 확대율과 위치도 초기화합니다.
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

      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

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

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      <fieldset
        disabled={isExporting}
        className="min-w-0 border-0 p-0 disabled:opacity-60"
      >
        <h3 className="text-lg font-semibold">사진 선택</h3>

        <p className="mt-2 text-sm leading-6 text-gray-600">
          JPG, PNG, WebP · 한 장당 최대 10MB
        </p>

        <div className="mt-5 space-y-4">
          {DEFAULT_FRAME.slots.map((slot) => {
            const photo = photos[slot.id];

            return (
              <div
                key={slot.id}
                className="rounded-xl border border-gray-200 p-4"
              >
                <label
                  htmlFor={`photo-${slot.id}`}
                  className="mb-3 block font-medium"
                >
                  사진 {slot.id}
                </label>

                <input
                  id={`photo-${slot.id}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => handlePhotoChange(event, slot.id)}
                  className="block w-full text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-medium"
                />

                {photo && (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`scale-${slot.id}`}
                        className="text-sm font-medium"
                      >
                        사진 {slot.id} 확대
                      </label>

                      <span className="text-sm tabular-nums text-gray-600">
                        {Math.round(photo.scale * 100)}%
                      </span>
                    </div>

                    <input
                      id={`scale-${slot.id}`}
                      type="range"
                      min={MIN_SCALE}
                      max={MAX_SCALE}
                      step={0.05}
                      value={photo.scale}
                      onChange={(event) =>
                        handleScaleChange(
                          slot.id,
                          Number(event.currentTarget.value),
                        )
                      }
                      className="block w-full accent-gray-900"
                    />

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => resetPhotoTransform(slot.id)}
                        className="text-sm text-gray-700 underline"
                      >
                        구도 초기화
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          removePhoto(slot.id);
                          setError("");
                        }}
                        className="text-sm text-red-600 underline"
                      >
                        사진 삭제
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm leading-6 text-red-600">
            {error}
          </p>
        )}

        <p className="mt-5 text-sm leading-6 text-gray-500">
          선택한 사진은 서버로 전송되지 않습니다. 페이지를 새로고침하면
          초기화됩니다.
        </p>
      </fieldset>

      <div className="rounded-xl bg-gray-100 px-6 py-10">
        <div inert={isExporting}>
          <FramePreview
            photos={photos}
            onPhotoError={handlePhotoError}
            onPhotoMove={handlePhotoMove}
          />
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!canExport || isExporting}
            className="rounded-xl bg-gray-900 px-6 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isExporting ? "이미지 만드는 중..." : "PNG 다운로드"}
          </button>

          {!canExport && (
            <p className="text-sm text-gray-600">
              사진 네 장을 모두 선택해주세요.
            </p>
          )}

          <p role="status" className="min-h-6 text-sm text-gray-600">
            {exportMessage}
          </p>
        </div>
      </div>
    </div>
  );
}
