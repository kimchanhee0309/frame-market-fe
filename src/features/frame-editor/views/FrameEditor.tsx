"use client";

import { useFrameEditorController } from "../controllers/useFrameEditorController";
import { DEFAULT_FRAME } from "../models/frame";
import { MAX_SCALE, MIN_SCALE } from "../models/photo";

import FramePreview from "./FramePreview";

export default function FrameEditor() {
  const {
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
  } = useFrameEditorController();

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
                        onClick={() => handlePhotoRemove(slot.id)}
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
