"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import { DEFAULT_FRAME } from "../constants/frame";
import FramePreview from "./FramePreview";

type PhotoSources = Partial<Record<number, string>>;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function FrameEditor() {
  const [photos, setPhotos] = useState<PhotoSources>({});
  const [error, setError] = useState("");

  // 생성한 사진 주소를 보관하고, 교체 및 삭제 시 해제
  const photoUrlsRef = useRef<PhotoSources>({});

  useEffect(() => {
    const photoUrls = photoUrlsRef.current;

    return () => {
      Object.values(photoUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, []);

  function removePhoto(slotId: number) {
    const previousUrl = photoUrlsRef.current[slotId];

    delete photoUrlsRef.current[slotId];
    setPhotos({ ...photoUrlsRef.current });

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
  }

  function handlePhotoChange(
    event: ChangeEvent<HTMLInputElement>,
    slotId: number,
  ) {
    const file = event.currentTarget.files?.[0];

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
    setPhotos({ ...photoUrlsRef.current });

    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
    }
  }

  function handlePhotoError(slotId: number) {
    removePhoto(slotId);
    setError(`${slotId}번째 사진을 읽지 못했습니다. 다른 사진을 선택해주세요.`);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      <div>
        <h3 className="text-lg font-semibold">사진 선택</h3>

        <p className="mt-2 text-sm leading-6 text-gray-600">
          JPG, PNG, WebP · 한 장당 최대 10MB
        </p>

        <div className="mt-5 space-y-4">
          {DEFAULT_FRAME.slots.map((slot) => (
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

              {photos[slot.id] && (
                <button
                  type="button"
                  onClick={() => {
                    removePhoto(slot.id);
                    setError("");
                  }}
                  className="mt-3 text-sm text-red-600 underline"
                >
                  사진 {slot.id} 삭제
                </button>
              )}
            </div>
          ))}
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
      </div>

      <div className="rounded-xl bg-gray-100 px-6 py-10">
        <FramePreview photos={photos} onPhotoError={handlePhotoError} />
      </div>
    </div>
  );
}
